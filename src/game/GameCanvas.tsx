import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { FLOORS } from '../data/level';
import { HORROR_EVENTS } from '../data/story';
import { Player } from './Player';
import { Enemy } from './Enemy';
import { FloorLevel } from './level/Level';
import { FloorThings } from './level/Props';
import { CorridorModules, HospitalSilhouette } from './level/CorridorModules';
import { Cemetery } from './level/Cemetery';
import { Lighting } from './level/Lighting';
import { audio } from '../systems/AudioEngine';
import { qualityPreset, runtime, useGame } from '../systems/store';
import { roomAt } from '../systems/LevelGeometry';
import { watchContextLoss } from '../systems/platform';

/* -------------------------------------------------------------------------- */
/* world systems                                                               */
/* -------------------------------------------------------------------------- */

function WorldSystems() {
  const s = useGame.getState();
  const scene = useThree((st) => st.scene);
  const [silhouette, setSilhouette] = useState<{ x: number; y: number; z: number; until: number } | null>(null);
  const lastAmbience = useRef('');
  const shadowRef = useRef<THREE.Group>(null);

  // area events fired by the store
  useEffect(() => {
    const onEvent = (e: Event) => {
      const id = (e as CustomEvent).detail?.id;
      const def = HORROR_EVENTS.find((h) => h.id === id);
      if (!def) return;
      const store = useGame.getState();
      audio.playEvent(def.kind, { x: runtime.pos.x + 2, y: runtime.pos.y + 1.4, z: runtime.pos.z - 2 });
      if (def.text) store.setSubtitle(def.text);
      if (def.kind === 'apparition' || def.kind === 'shadow') {
        setSilhouette({
          x: runtime.pos.x + -Math.sin(runtime.yaw) * 7 + (Math.random() - 0.5) * 2,
          y: runtime.enemy.floor === runtime.floor ? runtime.pos.y : runtime.pos.y,
          z: runtime.pos.z + -Math.cos(runtime.yaw) * 7 + (Math.random() - 0.5) * 2,
          until: performance.now() + 1400,
        });
      }
    };
    const onPower = () => {
      audio.startDrone(0.8);
      audio.alarm();
      useGame.getState().setFlag('power_on', true);
    };
    window.addEventListener('ward:event', onEvent);
    window.addEventListener('ward:power', onPower);
    return () => {
      window.removeEventListener('ward:event', onEvent);
      window.removeEventListener('ward:power', onPower);
    };
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const store = useGame.getState();

    // ambience per area
    const outside = runtime.floor === 0 && runtime.pos.z > 14;
    const room = roomAt(runtime.floor, runtime.pos.x, runtime.pos.z);
    const kind: 'exterior' | 'interior' | 'ward' | 'lab' | 'basement' | 'morgue' =
      outside ? 'exterior'
        : runtime.floor === -1 ? (room?.id === 'morgue' ? 'morgue' : 'basement')
          : runtime.floor === 2 ? 'ward'
            : runtime.floor === 1 ? 'lab' : 'interior';
    if (kind !== lastAmbience.current) {
      lastAmbience.current = kind;
      audio.startAmbience(kind);
    }

    // room entry triggers / objectives
    store.checkRoomTriggers();
    if (store.phase === 'playing') store.addPlaytime(dt);

    // escape / ending
    if (runtime.floor === -1 && runtime.pos.z > 36.5 && !store.flags.escaped) {
      store.setFlag('escaped', true);
      audio.stinger(0.8);
      store.finishGame();
    }

    // subtitle fade
    if (silhouette && performance.now() > silhouette.until) setSilhouette(null);
    if (shadowRef.current && silhouette) {
      const t = (silhouette.until - performance.now()) / 1400;
      shadowRef.current.visible = true;
      shadowRef.current.position.set(silhouette.x, silhouette.y + 0.9, silhouette.z);
      const dx = runtime.pos.x - silhouette.x;
      const dz = runtime.pos.z - silhouette.z;
      shadowRef.current.rotation.y = Math.atan2(dx, dz);
      shadowRef.current.scale.setScalar(0.85 + (1 - t) * 0.25);
      shadowRef.current.traverse((o: any) => {
        if (o.material) o.material.opacity = Math.min(0.9, t * 1.6);
      });
    } else if (shadowRef.current) {
      shadowRef.current.visible = false;
    }

    // FPS sampling for the HUD + auto quality
    fpsSample(state.clock.elapsedTime);
  });

  return (
    <group>
      <group ref={shadowRef} visible={false}>
        {[0.55, 0.35, 0.22].map((y, i) => (
          <mesh key={i} position={[0, y - 0.9, 0]}>
            <capsuleGeometry args={[i === 0 ? 0.24 : 0.16, i === 0 ? 0.9 : 0.6, 4, 8]} />
            <meshBasicMaterial color={0x000000} transparent opacity={0.8} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

let fpsAccum = 0;
let fpsFrames = 0;
let fpsTimer = 0;
function fpsSample(t: number) {
  fpsFrames++;
  fpsAccum += 1;
  if (t - fpsTimer > 1) {
    runtime.fps = Math.round(fpsFrames / (t - fpsTimer));
    fpsTimer = t;
    fpsFrames = 0;
    const s = useGame.getState();
    if (Math.abs(s.fps - runtime.fps) > 2) s.setFps(runtime.fps);
  }
}

/* -------------------------------------------------------------------------- */
/* debug overlay                                                               */
/* -------------------------------------------------------------------------- */

function DebugOverlay() {
  const show = useGame((s) => s.showDebug);
  const walls = useMemo(() => {
    if (!show) return null;
    const lines: THREE.BufferGeometry[] = [];
    for (const f of FLOORS) {
      const pts: number[] = [];
      for (const r of f.rooms) {
        if (r.type === 'outside') continue;
        const y = f.y + 0.05;
        const { x0, z0, x1, z1 } = r.rect;
        const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];
        for (let i = 0; i < corners.length - 1; i++) {
          pts.push(corners[i][0], y, corners[i][1], corners[i + 1][0], y, corners[i + 1][1]);
        }
        // door markers
        for (const d of f.doors) {
          pts.push(d.x - 0.3, y + 1.4, d.z, d.x + 0.3, y + 1.4, d.z);
          pts.push(d.x, y, d.z, d.x, y + 1.6, d.z);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      lines.push(g);
    }
    return lines;
  }, [show]);

  if (!show || !walls) return null;
  return (
    <group>
      {walls.map((g, i) => (
        <lineSegments key={i} geometry={g}>
          <lineBasicMaterial color={0x44ffaa} transparent opacity={0.5} />
        </lineSegments>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* canvas                                                                      */
/* -------------------------------------------------------------------------- */

function SceneContent() {
  const quality = qualityPreset();
  const phase = useGame((s) => s.phase);
  return (
    <group>
      <Lighting />
      {FLOORS.map((f) => (
        <group key={f.id}>
          <FloorLevel floor={f} />
          <FloorThings floorId={f.id} floorY={f.y} things={f.things.filter((t) => !['tombstone', 'statue', 'mausoleum', 'tree', 'fenceSection', 'gate', 'grave'].includes(t.kind))} />
          {f.props.length ? <CorridorModules props={f.props} floorY={f.y} /> : null}
        </group>
      ))}
      <Suspense fallback={null}>
        <Cemetery />
        <HospitalSilhouette />
      </Suspense>
      <Player />
      <Enemy />
      <WorldSystems />
      <DebugOverlay />
      {phase === 'playing' ? null : null}
    </group>
  );
}

export function GameCanvas() {
  const quality = qualityPreset();
  const phase = useGame((s) => s.phase);
  const paused = phase !== 'playing';

  return (
    <Canvas
      shadows={quality.shadows}
      dpr={[1, quality.dpr]}
      camera={{ fov: 72, near: 0.05, far: 160, position: [0, 1.6, 70] }}
      gl={{ antialias: quality.id !== 'low', powerPreference: 'high-performance', alpha: false, stencil: false }}
      onCreated={({ gl, scene }) => {
        watchContextLoss(gl);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.02;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
        scene.background = new THREE.Color(0x04060a);
      }}
      frameloop="always"
      style={{ position: 'absolute', inset: 0 }}
    >
      <Suspense fallback={null}>
        <Physics gravity={[0, -22, 0]} timeStep="vary" paused={paused} interpolate>
          <Suspense fallback={null}>
            <SceneContent />
          </Suspense>
        </Physics>
      </Suspense>
    </Canvas>
  );
}
