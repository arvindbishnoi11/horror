/**
 * Procedural geometry description for the hospital.
 *
 * Rooms are axis-aligned rectangles. Instead of drawing four walls per room
 * (which double up between neighbours and cause z-fighting), we:
 *   1. split every room edge at every other room edge on the same floor,
 *   2. de-duplicate the resulting atomic wall pieces,
 *   3. cut door openings out of them and add the lintel above,
 *   4. tag each piece as interior/exterior + the two rooms it separates.
 *
 * The exact same wall list is used for rendering, physics and the reachability
 * validator, so what you see is guaranteed to be what you collide with.
 */
import type { DoorDef, FloorId, Rect, RoomDef, WallSegment } from '../data/types';
import { FLOORS, STAIRS, stairHole } from '../data/level';

export const DEFAULT_CEILING = 3.3;
export const WALL_T = { interior: 0.26, exterior: 0.5 };
const EPS = 0.02;

export const rectW = (r: Rect) => r.x1 - r.x0;
export const rectD = (r: Rect) => r.z1 - r.z0;

export function roomsOf(floor: FloorId): RoomDef[] {
  const f = FLOORS.find((x) => x.id === floor);
  return f ? f.rooms : [];
}

export function roomAt(floor: FloorId, x: number, z: number, inset = 0): RoomDef | undefined {
  return roomsOf(floor).find(
    (r) => x >= r.rect.x0 + inset && x <= r.rect.x1 - inset && z >= r.rect.z0 + inset && z <= r.rect.z1 - inset,
  );
}

export function roomCenter(r: RoomDef) {
  return { x: (r.rect.x0 + r.rect.x1) / 2, z: (r.rect.z0 + r.rect.z1) / 2 };
}

export function ceilingOf(r: RoomDef) {
  return r.ceiling ?? DEFAULT_CEILING;
}

/** stair openings that must be punched through the floor / ceiling */
export function stairHoles(floor: FloorId): { room: string; rect: Rect; kind: 'floor' | 'ceiling' }[] {
  const out: { room: string; rect: Rect; kind: 'floor' | 'ceiling' }[] = [];
  for (const s of STAIRS) {
    const hole = stairHole(s);
    if (s.rise > 0) {
      const upperFloor = (s.floor + 1) as FloorId;
      if (upperFloor === floor) out.push({ room: s.upperRoom, rect: hole, kind: 'floor' });
      if (s.floor === floor) out.push({ room: s.room, rect: hole, kind: 'ceiling' });
    } else {
      if (s.floor === floor) out.push({ room: s.room, rect: hole, kind: 'floor' });
      const lowerFloor = (s.floor - 1) as FloorId;
      if (lowerFloor === floor) out.push({ room: s.upperRoom, rect: hole, kind: 'ceiling' });
    }
  }
  return out;
}

export function floorHolesOf(r: RoomDef): Rect[] {
  const extra = stairHoles(r.floor)
    .filter((h) => h.kind === 'floor' && h.room === r.id)
    .map((h) => h.rect);
  return [...(r.floorHoles ?? []), ...extra];
}

export function ceilingHolesOf(r: RoomDef): Rect[] {
  const extra = stairHoles(r.floor)
    .filter((h) => h.kind === 'ceiling' && h.room === r.id)
    .map((h) => h.rect);
  return [...(r.ceilingHoles ?? []), ...extra];
}

/** does a door lie on this wall piece? */
function doorHitsWall(d: DoorDef, axis: 'x' | 'z', coord: number, start: number, end: number) {
  if (d.axis !== axis) return false;
  if (Math.abs(d.z - coord) > 0.05 && Math.abs(d.x - coord) > 0.05) return false;
  // axis 'x' means the wall line is z = d.z and the opening spans x
  const line = axis === 'x' ? d.z : d.x;
  if (Math.abs(line - coord) > 0.05) return false;
  const c = axis === 'x' ? d.x : d.z;
  const a = c - d.width / 2;
  const b = c + d.width / 2;
  return b > start + EPS && a < end - EPS;
}

/**
 * Build the de-duplicated wall list for one floor.
 */
export function buildWalls(floor: FloorId): WallSegment[] {
  const rooms = roomsOf(floor).filter((r) => r.type !== 'outside');
  if (!rooms.length) return [];

  const xs = Array.from(new Set(rooms.flatMap((r) => [r.rect.x0, r.rect.x1]))).sort((a, b) => a - b);
  const zs = Array.from(new Set(rooms.flatMap((r) => [r.rect.z0, r.rect.z1]))).sort((a, b) => a - b);

  type Bucket = {
    axis: 'x' | 'z'; coord: number; start: number; end: number;
    roomsA: string[]; roomsB: string[]; height: number;
  };
  const buckets = new Map<string, Bucket>();

  const add = (axis: 'x' | 'z', coord: number, start: number, end: number, room: RoomDef, side: 'a' | 'b') => {
    if (end - start < EPS) return;
    const key = `${axis}|${coord.toFixed(3)}|${start.toFixed(3)}|${end.toFixed(3)}`;
    let b = buckets.get(key);
    if (!b) {
      b = { axis, coord, start, end, roomsA: [], roomsB: [], height: 0 };
      buckets.set(key, b);
    }
    if (side === 'a') b.roomsA.push(room.id); else b.roomsB.push(room.id);
    b.height = Math.max(b.height, ceilingOf(room));
  };

  for (const room of rooms) {
    const { x0, z0, x1, z1 } = room.rect;
    // north wall (z = z0) spans x, room is on the +z side ('b')
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1];
      if (a - x0 >= -EPS && b - x1 <= EPS && b > a) {
        if (Math.abs(z0 - (room.rect.z0)) < EPS) add('x', z0, a, b, room, 'b');
      }
      if (a - x0 >= -EPS && b - x1 <= EPS && b > a) {
        if (Math.abs(z1 - (room.rect.z1)) < EPS) add('x', z1, a, b, room, 'a');
      }
    }
    for (let i = 0; i < zs.length - 1; i++) {
      const a = zs[i], b = zs[i + 1];
      if (a - z0 >= -EPS && b - z1 <= EPS && b > a) {
        if (Math.abs(x0 - room.rect.x0) < EPS) add('z', x0, a, b, room, 'b');
        if (Math.abs(x1 - room.rect.x1) < EPS) add('z', x1, a, b, room, 'a');
      }
    }
  }

  const doors = (FLOORS.find((f) => f.id === floor)?.doors ?? []).filter((d) => !d.sealed);

  const out: WallSegment[] = [];
  let n = 0;
  for (const b of buckets.values()) {
    const both = b.roomsA.length > 0 && b.roomsB.length > 0;
    const exterior = !both;
    const holes: WallSegment['holes'] = [];
    for (const d of doors) {
      if (!doorHitsWall(d, b.axis, b.coord, b.start, b.end)) continue;
      const c = b.axis === 'x' ? d.x : d.z;
      const a = Math.max(b.start, c - d.width / 2);
      const e = Math.min(b.end, c + d.width / 2);
      if (e - a > 0.05) holes.push({ start: a, end: e, top: d.height ?? 2.25 });
    }
    out.push({
      id: `w${floor}_${n++}`,
      axis: b.axis,
      coord: b.coord,
      start: b.start,
      end: b.end,
      height: Math.max(b.height, 2.6),
      thickness: exterior ? WALL_T.exterior : WALL_T.interior,
      floor,
      exterior,
      holes,
      roomA: b.roomsA[0],
      roomB: b.roomsB[0],
    });
  }
  return out;
}

/** Door → (rooms on both sides). Used by the validator and the AI graph. */
export interface DoorLink {
  door: DoorDef;
  roomA?: string;
  roomB?: string;
  wall?: WallSegment;
  matched: boolean;
  exterior?: boolean;
}

export function linkDoors(floor: FloorId): DoorLink[] {
  const walls = buildWalls(floor);
  const doors = FLOORS.find((f) => f.id === floor)?.doors ?? [];
  return doors.map((d) => {
    const wall = walls.find((w) => {
      if (d.axis !== w.axis) return false;
      const line = d.axis === 'x' ? d.z : d.x;
      if (Math.abs(line - w.coord) > 0.05) return false;
      const c = d.axis === 'x' ? d.x : d.z;
      return c > w.start - 0.05 && c < w.end + 0.05;
    });
    return {
      door: d,
      roomA: wall?.roomA,
      roomB: wall?.roomB,
      wall,
      matched: !!wall && !!(wall.roomA || wall.roomB),
      exterior: !!wall?.exterior,
    };
  });
}

/** Walls as AABBs for physics / grid tests. */
export function wallBoxes(walls: WallSegment[], floorY: number) {
  const boxes: { x: number; z: number; w: number; d: number; h: number; y: number }[] = [];
  for (const w of walls) {
    const t = w.thickness;
    const sorted = [...w.holes].sort((a, b) => a.start - b.start);
    let cursor = w.start;
    const pieces: [number, number][] = [];
    for (const h of sorted) {
      if (h.start > cursor + 0.01) pieces.push([cursor, h.start]);
      cursor = Math.max(cursor, h.end);
    }
    if (cursor < w.end - 0.01) pieces.push([cursor, w.end]);
    for (const [s, e] of pieces) {
      if (w.axis === 'x') {
        boxes.push({ x: (s + e) / 2, z: w.coord, w: e - s, d: t, h: w.height, y: floorY });
      } else {
        boxes.push({ x: w.coord, z: (s + e) / 2, w: t, d: e - s, h: w.height, y: floorY });
      }
    }
  }
  return boxes;
}

/** 2D segment/wall intersection used by line-of-sight checks and the AI. */
export function segmentBlocked(
  walls: WallSegment[],
  ax: number, az: number, bx: number, bz: number,
  includeDoors: DoorDef[] = [],
  openDoors: Set<string> = new Set(),
): boolean {
  const seg = (x1: number, z1: number, x2: number, z2: number) => {
    // returns true when the segment crosses the wall's solid part
    const minX = Math.min(ax, bx) - 0.01, maxX = Math.max(ax, bx) + 0.01;
    const minZ = Math.min(az, bz) - 0.01, maxZ = Math.max(az, bz) + 0.01;
    for (const w of walls) {
      const t = w.thickness / 2;
      let wx0: number, wx1: number, wz0: number, wz1: number;
      if (w.axis === 'x') { wx0 = w.start; wx1 = w.end; wz0 = w.coord - t; wz1 = w.coord + t; }
      else { wx0 = w.coord - t; wx1 = w.coord + t; wz0 = w.start; wz1 = w.end; }
      if (wx1 < minX || wx0 > maxX || wz1 < minZ || wz0 > maxZ) continue;
      // split the wall into solid pieces around its door holes
      const holes = [...w.holes].sort((p, q) => p.start - q.start);
      const spans: [number, number][] = [];
      let cur = w.start;
      for (const h of holes) {
        if (h.start > cur) spans.push([cur, h.start]);
        cur = Math.max(cur, h.end);
      }
      if (cur < w.end) spans.push([cur, w.end]);
      for (const [s, e] of spans) {
        let sx0: number, sx1: number, sz0: number, sz1: number;
        if (w.axis === 'x') { sx0 = s; sx1 = e; sz0 = w.coord - t; sz1 = w.coord + t; }
        else { sx0 = w.coord - t; sx1 = w.coord + t; sz0 = s; sz1 = e; }
        if (segmentIntersectsRect(ax, az, bx, bz, sx0, sz0, sx1, sz1)) return true;
      }
    }
    return false;
  };
  if (seg(ax, az, bx, bz)) return true;
  // closed doors block sight & movement as well
  for (const d of includeDoors) {
    if (openDoors.has(d.id) || d.sealed) continue;
    const t = 0.16;
    let x0: number, x1: number, z0: number, z1: number;
    if (d.axis === 'x') { x0 = d.x - d.width / 2; x1 = d.x + d.width / 2; z0 = d.z - t; z1 = d.z + t; }
    else { x0 = d.x - t; x1 = d.x + t; z0 = d.z - d.width / 2; z1 = d.z + d.width / 2; }
    if (segmentIntersectsRect(ax, az, bx, bz, x0, z0, x1, z1)) return true;
  }
  return false;
}

export function segmentIntersectsRect(
  ax: number, az: number, bx: number, bz: number,
  x0: number, z0: number, x1: number, z1: number,
): boolean {
  // Liang–Barsky clip
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  const p = [-dx, dx, -dz, dz];
  const q = [ax - x0, x1 - ax, az - z0, z1 - az];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-9) {
      if (q[i] < 0) return false;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
      else { if (r < t0) return false; if (r < t1) t1 = r; }
    }
  }
  return true;
}

export const WALLS_BY_FLOOR: Map<FloorId, WallSegment[]> = new Map(
  FLOORS.map((f) => [f.id, buildWalls(f.id)]),
);
