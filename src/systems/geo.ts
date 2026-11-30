import * as THREE from 'three';
import type { Rect } from '../data/types';

export interface BoxSpec {
  x: number; y: number; z: number; w: number; h: number; d: number;
}

/**
 * Build one merged geometry from many boxes with world-space tiling UVs.
 * One draw call per material for the whole storey.
 */
export function boxesToGeometry(boxes: BoxSpec[], tile = 1.6, skipFaces: 'bottom' | 'top' | 'none' = 'none'): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  const push = (quad: number[][], nx: number, ny: number, nz: number, uw: number, uh: number) => {
    const base = pos.length / 3;
    for (let i = 0; i < 4; i++) {
      pos.push(quad[i][0], quad[i][1], quad[i][2]);
      nor.push(nx, ny, nz);
    }
    uv.push(0, 0, uw, 0, uw, uh, 0, uh);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  for (const b of boxes) {
    const { x, y, z, w, h, d } = b;
    const x0 = x - w / 2, x1 = x + w / 2;
    const y0 = y, y1 = y + h;
    const z0 = z - d / 2, z1 = z + d / 2;
    // +x
    push([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], 1, 0, 0, d / tile, h / tile);
    // -x
    push([[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], -1, 0, 0, d / tile, h / tile);
    // +z
    push([[x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1]], 0, 0, 1, w / tile, h / tile);
    // -z
    push([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], 0, 0, -1, w / tile, h / tile);
    if (skipFaces !== 'top') {
      push([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], 0, 1, 0, w / tile, d / tile);
    }
    if (skipFaces !== 'bottom') {
      push([[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]], 0, -1, 0, w / tile, d / tile);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** boxes that cover a rect minus rectangular holes (supports several holes) */
export function slabBoxes(rect: Rect, holes: Rect[], y: number, thickness: number): BoxSpec[] {
  if (!holes.length) {
    return [{ x: (rect.x0 + rect.x1) / 2, y: y - thickness, z: (rect.z0 + rect.z1) / 2, w: rect.x1 - rect.x0, h: thickness, d: rect.z1 - rect.z0 }];
  }
  // slice along z at every hole edge, then punch x ranges per slice
  const zCuts = Array.from(new Set([rect.z0, rect.z1, ...holes.flatMap((h) => [Math.max(rect.z0, h.z0), Math.min(rect.z1, h.z1)])]))
    .filter((v) => v >= rect.z0 - 1e-6 && v <= rect.z1 + 1e-6)
    .sort((a, b) => a - b);
  const boxes: BoxSpec[] = [];
  for (let i = 0; i < zCuts.length - 1; i++) {
    const z0 = zCuts[i], z1 = zCuts[i + 1];
    if (z1 - z0 < 0.01) continue;
    const midZ = (z0 + z1) / 2;
    const active = holes.filter((h) => midZ > h.z0 && midZ < h.z1);
    let spans: [number, number][] = [[rect.x0, rect.x1]];
    for (const h of active) {
      const next: [number, number][] = [];
      for (const [a, b] of spans) {
        if (h.x1 <= a || h.x0 >= b) { next.push([a, b]); continue; }
        if (h.x0 > a) next.push([a, Math.min(h.x0, b)]);
        if (h.x1 < b) next.push([Math.max(h.x1, a), b]);
      }
      spans = next;
    }
    for (const [a, b] of spans) {
      if (b - a < 0.01) continue;
      boxes.push({ x: (a + b) / 2, y: y - thickness, z: midZ, w: b - a, h: thickness, d: z1 - z0 });
    }
  }
  return boxes;
}

/** flat quad lying on the floor for decals */
export function planeGeometry(w: number, d: number) {
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  return g;
}
