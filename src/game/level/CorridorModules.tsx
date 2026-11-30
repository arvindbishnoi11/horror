import { useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { RigidBody } from '@react-three/rapier';
import { ASSET_BY_KEY } from '../../data/assetManifest';
import type { PropDef } from '../../data/types';
import { getMaterials } from '../../systems/materials';

/**
 * The three corridor GLBs from the repository, placed in the level.
 * Each module is sunk by its measured floor height so its floor plane matches
 * ours exactly (no step, no z-fighting, no floating props).
 */
function Module({
  assetKey, x, y, z, rot, scale, collider = true,
}: { assetKey: string; x: number; y: number; z: number; rot: number; scale: number; collider?: boolean }) {
  const entry = ASSET_BY_KEY[assetKey];
  const { scene } = useGLTF(entry.url, false, true);
  const clone = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o: any) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = true;
        o.frustumCulled = true;
        if (o.material) {
          o.material.side = THREE.FrontSide;
          if (o.material.roughness !== undefined) o.material.roughness = Math.min(1, (o.material.roughness ?? 0.9) * 1.05);
        }
      }
    });
    return c;
  }, [scene]);

  const floorOffset = (entry.floorY ?? 0) * scale;
  const yPos = y - floorOffset;

  if (collider) {
    return (
      <RigidBody type="fixed" colliders="trimesh" position={[x, yPos, z]} rotation={[0, rot, 0]} scale={scale}>
        <primitive object={clone} />
      </RigidBody>
    );
  }
  return <primitive object={clone} position={[x, yPos, z]} rotation={[0, rot, 0]} scale={scale} />;
}

export function CorridorModules({ props, floorY }: { props: PropDef[]; floorY: number }) {
  return (
    <group>
      {props.map((p, i) => (
        <Module
          key={i}
          assetKey={p.asset}
          x={p.x}
          y={floorY}
          z={p.z}
          rot={p.rot ?? 0}
          scale={p.scale ?? 1}
        />
      ))}
    </group>
  );
}

/** The old hospital block seen behind the playable wing (corridor_3). */
export function HospitalSilhouette() {
  const entry = ASSET_BY_KEY.corridor_3;
  const { scene } = useGLTF(entry.url, false, true);
  const clone = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o: any) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
        o.frustumCulled = true;
      }
    });
    return c;
  }, [scene]);
  const mats = getMaterials();
  return (
    <group>
      <primitive object={clone} position={[-6, -0.6, -46]} rotation={[0, 0.08, 0]} scale={0.115} />
      {/* hull that hides the interior of the silhouette from the player */}
      <mesh position={[-6, 6, -47]} material={mats.wallDark}>
        <boxGeometry args={[62, 13, 1]} />
      </mesh>
    </group>
  );
}
