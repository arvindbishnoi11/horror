import { useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF, Instances, Instance } from '@react-three/drei';
import { RigidBody } from '@react-three/rapier';
import { ASSET_BY_KEY } from '../../data/assetManifest';
import { getMaterials } from '../../systems/materials';
import { boxesToGeometry, slabBoxes } from '../../systems/geo';
import { qualityPreset } from '../../systems/store';

/** one instance of a graveyard GLB */
function GraveProp({ assetKey, x, z, rot = 0, scale = 1, y = 0, collider = false }: {
  assetKey: string; x: number; z: number; rot?: number; scale?: number; y?: number; collider?: boolean;
}) {
  const entry = ASSET_BY_KEY[assetKey];
  const { scene } = useGLTF(entry.url, false, true);
  const clone = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o: any) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
        if (o.material) o.material.side = THREE.FrontSide;
      }
    });
    return c;
  }, [scene]);
  if (collider) {
    return (
      <RigidBody type="fixed" colliders="hull" position={[x, y, z]} rotation={[0, rot, 0]} scale={scale}>
        <primitive object={clone} />
      </RigidBody>
    );
  }
  return <primitive object={clone} position={[x, y, z]} rotation={[0, rot, 0]} scale={scale} />;
}

/** repeated tombstones as a single instanced draw call */
function TombstoneField({ assetKey, placements }: { assetKey: string; placements: { x: number; z: number; rot: number; s: number }[] }) {
  const entry = ASSET_BY_KEY[assetKey];
  const { scene } = useGLTF(entry.url, false, true);
  const { geometry, material } = useMemo(() => {
    let g: THREE.BufferGeometry | null = null;
    let m: THREE.Material | null = null;
    scene.traverse((o: any) => {
      if (o.isMesh && !g) { g = o.geometry; m = o.material; }
    });
    return { geometry: g as unknown as THREE.BufferGeometry, material: m as unknown as THREE.Material };
  }, [scene]);
  if (!geometry || !material) return null;
  return (
    <Instances geometry={geometry} material={material} limit={placements.length} castShadow={false} receiveShadow={false}>
      {placements.map((p, i) => (
        <Instance key={i} position={[p.x, 0, p.z]} rotation={[0, p.rot, 0]} scale={p.s} />
      ))}
    </Instances>
  );
}

const TOMBS = (() => {
  const out: { x: number; z: number; rot: number; s: number }[] = [];
  let seed = 7;
  const rand = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 9; col++) {
      if (rand() < 0.22) continue;
      const x = -30 + col * 7.2 + (rand() - 0.5) * 1.4;
      const z = 24 + row * 6.4 + (rand() - 0.5) * 1.2;
      if (Math.abs(x) < 4.2 && z > 55) continue; // keep the gate path clear
      if (x > -5 && x < 5) continue; // keep the main path clear
      out.push({ x, z, rot: (rand() - 0.5) * 0.5, s: 1.35 + rand() * 0.9 });
    }
  }
  return out;
})();

const CROSSES = TOMBS.filter((_, i) => i % 5 === 0).slice(0, 10).map((t, i) => ({
  ...t, x: t.x + 1.6, z: t.z + 1.1, rot: t.rot + 0.2 + i * 0.1, s: t.s * 0.85,
}));

// the old wooden crosses, leaning where the ground has shifted
const WOODEN_CROSSES = TOMBS.filter((_, i) => i % 7 === 2).slice(0, 9).map((t, i) => ({
  ...t, x: t.x - 1.3, z: t.z - 0.9, rot: t.rot - 0.35 + i * 0.08, s: t.s * 0.72,
}));

const TREES: { key: string; x: number; z: number; rot: number; s: number }[] = [
  { key: 'tree_barren', x: -34, z: 30, rot: 0.4, s: 12 },
  { key: 'tree_barren', x: 33, z: 36, rot: 1.2, s: 14 },
  { key: 'tree_barren', x: -28, z: 60, rot: 2.1, s: 13 },
  { key: 'tree_willow', x: 30, z: 62, rot: 0.9, s: 15 },
  { key: 'tree_willow', x: -36, z: 48, rot: 2.6, s: 11 },
  { key: 'tree_birch', x: 36, z: 48, rot: 1.7, s: 10 },
  { key: 'tree_autumn', x: 24, z: 70, rot: 0.2, s: 9 },
  { key: 'branch_shrub', x: -18, z: 68, rot: 1.1, s: 3.2 },
  { key: 'branch_shrub', x: 17, z: 25, rot: 2.4, s: 2.8 },
  { key: 'stump', x: -12, z: 33, rot: 0.6, s: 1.6 },
  { key: 'rock_pile', x: 12, z: 41, rot: 0.3, s: 1.9 },
  { key: 'rock_pile', x: -22, z: 52, rot: 1.9, s: 1.5 },
  { key: 'branch_dead', x: 6.5, z: 27, rot: 0.8, s: 2.2 },
  { key: 'monolith', x: -8.5, z: 47, rot: 0.4, s: 3.4 },
  { key: 'digging_pit', x: 9.5, z: 51, rot: 1.2, s: 3.2 },
];

export function Cemetery() {
  const mats = getMaterials();
  const quality = qualityPreset();

  // ground slab with a hole for the service tunnel exit
  const ground = useMemo(() => {
    const boxes = slabBoxes({ x0: -46, z0: 14, x1: 46, z1: 80 }, [], 0, 0.5);
    return boxesToGeometry(boxes, 4.5);
  }, []);
  const path = useMemo(() => {
    const g = new THREE.PlaneGeometry(4.6, 52);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);

  // iron fence around the graveyard
  const fencePosts = useMemo(() => {
    const posts: { x: number; z: number; rot: number }[] = [];
    for (let x = -44; x <= 44; x += 3.4) {
      posts.push({ x, z: 79.2, rot: 0 });
      if (Math.abs(x) > 4) posts.push({ x, z: 14.4, rot: 0 });
    }
    for (let z = 18; z <= 78; z += 3.4) {
      posts.push({ x: -45.2, z, rot: Math.PI / 2 });
      posts.push({ x: 45.2, z, rot: Math.PI / 2 });
    }
    return posts;
  }, []);

  return (
    <group>
      <mesh geometry={ground} material={mats.dirt} receiveShadow />
      <RigidBody type="fixed" colliders="trimesh">
        <mesh geometry={ground} material={mats.dirt} visible={false} />
      </RigidBody>

      {/* the path from the gate to the hospital doors */}
      <mesh geometry={path} position={[0, 0.012, 47]} rotation={[0, 0, 0]} receiveShadow>
        <meshStandardMaterial color={0x6d6455} roughness={1} />
      </mesh>
      <mesh position={[0, 0.014, 17.3]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[9, 6]} />
        <meshStandardMaterial color={0x5c5648} roughness={1} />
      </mesh>

      {/* gate + walls */}
      <GraveProp assetKey="gate_ornate" x={-3.1} z={64} rot={0} scale={4.4} />
      <GraveProp assetKey="gate_ornate" x={3.1} z={64} rot={0} scale={4.4} collider />
      <GraveProp assetKey="stone_wall" x={-7.4} z={64} rot={0} scale={7.4} />
      <GraveProp assetKey="stone_wall" x={7.4} z={64} rot={0} scale={7.4} />
      <GraveProp assetKey="fence_weathered" x={-16} z={64} rot={0} scale={6.5} />
      <GraveProp assetKey="fence_weathered" x={16} z={64} rot={0} scale={6.5} />
      <GraveProp assetKey="fence_weathered" x={-28} z={64} rot={0} scale={6.5} />
      <GraveProp assetKey="fence_weathered" x={28} z={64} rot={0} scale={6.5} />

      {fencePosts.filter((_, i) => i % 2 === 0).map((p, i) => (
        <GraveProp key={i} assetKey="fence_iron" x={p.x} z={p.z} rot={p.rot} scale={3.6} />
      ))}
      {/* rotten timber boundary along the west verge */}
      {[26, 34, 42, 50, 58, 66, 74].map((z, i) => (
        <GraveProp key={`wf${i}`} assetKey="fence_wood" x={-38.5} z={z} rot={Math.PI / 2} scale={5.2} />
      ))}
      <GraveProp assetKey="gate_rusted" x={44.4} z={70} rot={Math.PI / 2} scale={3.8} collider />

      <TombstoneField assetKey="tombstone" placements={TOMBS} />
      <TombstoneField assetKey="tombstone_celtic" placements={CROSSES} />
      <TombstoneField assetKey="cross" placements={WOODEN_CROSSES} />

      <GraveProp assetKey="mausoleum" x={-19} z={40} rot={0.35} scale={9} collider />
      <GraveProp assetKey="angel" x={14} z={29.5} rot={-0.4} scale={3.4} collider />
      <GraveProp assetKey="angel" x={-26} z={70} rot={0.9} scale={2.8} />
      <GraveProp assetKey="monolith" x={21} z={58} rot={0.2} scale={3.8} />
      <GraveProp assetKey="stone_wall" x={0} z={22} rot={0} scale={2.2} />

      {TREES.map((t, i) => (
        <GraveProp key={i} assetKey={t.key} x={t.x} z={t.z} rot={t.rot} scale={t.s} />
      ))}

      {/* the service hatch the tunnel ends at, padlocked from the inside */}
      <group position={[0, 0, 39.4]}>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.metal} receiveShadow>
          <planeGeometry args={[2.5, 2.1]} />
        </mesh>
        <mesh position={[0, 0.09, 0.95]} rotation={[-Math.PI / 2, 0, 0]} material={mats.rust}>
          <planeGeometry args={[2.6, 0.3]} />
        </mesh>
        <mesh position={[0, 0.09, -0.95]} rotation={[-Math.PI / 2, 0, 0]} material={mats.rust}>
          <planeGeometry args={[2.6, 0.3]} />
        </mesh>
        <mesh position={[1.35, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.rust}>
          <planeGeometry args={[0.3, 2.1]} />
        </mesh>
        <mesh position={[-1.35, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.rust}>
          <planeGeometry args={[0.3, 2.1]} />
        </mesh>
        <mesh position={[0.2, 0.16, 0.6]} material={mats.darkMetal}>
          <boxGeometry args={[0.5, 0.12, 0.18]} />
        </mesh>
      </group>

      {/* dead lamp by the gate */}
      {quality.lampGlow ? (
        <pointLight position={[3.4, 3.2, 64]} color="#ffbf7a" intensity={6} distance={14} decay={2} />
      ) : null}
    </group>
  );
}
