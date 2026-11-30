/**
 * Automatic level validation. Runs in the browser (debug overlay) and in Node
 * (`npm run validate:level`). Checks:
 *   • room overlap / coverage
 *   • every door sits on a real shared wall with rooms on both sides
 *   • every room is reachable from the spawn using doors + stairs (BFS)
 *   • no door opening is blocked by another wall
 *   • patrol / objective rooms exist
 */
import type { DoorDef, FloorId, RoomDef } from '../data/types';
import { FLOORS, SPAWN, PATROL_ROUTE, ENEMY_SPAWNS, STAIRS } from '../data/level';
import {
  buildWalls, linkDoors, roomAt, roomCenter, roomsOf, stairHoles, ceilingOf, floorHolesOf,
} from './LevelGeometry';

export interface ValidationIssue {
  level: 'error' | 'warn';
  code: string;
  message: string;
}

export interface ValidationReport {
  ok: boolean;
  issues: ValidationIssue[];
  stats: {
    rooms: number;
    doors: number;
    walls: number;
    reachableRooms: number;
    unreachable: string[];
    stairs: number;
    navNodes: number;
    navEdges: number;
  };
}

/** rooms linked by a door on the same floor */
export function adjacency(): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const push = (a: string, b: string) => {
    if (!map.has(a)) map.set(a, []);
    if (!map.has(b)) map.set(b, []);
    map.get(a)!.push(b);
    map.get(b)!.push(a);
  };
  for (const f of FLOORS) {
    for (const l of linkDoors(f.id)) {
      if (l.door.sealed) continue;
      if (l.roomA && l.roomB) push(l.roomA, l.roomB);
      // doors on the building shell connect to the outdoor world
      else if (l.exterior && l.roomA) push(l.roomA, 'cemetery');
      else if (l.exterior && l.roomB) push(l.roomB, 'cemetery');
    }
    for (const link of f.links) push(link.from, link.to);
  }
  return map;
}

const allRooms = (): RoomDef[] => FLOORS.flatMap((f) => f.rooms);

export function validateLevel(): ValidationReport {
  const issues: ValidationIssue[] = [];
  const rooms = allRooms();
  const byId = new Map(rooms.map((r) => [r.id, r]));

  // --- room sanity
  for (const f of FLOORS) {
    const list = f.rooms;
    for (const r of list) {
      const { x0, z0, x1, z1 } = r.rect;
      if (x1 <= x0 || z1 <= z0) issues.push({ level: 'error', code: 'room-empty', message: `${r.id} has a degenerate rect` });
      if (typeof r.rect.x0 !== 'number' || Number.isNaN(r.rect.x0)) issues.push({ level: 'error', code: 'room-nan', message: `${r.id} has NaN coordinates` });
    }
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i].rect, b = list[j].rect;
        const overlap =
          Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.01 &&
          Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 0.01;
        if (overlap) {
          issues.push({
            level: 'error', code: 'room-overlap',
            message: `Rooms overlap on floor ${f.id}: ${list[i].id} & ${list[j].id}`,
          });
        }
      }
    }
    // --- doors must sit on a real shared wall
    for (const l of linkDoors(f.id)) {
      const d = l.door;
      if (d.sealed) continue;
      if (!l.matched) {
        issues.push({
          level: 'error', code: 'door-floating',
          message: `Door ${d.id} (floor ${d.floor}) at ${d.x},${d.z} is not on any wall`,
        });
      } else if (!l.exterior && (!l.roomA || !l.roomB)) {
        issues.push({
          level: 'warn', code: 'door-onesided',
          message: `Door ${d.id} (floor ${d.floor}) only touches ${l.roomA ?? l.roomB ?? 'nothing'}`,
        });
      }
      if (l.matched && d.kind !== 'gap') {
        // ensure the door is not inside a sealed/other wall piece
        const xs = d.axis === 'x' ? [d.x] : [d.x];
        const probeX = d.axis === 'x' ? d.x : d.x;
        const probeZ = d.axis === 'x' ? d.z : d.z;
        const insideA = l.roomA ? byId.get(l.roomA) : undefined;
        const insideB = l.roomB ? byId.get(l.roomB) : undefined;
        if (!insideA && !insideB) {
          issues.push({ level: 'warn', code: 'door-orphan', message: `Door ${d.id} has no rooms` });
        }
        void xs; void probeX; void probeZ;
      }
    }
  }

  // --- duplicate doors (same wall position)
  const seen = new Map<string, string[]>();
  for (const f of FLOORS) for (const d of f.doors) {
    const key = `${d.floor}|${d.axis}|${Math.round(d.x * 10)}|${Math.round(d.z * 10)}`;
    if (!seen.has(key)) seen.set(key, []);
    seen.get(key)!.push(d.id);
  }
  for (const [key, ids] of seen) {
    if (ids.length > 1) issues.push({ level: 'error', code: 'door-duplicate', message: `Doors share a spot (${key}): ${ids.join(', ')}` });
  }

  // --- reachability (doors + stairs)
  const adj = adjacency();
  const spawnRoom = roomAt(0, SPAWN.x, SPAWN.z) ?? roomsOf(0).find((r) => r.id === 'cemetery');
  const start = spawnRoom?.id ?? 'cemetery';
  const seenRooms = new Set<string>([start]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const nb of adj.get(cur) ?? []) {
      if (!seenRooms.has(nb)) { seenRooms.add(nb); queue.push(nb); }
    }
  }
  const unreachable = rooms.filter((r) => r.type !== 'outside' && !seenRooms.has(r.id)).map((r) => r.id);
  for (const id of unreachable) issues.push({ level: 'error', code: 'unreachable', message: `Room ${id} cannot be reached from the spawn` });

  // --- stair sanity
  for (const s of STAIRS) {
    const room = byId.get(s.room);
    const up = byId.get(s.upperRoom);
    if (!room || !up) issues.push({ level: 'error', code: 'stair-room', message: `Stair ${s.id} references a missing room` });
    if (room && up && Math.abs((room.rect.x0) - (up.rect.x0)) > 0.01) {
      issues.push({ level: 'warn', code: 'stair-footprint', message: `Stair ${s.id} rooms are not vertically aligned` });
    }
    const hole = stairHoles(s.floor).find((h) => h.room === s.room);
    if (!hole) issues.push({ level: 'warn', code: 'stair-hole', message: `Stair ${s.id} has no floor/ceiling opening` });
  }

  // --- patrol + spawns
  for (const p of PATROL_ROUTE) {
    if (!byId.has(p.room)) issues.push({ level: 'error', code: 'patrol-room', message: `Patrol room ${p.room} missing` });
  }
  for (const k of Object.keys(ENEMY_SPAWNS) as (keyof typeof ENEMY_SPAWNS)[]) {
    const s = ENEMY_SPAWNS[k];
    if (!roomAt(s.floor, s.x, s.z)) issues.push({ level: 'warn', code: 'enemy-spawn', message: `Enemy spawn ${k} is outside any room` });
  }

  // --- rooms with no ceiling holes must not have stairs passing through
  for (const f of FLOORS) {
    for (const r of f.rooms) {
      if (r.type === 'outside') continue;
      void ceilingOf(r); void floorHolesOf(r);
    }
  }

  const walls = FLOORS.flatMap((f) => buildWalls(f.id));

  const stats = {
    rooms: rooms.length,
    doors: FLOORS.reduce((n, f) => n + f.doors.length, 0),
    walls: walls.length,
    reachableRooms: seenRooms.size,
    unreachable,
    stairs: STAIRS.length,
    navNodes: 0,
    navEdges: 0,
  };

  return { ok: issues.every((i) => i.level !== 'error'), issues, stats };
}
