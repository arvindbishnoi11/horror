/**
 * Grid A* navigation used by the Warden.
 *
 * Each storey is baked into a 0.5 m occupancy grid from the *same* wall data
 * that renders and collides with the world, so the enemy can never be told to
 * walk through a wall. Staircases are portal edges that stitch the storeys
 * together. Doorways are walkable (the creature opens doors when it reaches
 * them), and `avoid` volumes (the corridor modules) keep it out of the mazes.
 */
import type { FloorId } from '../data/types';
import { FLOORS, STAIRS, stairPoints } from '../data/level';
import { buildWalls, wallBoxes } from './LevelGeometry';

const CELL = 0.5;
const BOUNDS = { x0: -46, z0: -18, x1: 46, z1: 80 };

interface FloorGrid {
  w: number;
  h: number;
  blocked: Uint8Array;
}

interface Portal {
  from: { floor: FloorId; x: number; z: number };
  to: { floor: FloorId; x: number; z: number };
  via: { x: number; y: number; z: number }[];
}

export interface NavPoint { x: number; y: number; z: number; floor: FloorId }

export class NavGrid {
  grids = new Map<FloorId, FloorGrid>();
  portals: Portal[] = [];
  w = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / CELL);
  h = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / CELL);
  private built = false;

  build() {
    if (this.built) return;
    this.built = true;
    for (const f of FLOORS) {
      const blocked = new Uint8Array(this.w * this.h).fill(1);
      // walkable = inside a room
      for (const room of f.rooms) {
        const i0 = this.ix(room.rect.x0), i1 = this.ix(room.rect.x1);
        const j0 = this.iz(room.rect.z0), j1 = this.iz(room.rect.z1);
        for (let j = Math.max(0, j0); j <= Math.min(this.h - 1, j1); j++) {
          for (let i = Math.max(0, i0); i <= Math.min(this.w - 1, i1); i++) {
            blocked[j * this.w + i] = 0;
          }
        }
      }
      // walls (minus their door holes)
      for (const b of wallBoxes(buildWalls(f.id), 0)) {
        this.blockRect(blocked, b.x - b.w / 2 - 0.15, b.z - b.d / 2 - 0.15, b.x + b.w / 2 + 0.15, b.z + b.d / 2 + 0.15);
      }
      // AI avoidance volumes
      for (const room of f.rooms) {
        for (const a of room.avoid ?? []) this.blockRect(blocked, a.x0, a.z0, a.x1, a.z1);
      }
      this.grids.set(f.id, { w: this.w, h: this.h, blocked });
    }

    // portal edges for the staircases (both directions)
    for (const s of STAIRS) {
      const pts = stairPoints(s);
      const topFloor = (s.floor + (s.rise > 0 ? 1 : -1)) as FloorId;
      const bottom = pts[0];
      const top = pts[pts.length - 1];
      this.portals.push({
        from: { floor: s.floor, x: bottom.x, z: bottom.z },
        to: { floor: topFloor, x: top.x, z: top.z },
        via: pts,
      });
      this.portals.push({
        from: { floor: topFloor, x: top.x, z: top.z },
        to: { floor: s.floor, x: bottom.x, z: bottom.z },
        via: [...pts].reverse(),
      });
    }
  }

  private ix(x: number) { return Math.round((x - BOUNDS.x0) / CELL); }
  private iz(z: number) { return Math.round((z - BOUNDS.z0) / CELL); }
  private cx(i: number) { return BOUNDS.x0 + i * CELL; }
  private cz(j: number) { return BOUNDS.z0 + j * CELL; }

  private blockRect(arr: Uint8Array, x0: number, z0: number, x1: number, z1: number) {
    const i0 = Math.max(0, this.ix(x0)), i1 = Math.min(this.w - 1, this.ix(x1));
    const j0 = Math.max(0, this.iz(z0)), j1 = Math.min(this.h - 1, this.iz(z1));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) arr[j * this.w + i] = 1;
  }

  isBlocked(floor: FloorId, x: number, z: number) {
    this.build();
    const g = this.grids.get(floor);
    if (!g) return true;
    const i = this.ix(x), j = this.iz(z);
    if (i < 0 || j < 0 || i >= g.w || j >= g.h) return true;
    return g.blocked[j * g.w + i] === 1;
  }

  /** closest walkable cell (spiral search) */
  nearestFree(floor: FloorId, x: number, z: number): { x: number; z: number } {
    this.build();
    if (!this.isBlocked(floor, x, z)) return { x, z };
    for (let r = 1; r <= 12; r++) {
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          if (Math.abs(di) !== r && Math.abs(dj) !== r) continue;
          const nx = x + di * CELL, nz = z + dj * CELL;
          if (!this.isBlocked(floor, nx, nz)) return { x: nx, z: nz };
        }
      }
    }
    return { x, z };
  }

  floorY(floor: FloorId) {
    return FLOORS.find((f) => f.id === floor)?.y ?? 0;
  }

  /** A* across floors. Returns waypoints in world space. */
  findPath(from: NavPoint, to: NavPoint, maxNodes = 9000): NavPoint[] | null {
    this.build();
    const start = this.nearestFree(from.floor, from.x, from.z);
    const goal = this.nearestFree(to.floor, to.x, to.z);
    const key = (f: FloorId, x: number, z: number) => `${f}:${this.ix(x)}:${this.iz(z)}`;
    const startK = key(from.floor, start.x, start.z);
    const goalK = key(to.floor, goal.x, goal.z);
    if (startK === goalK) return [{ x: goal.x, y: this.floorY(to.floor), z: goal.z, floor: to.floor }];

    const gScore = new Map<string, number>();
    const came = new Map<string, string | null>();
    const pointOf = new Map<string, NavPoint>();
    const open: { k: string; f: number }[] = [];
    const h = (f: FloorId, x: number, z: number) => {
      const dx = x - goal.x, dz = z - goal.z;
      const dy = Math.abs(this.floorY(f) - this.floorY(to.floor));
      return Math.hypot(dx, dz) + dy * 4;
    };
    const push = (k: string, f: number) => {
      open.push({ k, f });
      open.sort((a, b) => a.f - b.f);
    };

    pointOf.set(startK, { x: start.x, y: this.floorY(from.floor), z: start.z, floor: from.floor });
    gScore.set(startK, 0);
    came.set(startK, null);
    push(startK, h(from.floor, start.x, start.z));
    let iterations = 0;
    const visited = new Set<string>();

    while (open.length && iterations++ < maxNodes) {
      const cur = open.shift()!;
      if (visited.has(cur.k)) continue;
      visited.add(cur.k);
      if (cur.k === goalK) {
        const path: NavPoint[] = [];
        let k: string | null | undefined = cur.k;
        while (k) {
          const p = pointOf.get(k);
          if (p) path.unshift(p);
          k = came.get(k) ?? null;
        }
        // append exact goal
        path.push({ x: goal.x, y: this.floorY(to.floor), z: goal.z, floor: to.floor });
        return this.smooth(path);
      }
      const [floorStr, istr, jstr] = cur.k.split(':');
      const floor = Number(floorStr) as FloorId;
      const i = Number(istr), j = Number(jstr);
      const g = this.grids.get(floor)!;
      const g0 = gScore.get(cur.k) ?? 0;

      const tryNeighbour = (ni: number, nj: number, cost: number) => {
        if (ni < 0 || nj < 0 || ni >= g.w || nj >= g.h) return;
        if (g.blocked[nj * g.w + ni]) return;
        const nk = `${floor}:${ni}:${nj}`;
        const nd = g0 + cost;
        if (nd < (gScore.get(nk) ?? Infinity)) {
          gScore.set(nk, nd);
          came.set(nk, cur.k);
          const nx = this.cx(ni), nz = this.cz(nj);
          pointOf.set(nk, { x: nx, y: this.floorY(floor), z: nz, floor });
          push(nk, nd + h(floor, nx, nz));
        }
      };

      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const cost = (di && dj) ? CELL * 1.414 : CELL;
          // no corner cutting
          if (di && dj) {
            if (g.blocked[j * g.w + (i + di)] || g.blocked[(j + dj) * g.w + i]) continue;
          }
          tryNeighbour(i + di, j + dj, cost);
        }
      }

      // portals
      const wx = this.cx(i), wz = this.cz(j);
      for (const p of this.portals) {
        if (p.from.floor !== floor) continue;
        if (Math.hypot(p.from.x - wx, p.from.z - wz) > 1.6) continue;
        const nk = `${p.to.floor}:${this.ix(p.to.x)}:${this.iz(p.to.z)}`;
        if (visited.has(nk)) continue;
        const viaLen = p.via.reduce((acc, pt, idx) => idx === 0 ? 0 : acc + Math.hypot(pt.x - p.via[idx - 1].x, pt.z - p.via[idx - 1].z) + Math.abs(pt.y - p.via[idx - 1].y), 0);
        const nd = g0 + Math.max(1.0, viaLen);
        if (nd < (gScore.get(nk) ?? Infinity)) {
          gScore.set(nk, nd);
          came.set(nk, cur.k);
          pointOf.set(nk, p.via[p.via.length - 1] ? { ...p.via[p.via.length - 1], floor: p.to.floor } : { x: p.to.x, y: this.floorY(p.to.floor), z: p.to.z, floor: p.to.floor });
          // remember the portal route so smoothing does not cut the stair
          push(nk, nd + h(p.to.floor, p.to.x, p.to.z));
        }
      }
    }
    return null;
  }

  /** remove redundant waypoints when the straight line stays walkable */
  private smooth(path: NavPoint[]): NavPoint[] {
    if (path.length <= 2) return path;
    const out: NavPoint[] = [path[0]];
    let i = 0;
    while (i < path.length - 1) {
      let j = Math.min(path.length - 1, i + 6);
      let found = false;
      for (; j > i + 1; j--) {
        if (path[j].floor !== path[i].floor) continue;
        if (this.lineFree(path[i], path[j])) { found = true; break; }
      }
      const next = found ? path[j] : path[i + 1];
      out.push(next);
      i = path.indexOf(next, i + 1);
      if (i === -1) break;
    }
    if (out[out.length - 1] !== path[path.length - 1]) out.push(path[path.length - 1]);
    return out;
  }

  lineFree(a: NavPoint, b: NavPoint) {
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.ceil(dist / (CELL * 0.5));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      if (this.isBlocked(a.floor, x, z)) return false;
    }
    return true;
  }
}

export const nav = new NavGrid();
