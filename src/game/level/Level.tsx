import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody, useRapier, type RapierRigidBody, type RapierCollider } from '@react-three/rapier';
import type { DoorDef, FloorDef } from '../../data/types';
import { STAIRS } from '../../data/level';
import {
  buildWalls, wallBoxes, ceilingOf, floorHolesOf, ceilingHolesOf,
} from '../../systems/LevelGeometry';
import { boxesToGeometry, slabBoxes, type BoxSpec } from '../../systems/geo';
import { getMaterials } from '../../systems/materials';
import { useGame, runtime, qualityPreset } from '../../systems/store';

/** attach a static trimesh collider for a geometry to a fixed rigid body */
function addTrimeshCollider(RAPIER: any, world: any, body: any, geom: THREE.BufferGeometry) {
  const posAttr = geom.getAttribute('position');
  const idxAttr = geom.getIndex();
  if (!posAttr || !idxAttr) return;
  const verts = new Float32Array(posAttr.array as ArrayLike<number>);
  const idx = new Uint32Array(idxAttr.array as ArrayLike<number>);
  const desc = RAPIER.ColliderDesc.trimesh(verts, idx);
  desc.setFriction(0.85);
  world.createCollider(desc, body);
}

function useStaticColliders(geometry: THREE.BufferGeometry | null, enabled = true) {
  const body = useRef<RapierRigidBody>(null);
  const { world, rapier } = useRapier();
  useEffect(() => {
    if (!enabled || !geometry || !world || !body.current) return;
    const RAPIER = rapier as any;
    const b = body.current as any;
    addTrimeshCollider(RAPIER, world, b, geometry);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geometry, world, rapier, enabled]);
  return body;
}

function FloorGeometry({ floor }: { floor: FloorDef }) {
  const mats = getMaterials();
  const quality = qualityPreset();

  const { wallGeom, floorGeom, ceilGeom } = useMemo(() => {
    // walls run a little past the ceiling so no daylight leaks between storeys
    const walls = buildWalls(floor.id).map((w) => ({ ...w, height: w.height + 0.62 }));
    const wallBoxesList: BoxSpec[] = [];
    for (const w of walls) {
      const boxes = wallBoxes([w], floor.y);
      for (const b of boxes) {
        wallBoxesList.push({ x: b.x, y: b.y, z: b.z, w: b.w, h: b.h, d: b.d });
      }
      // lintels above door holes
      for (const h of w.holes) {
        const top = h.top;
        const height = Math.max(0.12, w.height - top);
        const cx = w.axis === 'x' ? (h.start + h.end) / 2 : w.coord;
        const cz = w.axis === 'x' ? w.coord : (h.start + h.end) / 2;
        const ww = w.axis === 'x' ? h.end - h.start : w.thickness;
        const dd = w.axis === 'x' ? w.thickness : h.end - h.start;
        wallBoxesList.push({ x: cx, y: floor.y + top, z: cz, w: ww, h: height, d: dd });
      }
    }

    const floorBoxes: BoxSpec[] = [];
    const ceilBoxes: BoxSpec[] = [];
    const rooms = floor.rooms.filter((r) => r.type !== 'outside');
    for (const room of rooms) {
      if (room.type === 'tunnel') {
        // sloped tunnel floor handled by the escape-tunnel component
        continue;
      }
      floorBoxes.push(...slabBoxes(room.rect, floorHolesOf(room), floor.y, 0.32));
      const ch = ceilingOf(room);
      ceilBoxes.push(...slabBoxes(room.rect, ceilingHolesOf(room), floor.y + ch + 0.22, 0.22));
    }

    return {
      wallGeom: boxesToGeometry(wallBoxesList, 2.2),
      floorGeom: boxesToGeometry(floorBoxes, 2.4),
      ceilGeom: boxesToGeometry(ceilBoxes, 2.6),
    };
  }, [floor.id, floor.y]);

  const body = useStaticColliders(wallGeom);
  const body2 = useStaticColliders(floorGeom);
  const body3 = useStaticColliders(ceilGeom);

  return (
    <group>
      <RigidBody ref={body} type="fixed" colliders={false} />
      <RigidBody ref={body2} type="fixed" colliders={false} />
      <RigidBody ref={body3} type="fixed" colliders={false} />
      <mesh geometry={wallGeom} castShadow={quality.shadows} receiveShadow={quality.shadows} material={mats.wall} frustumCulled />
      <mesh geometry={floorGeom} receiveShadow={quality.shadows} material={mats.tile} />
      <mesh geometry={ceilGeom} material={mats.ceiling} />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* doors                                                                       */
/* -------------------------------------------------------------------------- */

function DoorView({ door, floorY }: { door: DoorDef; floorY: number }) {
  const mats = getMaterials();
  const open = useGame((s) => !!s.doors[door.id]);
  const group = useRef<THREE.Group>(null);
  const collider = useRef<RapierCollider>(null);
  const angle = useRef(0);

  const h = door.height ?? 2.25;
  const w = door.width;
  const baseRot = door.axis === 'x' ? 0 : Math.PI / 2;
  const hinge = door.hinge ?? 1;
  const swing = door.swing ?? 1;
  const target = open ? swing * hinge * 1.75 : 0;

  // the leaf hangs one half-width off the opening centre, so it lands centred
  const hingeX = door.axis === 'x' ? door.x - (hinge * w) / 2 : door.x;
  const hingeZ = door.axis === 'x' ? door.z : door.z + (hinge * w) / 2;

  useFrame((_, delta) => {
    if (!group.current) return;
    const dt = Math.min(delta, 0.05);
    angle.current += (target - angle.current) * Math.min(1, dt * 6.5);
    group.current.rotation.y = baseRot + angle.current;
    if (collider.current) {
      const shouldBlock = Math.abs(angle.current) < 0.22;
      if (collider.current.isEnabled() !== shouldBlock) collider.current.setEnabled(shouldBlock);
    }
  });

  if (door.kind === 'gap') {
    return (
      <group>
        <mesh position={[door.x, floorY + h / 2, door.z]} rotation={[0, baseRot, 0]} material={mats.darkMetal} castShadow={false}>
          <boxGeometry args={[w, 0.12, 0.3]} />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      <group ref={group} position={[hingeX, floorY, hingeZ]}>
        <mesh position={[(hinge * w) / 2, h / 2, 0]} castShadow material={mats.door}>
          <boxGeometry args={[w - 0.02, h - 0.04, 0.09]} />
        </mesh>
        {/* recessed panels */}
        <mesh position={[(hinge * w) / 2, h * 0.72, 0.055]} material={mats.wood}>
          <boxGeometry args={[w * 0.62, h * 0.34, 0.02]} />
        </mesh>
        <mesh position={[(hinge * w) / 2, h * 0.3, 0.055]} material={mats.wood}>
          <boxGeometry args={[w * 0.62, h * 0.34, 0.02]} />
        </mesh>
        {/* handle */}
        <mesh position={[hinge * (w - 0.16), h * 0.46, 0.09]} material={mats.metal} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 0.16, 8]} />
        </mesh>
        <mesh position={[hinge * (w - 0.16), h * 0.46, 0.15]} rotation={[Math.PI / 2, 0, 0]} material={mats.metal}>
          <cylinderGeometry args={[0.018, 0.018, 0.11, 8]} />
        </mesh>
      </group>
      <RigidBody type="fixed" colliders={false} position={[hingeX, floorY, hingeZ]}>
        <CuboidCollider
          ref={collider}
          args={[door.axis === 'x' ? w / 2 : 0.075, h / 2, door.axis === 'x' ? 0.075 : w / 2]}
          position={[door.axis === 'x' ? (hinge * w) / 2 : 0, h / 2, door.axis === 'x' ? 0 : (hinge * w) / 2]}
          sensor={false}
        />
      </RigidBody>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* stairs                                                                      */
/* -------------------------------------------------------------------------- */

function StairGeometry({ index }: { index: number }) {
  const s = STAIRS[index];
  const mats = getMaterials();
  const quality = qualityPreset();
  const steps = 9;
  const dir = Math.sign(s.rise) || 1;
  const totalRise = Math.abs(s.rise);
  const run = Math.abs(s.zFar - s.zEntry);
  const stepRise = totalRise / 2 / steps;
  const stepRun = run / steps;

  const { geom, railBoxes } = useMemo(() => {
    const boxes: BoxSpec[] = [];
    const rails: BoxSpec[] = [];
    const laneCenterA = (s.laneA[0] + s.laneA[1]) / 2;
    const laneCenterB = (s.laneB[0] + s.laneB[1]) / 2;
    const laneWA = s.laneA[1] - s.laneA[0];
    const laneWB = s.laneB[1] - s.laneB[0];
    const zDir = Math.sign(s.zFar - s.zEntry) || -1;

    for (let i = 0; i < steps; i++) {
      const yA = s.baseY + dir * (i + 1) * stepRise;
      const zA = s.zEntry + zDir * (i + 0.5) * stepRun;
      boxes.push({ x: laneCenterA, y: yA - 0.26, z: zA, w: laneWA, h: 0.26, d: stepRun + 0.02 });
      const yB = s.baseY + dir * (totalRise / 2 + (i + 1) * stepRise);
      const zB = s.zFar - zDir * (i + 0.5) * stepRun;
      boxes.push({ x: laneCenterB, y: yB - 0.26, z: zB, w: laneWB, h: 0.26, d: stepRun + 0.02 });
    }
    // half landing at the far end
    const landY = s.baseY + dir * (totalRise / 2);
    boxes.push({
      x: (s.laneA[0] + s.laneB[1]) / 2, y: landY - 0.28,
      z: s.zFar, w: s.laneB[1] - s.laneA[0], h: 0.28, d: 1.5,
    });
    // railings between the two flights and along the open side of the landing
    const railH = 1.0;
    rails.push({ x: s.laneA[0] - 0.06, y: landY - 2.0, z: (s.zEntry + s.zFar) / 2, w: 0.08, h: 2.4, d: run });
    rails.push({ x: s.laneB[1] + 0.06, y: landY - 2.0, z: (s.zEntry + s.zFar) / 2, w: 0.08, h: 2.4, d: run });
    rails.push({ x: (s.laneA[0] + s.laneB[1]) / 2, y: landY, z: s.zFar + zDir * 0.78, w: s.laneB[1] - s.laneA[0], h: railH, d: 0.08 });
    return { geom: boxesToGeometry(boxes, 1.4), railBoxes: rails };
  }, [index]);

  const railGeom = useMemo(() => boxesToGeometry(railBoxes, 1.2), [railBoxes]);
  const body = useStaticColliders(geom);
  const railBody = useStaticColliders(railGeom);

  return (
    <group>
      <RigidBody ref={body} type="fixed" colliders={false} />
      <RigidBody ref={railBody} type="fixed" colliders={false} />
      <mesh geometry={geom} material={mats.concrete} castShadow={quality.shadows} receiveShadow={quality.shadows} />
      <mesh geometry={railGeom} material={mats.darkMetal} />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* ambient light fixtures (geometry only, the pool provides the real lights)   */
/* -------------------------------------------------------------------------- */

function LampFixtures({ floor }: { floor: FloorDef }) {
  const mats = getMaterials();
  const fixtures = useMemo(() => {
    const list: { x: number; y: number; z: number; w: number; d: number; room: string; color: string }[] = [];
    for (const room of floor.rooms) {
      if (room.type === 'outside' || room.dark) continue;
      const spacing = room.lampSpacing ?? 5.5;
      const w = room.rect.x1 - room.rect.x0;
      const d = room.rect.z1 - room.rect.z0;
      const alongX = w >= d;
      const span = alongX ? w : d;
      const n = Math.max(1, Math.floor(span / spacing));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const x = alongX ? room.rect.x0 + t * w : (room.rect.x0 + room.rect.x1) / 2;
        const z = alongX ? (room.rect.z0 + room.rect.z1) / 2 : room.rect.z0 + t * d;
        list.push({ x, y: floor.y + (room.ceiling ?? 3.3) - 0.12, z, w: 1.15, d: 0.28, room: room.id, color: room.lampColor ?? '#cfe6f2' });
      }
    }
    return list;
  }, [floor.id]);

  return (
    <group>
      {fixtures.map((f, i) => (
        <group key={i} position={[f.x, f.y, f.z]}>
          <mesh material={mats.darkMetal}>
            <boxGeometry args={[f.w + 0.14, 0.1, f.d + 0.14]} />
          </mesh>
          <mesh position={[0, -0.06, 0]}>
            <boxGeometry args={[f.w, 0.04, f.d]} />
            <meshStandardMaterial
              color={f.color}
              emissive={f.color}
              emissiveIntensity={1.4}
              roughness={0.4}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* the escape tunnel (a `type: 'tunnel'` room: floor and ceiling built here)   */
/* -------------------------------------------------------------------------- */

function EscapeTunnel() {
  const mats = getMaterials();
  const quality = qualityPreset();
  const rect = useMemo(() => ({ x0: -3, z0: 14, x1: 3, z1: 40 }), []);
  const y = -3.8;
  const height = 2.9;

  const floorGeom = useMemo(() => boxesToGeometry(slabBoxes(rect, [], y, 0.34), 2.2), []);
  const ceilGeom = useMemo(() => boxesToGeometry(slabBoxes(rect, [], y + height + 0.2, 0.22), 2.2), []);
  const floorBody = useStaticColliders(floorGeom);
  const ceilBody = useStaticColliders(ceilGeom);

  const dressing = useMemo(() => {
    const boxes: BoxSpec[] = [];
    // ribs every 4 m
    for (let z = rect.z0 + 2; z < rect.z1 - 1; z += 4) {
      boxes.push({ x: -2.85, y, z, w: 0.3, h: height, d: 0.28 });
      boxes.push({ x: 2.85, y, z, w: 0.3, h: height, d: 0.28 });
      boxes.push({ x: 0, y: y + height - 0.2, z, w: 5.7, h: 0.2, d: 0.28 });
    }
    // concrete rubble at the collapsed mouth
    for (let i = 0; i < 9; i++) {
      const t = i / 9;
      boxes.push({
        x: (Math.sin(i * 12.9) * 2), y: y + t * 0.9, z: 37.4 + t * 2.2,
        w: 1.2 + (i % 3) * 0.5, h: 0.6 + (i % 2) * 0.4, d: 1.1,
      });
    }
    // a shallow drainage channel along the middle
    boxes.push({ x: 0, y: y - 0.12, z: (rect.z0 + rect.z1) / 2, w: 0.7, h: 0.13, d: rect.z1 - rect.z0 - 2 });
    return boxesToGeometry(boxes, 1.8);
  }, []);
  const dressBody = useStaticColliders(dressing);

  const ladder = useMemo(() => {
    const boxes: BoxSpec[] = [];
    for (let i = 0; i < 9; i++) {
      boxes.push({ x: 1.6, y: y + 0.35 + i * 0.32, z: 38.4, w: 0.7, h: 0.05, d: 0.05 });
    }
    boxes.push({ x: 1.25, y, z: 38.4, w: 0.05, h: 3.0, d: 0.05 });
    boxes.push({ x: 1.95, y, z: 38.4, w: 0.05, h: 3.0, d: 0.05 });
    return boxesToGeometry(boxes, 1);
  }, []);

  return (
    <group>
      <RigidBody ref={floorBody} type="fixed" colliders={false} />
      <RigidBody ref={ceilBody} type="fixed" colliders={false} />
      <RigidBody ref={dressBody} type="fixed" colliders={false} />
      <mesh geometry={floorGeom} material={mats.concrete} receiveShadow={quality.shadows} />
      <mesh geometry={ceilGeom} material={mats.ceiling} />
      <mesh geometry={dressing} material={mats.concrete} castShadow={quality.shadows} receiveShadow={quality.shadows} />
      <mesh geometry={ladder} material={mats.rust} />
      {/* standing water in the low end */}
      <mesh position={[0, y + 0.03, 22]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.6, 16]} />
        <meshStandardMaterial color="#101a1b" roughness={0.08} metalness={0.7} transparent opacity={0.72} />
      </mesh>
      {/* daylight leaking down the shaft at the hatch */}
      <pointLight position={[0, -0.9, 38.2]} color="#8fa6b8" intensity={1.5} distance={9} decay={2} />
    </group>
  );
}

/* -------------------------------------------------------------------------- */

export function FloorLevel({ floor }: { floor: FloorDef }) {
  return (
    <group>
      <FloorGeometry floor={floor} />
      {floor.doors.map((d) => <DoorView key={d.id} door={d} floorY={floor.y} />)}
      {STAIRS.map((s, i) => (s.floor === floor.id ? <StairGeometry key={s.id} index={i} /> : null))}
      {floor.id === -1 ? <EscapeTunnel /> : null}
      <LampFixtures floor={floor} />
    </group>
  );
}
