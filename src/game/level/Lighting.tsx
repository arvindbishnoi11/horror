import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { FLOORS } from '../../data/level';
import { useGame, runtime, qualityPreset } from '../../systems/store';
import { roomAt } from '../../systems/LevelGeometry';

interface Fixture { x: number; y: number; z: number; floor: number; color: string; base: number; flicker: boolean }

function buildFixtures(): Fixture[] {
  const out: Fixture[] = [];
  for (const f of FLOORS) {
    for (const room of f.rooms) {
      if (room.type === 'outside') continue;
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
        out.push({
          x, y: f.y + (room.ceiling ?? 3.3) - 0.3, z, floor: f.id,
          color: room.lampColor ?? '#cfe6f2',
          base: room.dark ? (room.lampIntensity ?? 3) * 1.3 : (room.lampIntensity ?? 5) * 1.6,
          flicker: room.dark ? Math.random() < 0.45 : Math.random() < 0.15,
        });
      }
    }
    for (const t of f.things) {
      if (t.kind === 'lightPole') {
        out.push({
          x: t.x, y: f.y + (t.y ?? 2.4), z: t.z, floor: f.id,
          color: String(t.data?.color ?? '#ffcf8a'),
          base: Number(t.data?.intensity ?? 3) * 1.5,
          flicker: !!t.data?.flicker,
        });
      }
    }
  }
  return out;
}

export function Lighting() {
  const quality = qualityPreset();
  const scene = useThree((s) => s.scene);
  const fixtures = useMemo(buildFixtures, []);
  const poolRef = useRef<(THREE.PointLight | null)[]>([]);
  const targetRef = useRef<{ fx: Fixture[]; timer: number }>({ fx: [], timer: 0 });
  const powerOn = useGame((s) => !!s.flags.power_on);
  const phase = useGame((s) => s.phase);
  const fogRef = useRef<THREE.FogExp2 | null>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const moonRef = useRef<THREE.DirectionalLight>(null);
  const dustRef = useRef<THREE.Points | null>(null);

  useEffect(() => {
    const fog = new THREE.FogExp2(0x05070a, 0.05);
    scene.fog = fog;
    fogRef.current = fog;
    scene.background = new THREE.Color(0x04060a);
  }, [scene]);

  useEffect(() => {
    // dust motes
    const count = quality.dust ? 420 : 0;
    if (!count) return;
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count * 3; i++) arr[i] = (Math.random() - 0.5) * 16;
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xbfd4dd, size: 0.022, transparent: true, opacity: 0.35,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);
    dustRef.current = points;
    return () => { scene.remove(points); geo.dispose(); mat.dispose(); };
  }, [scene, quality.dust]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = state.clock.elapsedTime;
    const state2 = targetRef.current;

    // fog adapts to the storey, the room and the quality preset
    if (fogRef.current) {
      const room = roomAt(runtime.floor, runtime.pos.x, runtime.pos.z);
      const base = runtime.floor === 0 && runtime.pos.z > 14 ? 0.028 : 0.046;
      const roomMul = room?.fog ?? 1;
      const target = base * roomMul * quality.fogDensity;
      fogRef.current.density += (target - fogRef.current.density) * Math.min(1, dt * 1.6);
      const color = runtime.pos.z > 14 ? 0x0a1116 : 0x05070a;
      fogRef.current.color.lerp(new THREE.Color(color), Math.min(1, dt * 0.8));
      scene.background && (scene.background as THREE.Color).lerp(new THREE.Color(color), Math.min(1, dt * 0.8));
    }

    // reassign the light pool when the player moves far enough
    state2.timer -= dt;
    if (state2.timer <= 0) {
      state2.timer = 0.45;
      const px = runtime.pos.x, py = runtime.pos.y, pz = runtime.pos.z;
      const scored = fixtures
        .map((f) => ({ f, d: Math.hypot(f.x - px, f.z - pz) + Math.abs(f.y - py) * 2.2 + (f.floor !== runtime.floor ? 18 : 0) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, quality.pointLights);
      targetRef.current.fx = scored.map((s) => s.f);
    }

    // daylight only exists outside the shell
    const outside = runtime.floor === 0 && runtime.pos.z > 14;
    if (ambientRef.current) {
      ambientRef.current.intensity += ((outside ? 0.17 : 0.05) - ambientRef.current.intensity) * Math.min(1, dt * 1.5);
      ambientRef.current.color.lerp(new THREE.Color(outside ? '#8fa6b8' : '#5d6f7a'), Math.min(1, dt));
    }
    if (hemiRef.current) {
      hemiRef.current.intensity += ((outside ? 0.38 : 0.12) - hemiRef.current.intensity) * Math.min(1, dt * 1.5);
    }
    if (moonRef.current) {
      const target = outside ? 0.6 : 0.1;
      moonRef.current.intensity += (target - moonRef.current.intensity) * Math.min(1, dt * 1.2);
    }

    const fixturesActive = targetRef.current.fx;
    for (let i = 0; i < fixturesActive.length; i++) {
      const light = poolRef.current[i];
      if (!light) continue;
      const f = fixturesActive[i];
      light.position.set(f.x, f.y, f.z);
      let intensity = f.base * (0.35 + (powerOn ? 0.65 : 0));
      if (f.flicker) {
        const fl = Math.sin(t * 13 + i * 2.1) * Math.sin(t * 7.7 + i) + (Math.random() < 0.01 ? -2 : 0);
        intensity *= 0.72 + fl * 0.18;
      }
      intensity *= phase === 'playing' || phase === 'paused' ? 1 : 0.7;
      light.intensity += (intensity - light.intensity) * Math.min(1, dt * 8);
      light.color.set(f.color);
    }
    for (let i = fixturesActive.length; i < quality.pointLights; i++) {
      const l = poolRef.current[i];
      if (l) l.intensity *= 0.9;
    }

    if (dustRef.current) {
      dustRef.current.position.set(
        Math.floor(runtime.pos.x / 16) * 16,
        runtime.pos.y + 1.6,
        Math.floor(runtime.pos.z / 16) * 16,
      );
      dustRef.current.rotation.y = t * 0.02;
    }
  });

  const isOutside = runtime.pos.z > 14 && runtime.floor === 0;

  return (
    <group>
      <ambientLight ref={ambientRef} intensity={isOutside ? 0.16 : 0.05} color={isOutside ? '#8fa6b8' : '#5d6f7a'} />
      <hemisphereLight ref={hemiRef} intensity={isOutside ? 0.35 : 0.12} color={isOutside ? '#5b7186' : '#40525c'} groundColor={isOutside ? '#0a0c0a' : '#05070a'} />
      <directionalLight
        ref={moonRef}
        position={isOutside ? [26, 42, 12] : [10, 18, 6]}
        intensity={isOutside ? 0.55 : 0.12}
        color={isOutside ? '#9db9d8' : '#7f9ab0'}
        castShadow={quality.shadows && isOutside}
        shadow-mapSize-width={quality.shadowMapSize}
        shadow-mapSize-height={quality.shadowMapSize}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={60}
        shadow-camera-bottom={14}
        shadow-camera-far={120}
        shadow-bias={-0.0012}
      />
      {Array.from({ length: quality.pointLights }).map((_, i) => (
        <pointLight
          key={i}
          ref={(el) => { poolRef.current[i] = el; }}
          position={[0, -100, 0]}
          intensity={0}
          distance={11}
          decay={2}
        />
      ))}
    </group>
  );
}
