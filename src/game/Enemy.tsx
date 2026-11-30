import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { ENEMY_SPAWNS, PATROL_ROUTE, FLOORS } from '../data/level';
import { ENEMY } from '../data/gameConfig';
import { ASSET_BY_KEY } from '../data/assetManifest';
import { nav, type NavPoint } from '../systems/Pathfinding';
import { WALLS_BY_FLOOR, segmentBlocked, roomAt } from '../systems/LevelGeometry';
import { audio } from '../systems/AudioEngine';
import { runtime, useGame, difficultyTuning } from '../systems/store';

type AiState = 'idle' | 'patrol' | 'investigate' | 'chase' | 'search' | 'attack';

const UP = new THREE.Vector3(0, 1, 0);

interface AiMemory {
  state: AiState;
  path: NavPoint[];
  pathIndex: number;
  repathTimer: number;
  target: { x: number; y: number; z: number } | null;
  lastSeen: number;
  lostTimer: number;
  searchTimer: number;
  attackTimer: number;
  yaw: number;
  stepTimer: number;
  growlTimer: number;
  spawnTimer: number;
  patrolIndex: number;
  active: boolean;
  animPhase: number;
  lunge: number;
  hasShot: Set<string>;
}

export function Enemy() {
  const entry = ASSET_BY_KEY.warden;
  const { scene } = useGLTF(entry.url, false, true);
  const group = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const eye = useRef<THREE.PointLight>(null);
  const bones = useRef<Record<string, { bone: THREE.Bone; rest: THREE.Quaternion }>>({});
  const active = useGame((s) => s.phase === 'playing');
  const powerOn = useGame((s) => !!s.flags.power_on);
  const difficulty = useGame((s) => s.settings.difficulty);

  const clone = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o: any) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
        o.frustumCulled = false;
        if (o.material) {
          o.material = o.material.clone();
          o.material.color?.multiplyScalar(0.82);
          if ('roughness' in o.material) o.material.roughness = 0.72;
        }
      }
      if (o.isBone) {
        const name: string = o.name;
        if (['L_Thigh', 'R_Thigh', 'L_Calf', 'R_Calf', 'L_Upperarm', 'R_Upperarm', 'Spine01', 'Spine02', 'Head', 'NeckTwist01', 'Pelvis'].includes(name)) {
          bones.current[name] = { bone: o, rest: o.quaternion.clone() };
        }
      }
    });
    return c;
  }, [scene]);

  const mem = useRef<AiMemory>({
    state: 'idle', path: [], pathIndex: 0, repathTimer: 0, target: null,
    lastSeen: 0, lostTimer: 0, searchTimer: 0, attackTimer: 0, yaw: 0,
    stepTimer: 0, growlTimer: 0, spawnTimer: 0, patrolIndex: 0, active: false,
    animPhase: 0, lunge: 0, hasShot: new Set(),
  });

  useEffect(() => { nav.build(); }, []);

  // reset the creature when a new game starts
  const playtime = useGame((s) => s.playtime);
  useEffect(() => {
    mem.current.active = false;
    mem.current.state = 'idle';
    mem.current.path = [];
  }, [useGame.getState().deaths]);

  useFrame((state, delta) => {
    const s = useGame.getState();
    const m = mem.current;
    const dt = Math.min(delta, 0.05);
    if (!group.current) return;
    const tune = difficultyTuning();

    // -------------------------------------------------------------- presence
    m.spawnTimer += dt;
    if (!m.active && powerOn && active) {
      // appear on the player's storey, as far away as possible
      const playerRoom = roomAt(runtime.floor, runtime.pos.x, runtime.pos.z);
      const floorRooms = FLOORS.find((f) => f.id === runtime.floor)?.rooms ?? [];
      const options = floorRooms.filter((r) => r.type !== 'outside' && r.id !== playerRoom?.id);
      const spawnRooms = options
        .map((r) => ({ r, d: Math.hypot((r.rect.x0 + r.rect.x1) / 2 - runtime.pos.x, (r.rect.z0 + r.rect.z1) / 2 - runtime.pos.z) }))
        .sort((a, b) => b.d - a.d);
      const pick = spawnRooms[0]?.r;
      if (pick) {
        const x = (pick.rect.x0 + pick.rect.x1) / 2;
        const z = (pick.rect.z0 + pick.rect.z1) / 2;
        group.current.position.set(x, (FLOORS.find((f) => f.id === runtime.floor)?.y ?? 0), z);
        m.active = true;
        m.state = 'patrol';
        m.patrolIndex = 0;
        s.notify('Something moves in the dark. It has stopped pretending.', 'warn');
        audio.growl({ x, y: 1, z }, 1.2);
      }
    }
    if (!m.active || !active) {
      if (group.current) group.current.visible = m.active;
      runtime.enemy.active = m.active;
      return;
    }
    group.current.visible = true;

    const pos = group.current.position;
    const floorNow = nearestFloor(pos.y);
    const player = runtime.pos;
    const playerFloor = runtime.floor;
    const sameFloor = floorNow === playerFloor;
    const distToPlayer = Math.hypot(player.x - pos.x, player.z - pos.z);

    // ------------------------------------------------------------ perception
    const toPlayerX = player.x - pos.x;
    const toPlayerZ = player.z - pos.z;
    const flatDist = Math.hypot(toPlayerX, toPlayerZ) || 0.001;
    const forward = new THREE.Vector3(-Math.sin(m.yaw), 0, -Math.cos(m.yaw));
    const dot = (toPlayerX * forward.x + toPlayerZ * forward.z) / flatDist;
    const walls = WALLS_BY_FLOOR.get(floorNow) ?? [];
    const doors = FLOORS.find((f) => f.id === floorNow)?.doors ?? [];
    const openDoors = new Set(Object.entries(s.doors).filter(([, v]) => v).map(([k]) => k));
    const clear = sameFloor
      ? !segmentBlocked(walls, pos.x, pos.z, player.x, player.z, doors, openDoors)
      : false;

    const torchBonus = runtime.flashlightOn && runtime.battery > 0 ? 1.35 : 1;
    const detectRange = ENEMY.detectRange * tune.detection * torchBonus;
    const sees = sameFloor && worker_sees(dot, flatDist, detectRange, clear);

    let heard = false;
    const noiseAge = (performance.now() - runtime.lastNoise) / 1000;
    if (noiseAge < 0.7) {
      const range = ENEMY.hearingRange[runtime.lastNoiseKind] * tune.hearing * (runtime.crouching ? 0.5 : 1);
      if (distToPlayer < range) heard = true;
    }

    if (sees) {
      m.lastSeen = performance.now();
      m.lostTimer = 0;
      if (m.state !== 'chase' && m.state !== 'attack') {
        audio.stinger(0.6);
        s.notify('It has seen you.', 'warn');
      }
      if (m.state !== 'attack') m.state = 'chase';
      m.target = { x: player.x, y: player.y, z: player.z };
    } else if (m.state === 'chase') {
      m.lostTimer += dt;
      if (m.lostTimer > ENEMY.loseSightTime) {
        m.state = 'search';
        m.searchTimer = ENEMY.searchTime;
        m.target = { x: player.x, y: player.y, z: player.z };
        m.path = [];
      }
    } else if (heard) {
      m.state = 'investigate';
      m.target = { x: player.x, y: player.y, z: player.z };
      m.path = [];
      m.repathTimer = 0;
    }

    // --------------------------------------------------------------- movement
    const speedBase = m.state === 'chase' || m.state === 'attack' ? ENEMY.chaseSpeed
      : m.state === 'search' ? ENEMY.searchSpeed
        : m.state === 'investigate' ? ENEMY.searchSpeed * 1.05 : ENEMY.walkSpeed;
    const speed = speedBase * tune.enemySpeed;

    m.repathTimer -= dt;
    if (m.state === 'patrol' && (!m.path.length || m.repathTimer <= 0)) {
      const route = PATROL_ROUTE.filter((p) => p.floor === floorNow);
      const targetRoom = route.length ? route[m.patrolIndex % route.length] : null;
      const room = targetRoom ? roomAt(floorNow, 0, 0) : null;
      void room;
      const targetPoint = targetRoom
        ? (() => { const r = (FLOORS.find((f) => f.id === floorNow)?.rooms ?? []).find((x) => x.id === targetRoom.room); return r ? { x: (r.rect.x0 + r.rect.x1) / 2, z: (r.rect.z0 + r.rect.z1) / 2 } : null; })()
        : null;
      if (targetPoint) {
        const p = nav.findPath({ x: pos.x, y: pos.y, z: pos.z, floor: floorNow }, { x: targetPoint.x, y: pos.y, z: targetPoint.z, floor: floorNow });
        m.path = p ?? [];
        m.pathIndex = 0;
        m.repathTimer = 6;
        if (!p || p.length < 2) m.patrolIndex++;
      } else {
        m.patrolIndex++;
        m.repathTimer = 2;
      }
    } else if ((m.state === 'chase' || m.state === 'investigate') && m.target && (m.repathTimer <= 0 || !m.path.length)) {
      const p = nav.findPath(
        { x: pos.x, y: pos.y, z: pos.z, floor: floorNow },
        { x: m.target.x, y: m.target.y, z: m.target.z, floor: playerFloor },
      );
      m.path = p ?? [];
      m.pathIndex = 0;
      m.repathTimer = 0.7;
    } else if (m.state === 'search' && (!m.path.length || m.repathTimer <= 0)) {
      m.searchTimer -= 3;
      if (m.searchTimer <= 0) {
        m.state = 'patrol';
        m.repathTimer = 0;
        m.path = [];
      } else {
        const ang = Math.random() * Math.PI * 2;
        const r = 6 + Math.random() * 8;
        const tx = pos.x + Math.cos(ang) * r;
        const tz = pos.z + Math.sin(ang) * r;
        const p = nav.findPath({ x: pos.x, y: pos.y, z: pos.z, floor: floorNow }, { x: tx, y: pos.y, z: tz, floor: floorNow });
        m.path = p ?? [];
        m.pathIndex = 0;
        m.repathTimer = 4;
      }
    }

    // step along the path
    let moving = false;
    if (m.state !== 'attack') {
      const node = m.path[m.pathIndex];
      if (node) {
        const dx = node.x - pos.x;
        const dz = node.z - pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.55) {
          m.pathIndex++;
        } else {
          const step = Math.min(d, speed * dt);
          const nx = pos.x + (dx / d) * step;
          const nz = pos.z + (dz / d) * step;
          pos.x = nx;
          pos.z = nz;
          const targetY = node.floor !== undefined ? (FLOORS.find((f) => f.id === node.floor)?.y ?? pos.y) : pos.y;
          pos.y += (targetY - pos.y) * Math.min(1, dt * 6);
          const wantYaw = Math.atan2(-dx, -dz);
          m.yaw = lerpAngle(m.yaw, wantYaw, Math.min(1, dt * 5));
          moving = true;
        }
      }
    }

    // attack
    m.attackTimer -= dt;
    if (sameFloor && distToPlayer < ENEMY.attackRange && clear) {
      m.state = 'attack';
      m.yaw = lerpAngle(m.yaw, Math.atan2(-toPlayerX, -toPlayerZ), Math.min(1, dt * 9));
      if (m.attackTimer <= 0) {
        m.attackTimer = ENEMY.attackCooldown / tune.attackCooldown * 1.7;
        m.lunge = 1;
        audio.attack();
        s.damage(ENEMY.damage * tune.damage);
        if (runtime.health > 0) s.notify('It rakes you. Get away.', 'warn');
      }
    } else if (m.state === 'attack') {
      m.state = 'chase';
    }

    // facing / animation -----------------------------------------------------
    group.current.rotation.y = m.yaw;
    m.lunge = Math.max(0, m.lunge - dt * 2.4);
    if (inner.current) {
      const bob = Math.sin(m.animPhase * 2) * (moving ? 0.045 : 0.01);
      inner.current.position.set(0, bob + m.lunge * 0.12, -m.lunge * 0.35);
      inner.current.rotation.z = Math.sin(m.animPhase) * (moving ? 0.045 : 0.012);
      inner.current.rotation.x = m.lunge * 0.28;
    }
    animateBones(bones.current, m.animPhase, moving ? 1 : 0.22, m.state === 'chase' ? 1.7 : 1);

    m.animPhase += dt * (moving ? (m.state === 'chase' ? 11 : 6.5) : 1.4);

    // footstep audio + proximity
    if (moving) {
      m.stepTimer -= dt;
      if (m.stepTimer <= 0) {
        m.stepTimer = m.state === 'chase' ? 0.24 : 0.42;
        audio.monsterStep({ x: pos.x, y: pos.y + 0.4, z: pos.z }, Math.min(0.5, 0.16 + 12 / Math.max(4, distToPlayer)));
        if (distToPlayer < 14) rendererBreath(pos, m, dt);
      }
    }
    m.growlTimer -= dt;
    if (m.growlTimer <= 0) {
      m.growlTimer = 6 + Math.random() * 8;
      if (distToPlayer < 22) audio.growl({ x: pos.x, y: pos.y + 0.6, z: pos.z }, m.state === 'chase' ? 1.2 : 0.6);
    }

    if (eye.current) {
      eye.current.position.set(0, 0.55, -0.35);
      const hunting = m.state === 'chase' || m.state === 'attack';
      eye.current.intensity += ((hunting ? 1.6 : 0.0) - eye.current.intensity) * Math.min(1, dt * 3);
    }

    // publish for HUD / audio / saved state
    runtime.enemy = {
      active: true, floor: floorNow, x: pos.x, z: pos.z,
      state: m.state, distance: distToPlayer, visible: sees,
    };
  });

  return (
    <group ref={group} position={[ENEMY_SPAWNS.first.x, 3.8, ENEMY_SPAWNS.first.z]} visible={false}>
      <group ref={inner} scale={2.15} rotation={[0, 0, 0]}>
        <primitive object={clone} position={[0, 0, 0]} />
      </group>
      <pointLight ref={eye} color="#ff4433" intensity={0} distance={4.5} decay={2} position={[0, 0.55, -0.35]} />
    </group>
  );
}

function rendererBreath(pos: THREE.Vector3, m: AiMemory, dt: number) {
  if (Math.random() < dt * 0.35) {
    audio.breath({ x: pos.x, y: pos.y + 0.7, z: pos.z }, 0.09);
  }
}

function worker_sees(dot: number, dist: number, range: number, clear: boolean) {
  if (!clear) return false;
  if (dist > range) return false;
  if (dist < 3.2) return true;
  return dot > ENEMY.detectFov;
}

function nearestFloor(y: number) {
  let best = 0 as -1 | 0 | 1 | 2;
  let bd = Infinity;
  for (const f of FLOORS) {
    const d = Math.abs(y - f.y);
    if (d < bd) { bd = d; best = f.id; }
  }
  return best;
}

function lerpAngle(a: number, b: number, t: number) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

const tmpQ = new THREE.Quaternion();
const tmpV = new THREE.Vector3();

function animateBones(bones: Record<string, { bone: THREE.Bone; rest: THREE.Quaternion }>, phase: number, intensity: number, speedMul: number) {
  const swing = Math.sin(phase * speedMul) * 0.55 * intensity;
  const swing2 = Math.sin(phase * speedMul + Math.PI) * 0.55 * intensity;
  const calf = Math.max(0, Math.cos(phase * speedMul)) * 0.5 * intensity;
  const calf2 = Math.max(0, Math.cos(phase * speedMul + Math.PI)) * 0.5 * intensity;
  apply(bones.L_Thigh, swing, intensity);
  apply(bones.R_Thigh, swing2, intensity);
  apply(bones.L_Calf, calf, intensity);
  apply(bones.R_Calf, calf2, intensity);
  apply(bones.L_Upperarm, swing2 * 0.7, intensity);
  apply(bones.R_Upperarm, swing * 0.7, intensity);
  apply(bones.Spine01, Math.sin(phase * speedMul * 0.5) * 0.08 * intensity, intensity);
  apply(bones.NeckTwist01, Math.sin(phase * speedMul * 0.5 + 1) * 0.1 * intensity, intensity);
  if (bones.Head) {
    bones.Head.bone.quaternion.copy(bones.Head.rest);
    tmpQ.setFromAxisAngle(UP, Math.sin(phase * 0.4) * 0.34);
    bones.Head.bone.quaternion.multiply(tmpQ);
  }
}

function apply(b: { bone: THREE.Bone; rest: THREE.Quaternion } | undefined, angle: number, intensity: number) {
  if (!b) return;
  b.bone.quaternion.copy(b.rest);
  tmpQ.setFromAxisAngle(tmpV.set(1, 0, 0), angle * (0.5 + intensity * 0.5));
  b.bone.quaternion.multiply(tmpQ);
  void intensity;
}
