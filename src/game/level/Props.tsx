import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { useGLTF } from '@react-three/drei';
import type { ThingDef } from '../../data/types';
import { getMaterials } from '../../systems/materials';
import { useGame } from '../../systems/store';
import { ASSET_BY_KEY } from '../../data/assetManifest';

function Collider({ w, h, d, y = 0, x = 0, z = 0 }: { w: number; h: number; d: number; y?: number; x?: number; z?: number }) {
  return (
    <RigidBody type="fixed" colliders={false} position={[x, y, z]}>
      <CuboidCollider args={[w / 2, h / 2, d / 2]} position={[0, h / 2, 0]} />
    </RigidBody>
  );
}

/* ---------------------------------------------------------------- furniture */

function Desk({ rot = 0 }: { rot?: number }) {
  const m = getMaterials();
  return (
    <group rotation={[0, rot, 0]}>
      <mesh position={[0, 0.74, 0]} material={m.wood} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.07, 0.8]} />
      </mesh>
      {[[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.36, z]} material={m.darkMetal}>
          <boxGeometry args={[0.06, 0.72, 0.06]} />
        </mesh>
      ))}
      <mesh position={[0, 0.6, 0.28]} material={m.wood}>
        <boxGeometry args={[1.4, 0.22, 0.16]} />
      </mesh>
      <mesh position={[0.45, 0.82, 0]} material={m.paper}>
        <boxGeometry args={[0.3, 0.02, 0.22]} />
      </mesh>
    </group>
  );
}

function Chair({ rot = 0 }: { rot?: number }) {
  const m = getMaterials();
  return (
    <group rotation={[0, rot, 0]}>
      <mesh position={[0, 0.45, 0]} material={m.wood} castShadow>
        <boxGeometry args={[0.48, 0.06, 0.48]} />
      </mesh>
      <mesh position={[0, 0.72, -0.21]} material={m.wood}>
        <boxGeometry args={[0.46, 0.5, 0.06]} />
      </mesh>
      {[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.22, z]} material={m.darkMetal}>
          <boxGeometry args={[0.04, 0.44, 0.04]} />
        </mesh>
      ))}
    </group>
  );
}

function Cabinet({ rot = 0 }: { rot?: number }) {
  const m = getMaterials();
  return (
    <group rotation={[0, rot, 0]}>
      <mesh position={[0, 0.9, 0]} material={m.darkMetal} castShadow receiveShadow>
        <boxGeometry args={[0.9, 1.8, 0.55]} />
      </mesh>
      {[0.35, 0.95, 1.55].map((y, i) => (
        <mesh key={i} position={[0, y, 0.29]} material={m.metal}>
          <boxGeometry args={[0.8, 0.06, 0.04]} />
        </mesh>
      ))}
    </group>
  );
}

function Locker({ rot = 0 }: { rot?: number }) {
  const m = getMaterials();
  return (
    <group rotation={[0, rot, 0]}>
      <mesh position={[0, 1.0, 0]} material={m.darkMetal} castShadow receiveShadow>
        <boxGeometry args={[0.7, 2.0, 0.5]} />
      </mesh>
      {[-0.17, 0.17].map((x, i) => (
        <mesh key={i} position={[x, 0.9, 0.26]} material={m.metal}>
          <boxGeometry args={[0.28, 1.7, 0.03]} />
        </mesh>
      ))}
    </group>
  );
}

function Shelf({ rot = 0 }: { rot?: number }) {
  const m = getMaterials();
  return (
    <group rotation={[0, rot, 0]}>
      {[0.35, 0.9, 1.45, 1.95].map((y, i) => (
        <mesh key={i} position={[0, y, 0]} material={m.rust} castShadow receiveShadow>
          <boxGeometry args={[1.5, 0.05, 0.55]} />
        </mesh>
      ))}
      {[[-0.72, -0.24], [0.72, -0.24], [-0.72, 0.24], [0.72, 0.24]].map(([x, z], i) => (
        <mesh key={i} position={[x, 1.0, z]} material={m.darkMetal}>
          <boxGeometry args={[0.05, 2.0, 0.05]} />
        </mesh>
      ))}
      <mesh position={[0.1, 1.05, 0]} material={m.paper}>
        <boxGeometry args={[0.7, 0.25, 0.35]} />
      </mesh>
    </group>
  );
}

function Crate({ rot = 0 }: { rot?: number }) {
  const m = getMaterials();
  return (
    <group rotation={[0, rot, 0]}>
      <mesh position={[0, 0.35, 0]} material={m.wood} castShadow receiveShadow>
        <boxGeometry args={[0.8, 0.7, 0.8]} />
      </mesh>
      <mesh position={[0, 0.72, 0]} material={m.wood}>
        <boxGeometry args={[0.82, 0.05, 0.2]} />
      </mesh>
    </group>
  );
}

function Barrel() {
  const m = getMaterials();
  return (
    <group>
      <mesh position={[0, 0.45, 0]} material={m.rust} castShadow receiveShadow>
        <cylinderGeometry args={[0.3, 0.3, 0.9, 16]} />
      </mesh>
      {[0.2, 0.7].map((y, i) => (
        <mesh key={i} position={[0, y, 0]} material={m.darkMetal}>
          <cylinderGeometry args={[0.315, 0.315, 0.06, 16]} />
        </mesh>
      ))}
    </group>
  );
}

function Gurney({ rot = 0 }: { rot?: number }) {
  const m = getMaterials();
  return (
    <group rotation={[0, rot, 0]}>
      <mesh position={[0, 0.62, 0]} material={m.fabric} castShadow receiveShadow>
        <boxGeometry args={[0.86, 0.12, 1.9]} />
      </mesh>
      <mesh position={[0, 0.54, 0]} material={m.metal}>
        <boxGeometry args={[0.9, 0.06, 1.94]} />
      </mesh>
      {[[-0.38, -0.85], [0.38, -0.85], [-0.38, 0.85], [0.38, 0.85]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.26, z]} material={m.metal}>
          <cylinderGeometry args={[0.022, 0.022, 0.52, 8]} />
        </mesh>
      ))}
      <mesh position={[0, 0.55, -1.05]} material={m.metal}>
        <boxGeometry args={[0.8, 0.05, 0.06]} />
      </mesh>
    </group>
  );
}

function Sink({ rot = 0 }: { rot?: number }) {
  const m = getMaterials();
  return (
    <group rotation={[0, rot, 0]}>
      <mesh position={[0, 0.82, 0]} material={m.tile} castShadow>
        <boxGeometry args={[0.7, 0.18, 0.5]} />
      </mesh>
      <mesh position={[0, 1.1, -0.2]} material={m.metal}>
        <cylinderGeometry args={[0.02, 0.02, 0.36, 8]} />
      </mesh>
      <mesh position={[0, 0.42, 0]} material={m.darkMetal}>
        <boxGeometry args={[0.24, 0.8, 0.24]} />
      </mesh>
    </group>
  );
}

function Corpse({ rot = 0 }: { rot?: number }) {
  const asset = ASSET_BY_KEY.mummy;
  const { scene } = useGLTF(asset.url, false, true);
  const clone = useMemo(() => scene.clone(true), [scene]);
  return (
    <group rotation={[0, rot, 0]} position={[0, 0.02, 0]}>
      <primitive object={clone} scale={1.72} rotation={[0, Math.PI, 0]} />
    </group>
  );
}

/**
 * Static creature dressing: the repository ships seven rigged creatures, this
 * uses the ones that are not the Warden as set pieces (a patient in a cell, a
 * researcher at his desk, the ECHO subject, something in cold storage).
 */
function CreatureProp({ thing }: { thing: ThingDef }) {
  const key = String(thing.data?.asset ?? 'patient_zombie');
  const entry = ASSET_BY_KEY[key] ?? ASSET_BY_KEY.patient_zombie;
  const { scene } = useGLTF(entry.url, false, true);
  const height = Number(thing.data?.height ?? 1.7);
  const unit = entry.size?.[1] || 1;
  const scale = height / unit;
  const lying = !!thing.data?.lying;
  const clone = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o: any) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
        o.frustumCulled = true;
      }
    });
    return c;
  }, [scene]);
  return (
    <group rotation={[0, thing.rot ?? 0, 0]} position={[0, thing.y ?? 0, 0]}>
      <primitive
        object={clone}
        scale={scale}
        rotation={lying ? [-Math.PI / 2, 0, 0] : [0, 0, 0]}
        position={lying ? [0, 0.26, 0] : [0, 0, 0]}
      />
    </group>
  );
}

/* ------------------------------------------------------------ interactables */

function Note({ y = 0.9 }: { y?: number }) {
  const m = getMaterials();
  return (
    <group position={[0, y, 0]}>
      <mesh rotation={[-Math.PI / 2.6, 0, 0.2]} material={m.paper}>
        <boxGeometry args={[0.22, 0.005, 0.3]} />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <sphereGeometry args={[0.045, 8, 8]} />
        <meshBasicMaterial color={0xffd9a0} transparent opacity={0.5} />
      </mesh>
    </group>
  );
}

function GlowPickup({ color, children }: { color: number; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.position.y = 0.02 + Math.sin(clock.elapsedTime * 2) * 0.02;
      ref.current.rotation.y += 0.01;
    }
  });
  return (
    <group ref={ref}>
      {children}
      <mesh position={[0, 0.04, 0]}>
        <sphereGeometry args={[0.16, 8, 8]} />
        <meshBasicMaterial color={color} transparent opacity={0.16} depthWrite={false} />
      </mesh>
    </group>
  );
}

function KeyPickup({ y = 1.0 }: { y?: number }) {
  const m = getMaterials();
  return (
    <GlowPickup color={0xffd080}>
      <group position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0.4]}>
        <mesh material={m.metal}>
          <torusGeometry args={[0.05, 0.012, 6, 12]} />
        </mesh>
        <mesh position={[0, -0.08, 0]} material={m.metal}>
          <boxGeometry args={[0.018, 0.11, 0.018]} />
        </mesh>
      </group>
    </GlowPickup>
  );
}

function BatteryPickup({ y = 1.0 }: { y?: number }) {
  return (
    <GlowPickup color={0x80d8ff}>
      <group position={[0, y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <mesh>
          <cylinderGeometry args={[0.035, 0.035, 0.13, 10]} />
          <meshStandardMaterial color={0x2b3138} roughness={0.5} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0.075, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.02, 8]} />
          <meshStandardMaterial color={0xc9a86a} metalness={0.9} roughness={0.3} />
        </mesh>
      </group>
    </GlowPickup>
  );
}

function FusePickup({ y = 1.0 }: { y?: number }) {
  const m = getMaterials();
  return (
    <GlowPickup color={0xffc070}>
      <group position={[0, y, 0]}>
        <mesh material={m.paper}>
          <cylinderGeometry args={[0.035, 0.035, 0.09, 10]} />
        </mesh>
        <mesh position={[0, 0.06, 0]} material={m.metal}>
          <cylinderGeometry args={[0.015, 0.015, 0.04, 8]} />
        </mesh>
      </group>
    </GlowPickup>
  );
}

function TapePickup({ y = 1.0 }: { y?: number }) {
  const m = getMaterials();
  return (
    <GlowPickup color={0xff9a5a}>
      <group position={[0, y, 0]} rotation={[0, 0.3, 0]}>
        <mesh material={m.darkMetal}>
          <boxGeometry args={[0.22, 0.05, 0.16]} />
        </mesh>
        {[-0.06, 0.06].map((x, i) => (
          <mesh key={i} position={[x, 0.03, 0]} material={m.metal}>
            <cylinderGeometry args={[0.045, 0.045, 0.01, 12]} />
          </mesh>
        ))}
      </group>
    </GlowPickup>
  );
}

function Keypad({ thing, floorY }: { thing: ThingDef; floorY: number }) {
  const m = getMaterials();
  const unlocked = useGame((s) => thing.data?.opens && s.flags[String(thing.data.opens)] ? true : false);
  return (
    <group position={[0, (thing.y ?? 1.35), 0]} rotation={[0, thing.rot ?? 0, 0]}>
      <mesh material={m.darkMetal} castShadow>
        <boxGeometry args={[0.26, 0.4, 0.07]} />
      </mesh>
      <mesh position={[0, 0.06, 0.042]}>
        <boxGeometry args={[0.16, 0.1, 0.01]} />
        <meshBasicMaterial color={unlocked ? 0x62ff9a : 0xff5a4a} />
      </mesh>
      {[0, 1, 2].map((r) => [0, 1, 2].map((c) => (
        <mesh key={`${r}${c}`} position={[-0.06 + c * 0.06, -0.06 - r * 0.06, 0.042]} material={m.metal}>
          <boxGeometry args={[0.04, 0.04, 0.01]} />
        </mesh>
      )))}
      <mesh position={[0, 0.26, 0.02]}>
        <sphereGeometry args={[0.02, 6, 6]} />
        <meshBasicMaterial color={unlocked ? 0x2aff7a : 0xff3020} />
      </mesh>
    </group>
  );
}

function Generator({ rot = 0 }: { rot?: number }) {
  const m = getMaterials();
  const on = useGame((s) => !!s.flags.power_on);
  const lamp = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (lamp.current) {
      const mat = lamp.current.material as THREE.MeshBasicMaterial;
      mat.color.setHex(on ? 0x4dff8a : 0xff3524);
      lamp.current.scale.setScalar(on ? 1 + Math.sin(clock.elapsedTime * 6) * 0.06 : 1);
    }
  });
  return (
    <group rotation={[0, rot, 0]}>
      <mesh position={[0, 0.75, 0]} material={m.darkMetal} castShadow receiveShadow>
        <boxGeometry args={[1.6, 1.5, 1.0]} />
      </mesh>
      <mesh position={[0, 1.55, 0]} material={m.rust}>
        <boxGeometry args={[1.7, 0.12, 1.1]} />
      </mesh>
      <mesh position={[0, 0.95, 0.52]} material={m.metal}>
        <boxGeometry args={[0.7, 0.5, 0.06]} />
      </mesh>
      {[-0.5, 0, 0.5].map((x, i) => (
        <mesh key={i} position={[x, 0.4, 0.52]} material={m.metal}>
          <cylinderGeometry args={[0.09, 0.09, 0.12, 12]} />
        </mesh>
      ))}
      <mesh ref={lamp} position={[0.62, 1.2, 0.53]}>
        <sphereGeometry args={[0.06, 8, 8]} />
        <meshBasicMaterial color={0xff3524} />
      </mesh>
      <mesh position={[-0.55, 1.15, 0.535]} material={m.paper}>
        <boxGeometry args={[0.22, 0.3, 0.01]} />
      </mesh>
    </group>
  );
}

function FuseBox({ thing, floorY }: { thing: ThingDef; floorY: number }) {
  const m = getMaterials();
  const inserted = useGame((s) => !!s.flags.fuse_inserted);
  return (
    <group position={[0, (thing.y ?? 1.4), 0]} rotation={[0, thing.rot ?? 0, 0]}>
      <mesh material={m.darkMetal} castShadow>
        <boxGeometry args={[0.5, 0.7, 0.2]} />
      </mesh>
      <mesh position={[0, 0, 0.11]} rotation={[0, 0, 0]} material={m.door}>
        <boxGeometry args={[0.44, 0.64, 0.03]} />
      </mesh>
      <mesh position={[0.12, 0, 0.13]} material={m.metal}>
        <boxGeometry args={[0.05, 0.1, 0.02]} />
      </mesh>
      {[-0.14, 0, 0.14].map((x, i) => (
        <mesh key={i} position={[x, -0.2, 0.14]} material={inserted ? m.metal : m.rust}>
          <cylinderGeometry args={[0.045, 0.045, 0.12, 10]} />
        </mesh>
      ))}
    </group>
  );
}

function Valve({ thing, floorY }: { thing: ThingDef; floorY: number }) {
  const m = getMaterials();
  const v = Number(thing.data?.valve ?? 1);
  const open = useGame((s) => !!s.flags[`valve_${v}`]);
  const wheel = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (wheel.current) {
      const target = open ? Math.PI * 3 : 0;
      wheel.current.rotation.z += (target - wheel.current.rotation.z) * Math.min(1, dt * 3);
    }
  });
  return (
    <group position={[0, (thing.y ?? 1.2), 0]} rotation={[0, thing.rot ?? 0, 0]}>
      <mesh material={m.rust}>
        <boxGeometry args={[0.24, 0.24, 0.3]} />
      </mesh>
      <group ref={wheel} position={[0, 0, 0.2]}>
        <mesh material={m.metal}>
          <torusGeometry args={[0.19, 0.024, 8, 20]} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI) / 4]} material={m.metal}>
            <boxGeometry args={[0.36, 0.024, 0.024]} />
          </mesh>
        ))}
        <mesh material={m.rust} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.2, 8]} />
        </mesh>
      </group>
    </group>
  );
}

function Terminal({ rot = 0, label }: { rot?: number; label?: string }) {
  const m = getMaterials();
  const done = useGame((s) => !!s.flags.evidence_complete);
  const screen = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (screen.current) {
      const mat = screen.current.material as THREE.MeshBasicMaterial;
      mat.color.setHSL(done ? 0.35 : 0.02, 0.85, 0.35 + Math.sin(clock.elapsedTime * 3) * 0.06);
    }
  });
  return (
    <group rotation={[0, rot, 0]}>
      <mesh position={[0, 0.55, 0]} material={m.darkMetal} castShadow>
        <boxGeometry args={[1.0, 1.1, 0.5]} />
      </mesh>
      <mesh ref={screen} position={[0, 0.85, 0.26]}>
        <boxGeometry args={[0.72, 0.46, 0.02]} />
        <meshBasicMaterial color={0x2a6b3a} />
      </mesh>
      <mesh position={[0, 0.5, 0.27]} material={m.metal}>
        <boxGeometry args={[0.8, 0.06, 0.04]} />
      </mesh>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} position={[-0.28 + (i % 4) * 0.18, 0.38 - Math.floor(i / 4) * 0.07, 0.27]} material={m.metal}>
          <boxGeometry args={[0.1, 0.04, 0.02]} />
        </mesh>
      ))}
      <mesh position={[0, 1.2, 0]} material={m.rust}>
        <boxGeometry args={[0.9, 0.16, 0.6]} />
      </mesh>
      {label ? null : null}
    </group>
  );
}

function LampPole({ thing, floorY }: { thing: ThingDef; floorY: number }) {
  const m = getMaterials();
  const color = String(thing.data?.color ?? '#ffcf8a');
  const bulb = useRef<THREE.Mesh>(null);
  const flicker = !!thing.data?.flicker;
  useFrame(({ clock }) => {
    if (!bulb.current) return;
    const t = clock.elapsedTime;
    const f = flicker ? (0.6 + Math.sin(t * 17) * 0.2 + Math.sin(t * 43) * 0.14) : 1;
    const mat = bulb.current.material as THREE.MeshBasicMaterial;
    mat.color.setScalar(Math.max(0.35, f));
    (mat as any).color = mat.color;
    bulb.current.scale.setScalar(0.9 + f * 0.2);
  });
  return (
    <group position={[0, (thing.y ?? 2.6), 0]}>
      <mesh material={m.darkMetal}>
        <boxGeometry args={[0.3, 0.08, 0.3]} />
      </mesh>
      <mesh ref={bulb} position={[0, -0.12, 0]}>
        <sphereGeometry args={[0.09, 10, 10]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.55, 16]} />
        <meshBasicMaterial color={color} transparent opacity={0.18} depthWrite={false} />
      </mesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */

export function ThingView({ thing, floorY }: { thing: ThingDef; floorY: number }) {
  const collected = useGame((s) => s.collected.includes(thing.id));
  const rot = thing.rot ?? 0;

  if ((thing.kind === 'note' || thing.kind === 'battery' || thing.kind === 'key' || thing.kind === 'fuse' || thing.kind === 'tape') && collected) return null;

  const body = (() => {
    switch (thing.kind) {
      case 'desk': return <Desk rot={rot} />;
      case 'chair': return <Chair rot={rot} />;
      case 'cabinet': return <Cabinet rot={rot} />;
      case 'locker': return <Locker rot={rot} />;
      case 'shelf': return <Shelf rot={rot} />;
      case 'crate': return <Crate rot={rot} />;
      case 'barrel': return <Barrel />;
      case 'gurney': return <Gurney rot={rot} />;
      case 'sink': return <Sink rot={rot} />;
      case 'corpse': return <Corpse rot={rot} />;
      case 'creature': return <CreatureProp thing={thing} />;
      case 'note': return <Note y={thing.y ?? 0.9} />;
      case 'key': return <KeyPickup y={thing.y ?? 1.0} />;
      case 'battery': return <BatteryPickup y={thing.y ?? 1.0} />;
      case 'fuse': return <FusePickup y={thing.y ?? 1.0} />;
      case 'tape': return <TapePickup y={thing.y ?? 1.0} />;
      case 'keypad': return <Keypad thing={thing} floorY={0} />;
      case 'generator': return <Generator rot={rot} />;
      case 'fuseBox': return <FuseBox thing={thing} floorY={0} />;
      case 'valve': return <Valve thing={thing} floorY={0} />;
      case 'terminal': return <Terminal rot={rot} label={String(thing.data?.label ?? '')} />;
      case 'lightPole': return <LampPole thing={thing} floorY={0} />;
      case 'blood': return <BloodDecal thing={thing} floorY={0} />;
      case 'graffiti': return <Graffiti thing={thing} floorY={0} />;
      case 'sign': return <Sign thing={thing} floorY={0} />;
      default: return null;
    }
  })();

  return <group position={[thing.x, floorY, thing.z]}>{body}</group>;
}

function BloodDecal({ thing, floorY }: { thing: ThingDef; floorY: number }) {
  const m = getMaterials();
  const geom = useMemo(() => {
    const g = new THREE.PlaneGeometry(1.8 * (thing.scale ?? 1), 1.8 * (thing.scale ?? 1));
    g.rotateX(-Math.PI / 2);
    return g;
  }, [thing.scale]);
  return (
    <mesh geometry={geom} material={m.blood} position={[0, 0.012, 0]} rotation={[0, thing.rot ?? 0, 0]} renderOrder={2} />
  );
}

function Graffiti({ thing, floorY }: { thing: ThingDef; floorY: number }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = 'rgba(120,10,14,0.85)';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(thing.data?.text ?? ''), 256, 80);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [thing.data?.text]);
  return (
    <mesh position={[0, (thing.y ?? 1.7), 0]} rotation={[0, (thing.rot ?? 0), 0]}>
      <planeGeometry args={[2.6, 0.65]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}

function Sign({ thing, floorY }: { thing: ThingDef; floorY: number }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#2b2f31';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#7d8489';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 148);
    ctx.fillStyle = '#cfd6d8';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'center';
    const text = String(thing.data?.text ?? '');
    const words = text.split(' ');
    let line = '', y = 62;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 460) {
        ctx.fillText(line, 256, y); y += 38; line = w;
      } else line = test;
    }
    ctx.fillText(line, 256, y);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [thing.data?.text]);
  return (
    <mesh position={[0, (thing.y ?? 2.2), 0]} rotation={[0, thing.rot ?? 0, 0]}>
      <planeGeometry args={[1.5, 0.47]} />
      <meshStandardMaterial map={tex} roughness={0.85} metalness={0.2} side={THREE.DoubleSide} />
    </mesh>
  );
}

/* ------------------------------------------------------------ collider sizes */

const SIZES: Record<string, [number, number, number]> = {
  desk: [1.6, 0.85, 0.8],
  cabinet: [0.9, 1.85, 0.6],
  locker: [0.7, 2.0, 0.55],
  shelf: [1.5, 2.0, 0.58],
  crate: [0.82, 0.75, 0.82],
  barrel: [0.62, 0.9, 0.62],
  gurney: [0.86, 0.7, 1.95],
  sink: [0.72, 1.0, 0.5],
  generator: [1.7, 1.6, 1.1],
  creature: [0.7, 1.5, 0.7],
  terminal: [1.0, 1.3, 0.6],
};

export function ThingCollider({ thing, floorY }: { thing: ThingDef; floorY: number }) {
  const size = SIZES[thing.kind];
  if (!size || !thing.collider) return null;
  return <Collider w={size[0]} h={size[1]} d={size[2]} x={thing.x} z={thing.z} y={floorY} />;
}

export function FloorThings({ floorId, floorY, things }: { floorId: number; floorY: number; things: ThingDef[] }) {
  return (
    <group>
      {things.map((t) => (
        <group key={t.id}>
          <ThingView thing={t} floorY={floorY} />
          <ThingCollider thing={t} floorY={floorY} />
        </group>
      ))}
    </group>
  );
}
