/**
 * Procedural PBR-ish materials. All textures are painted into canvases at
 * runtime (concrete, plaster, tiles, rust, wood, metal) so the download stays
 * tiny, nothing 404s, and the hospital has a coherent material language.
 */
import * as THREE from 'three';

let cache: Materials | null = null;

function canvas(size: number) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function noiseLayer(ctx: CanvasRenderingContext2D, size: number, alpha: number, scale = 1) {
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = Math.random() * 255;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = alpha;
  }
  const tmp = canvas(size);
  tmp.getContext('2d')!.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.drawImage(tmp, 0, 0, size, size);
  ctx.restore();
}

function blobs(ctx: CanvasRenderingContext2D, size: number, count: number, color: string, maxR = 60, alpha = 0.2) {
  for (let i = 0; i < count; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 6 + Math.random() * maxR;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha * (0.4 + Math.random() * 0.8);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function cracks(ctx: CanvasRenderingContext2D, size: number, count: number, color: string) {
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = 0.12 + Math.random() * 0.25;
    ctx.lineWidth = 0.6 + Math.random() * 1.6;
    let x = Math.random() * size;
    let y = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segs = 3 + Math.floor(Math.random() * 6);
    for (let s = 0; s < segs; s++) {
      x += (Math.random() - 0.5) * 90;
      y += (Math.random() - 0.5) * 90;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function makeTexture(size: number, paint: (ctx: CanvasRenderingContext2D) => void, repeat = 1) {
  const c = canvas(size);
  const ctx = c.getContext('2d')!;
  paint(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface Materials {
  wall: THREE.MeshStandardMaterial;
  wallDark: THREE.MeshStandardMaterial;
  tile: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  rust: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  door: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  lamp: THREE.MeshStandardMaterial;
  blood: THREE.MeshStandardMaterial;
  dirt: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  glowRed: THREE.MeshBasicMaterial;
  glowAmber: THREE.MeshBasicMaterial;
  glowGreen: THREE.MeshBasicMaterial;
  paper: THREE.MeshStandardMaterial;
  fabric: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
}

export function getMaterials(): Materials {
  if (cache) return cache;

  const wallTex = makeTexture(512, (ctx) => {
    ctx.fillStyle = '#7d7f78';
    ctx.fillRect(0, 0, 512, 512);
    noiseLayer(ctx, 512, 46);
    blobs(ctx, 512, 26, 'rgba(38,42,34,0.9)', 70, 0.35);
    blobs(ctx, 512, 12, 'rgba(120,96,64,0.9)', 40, 0.18);
    cracks(ctx, 512, 12, 'rgba(30,30,26,0.9)');
    // damp band
    const g = ctx.createLinearGradient(0, 380, 0, 512);
    g.addColorStop(0, 'rgba(30,36,30,0)');
    g.addColorStop(1, 'rgba(26,32,28,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 380, 512, 132);
  });

  const tileTex = makeTexture(512, (ctx) => {
    ctx.fillStyle = '#5f6563';
    ctx.fillRect(0, 0, 512, 512);
    noiseLayer(ctx, 512, 36);
    const n = 4;
    const s = 512 / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const shade = 88 + Math.random() * 26;
        ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 1})`;
        ctx.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
      }
    }
    for (let i = 0; i <= n; i++) {
      ctx.fillStyle = 'rgba(18,20,20,0.75)';
      ctx.fillRect(i * s - 2, 0, 3, 512);
      ctx.fillRect(0, i * s - 2, 512, 3);
    }
    blobs(ctx, 512, 22, 'rgba(20,18,12,0.9)', 50, 0.4);
    cracks(ctx, 512, 8, 'rgba(24,24,20,0.9)');
  });

  const concreteTex = makeTexture(512, (ctx) => {
    ctx.fillStyle = '#59595a';
    ctx.fillRect(0, 0, 512, 512);
    noiseLayer(ctx, 512, 62);
    blobs(ctx, 512, 30, 'rgba(28,28,28,0.9)', 90, 0.3);
    blobs(ctx, 512, 8, 'rgba(94,80,58,0.9)', 60, 0.2);
    cracks(ctx, 512, 16, 'rgba(20,20,20,0.9)');
  });

  const ceilTex = makeTexture(256, (ctx) => {
    ctx.fillStyle = '#6b6a64';
    ctx.fillRect(0, 0, 256, 256);
    noiseLayer(ctx, 256, 40);
    ctx.strokeStyle = 'rgba(30,30,28,0.5)';
    for (let i = 0; i < 256; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    }
    blobs(ctx, 256, 14, 'rgba(60,48,26,0.9)', 40, 0.35);
  });

  const metalTex = makeTexture(256, (ctx) => {
    ctx.fillStyle = '#676b6d';
    ctx.fillRect(0, 0, 256, 256);
    noiseLayer(ctx, 256, 30);
    ctx.strokeStyle = 'rgba(30,32,34,0.35)';
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      const y = Math.random() * 256;
      ctx.moveTo(0, y);
      ctx.lineTo(256, y + (Math.random() - 0.5) * 6);
      ctx.stroke();
    }
    blobs(ctx, 256, 10, 'rgba(112,70,38,0.9)', 26, 0.28);
  });

  const rustTex = makeTexture(256, (ctx) => {
    ctx.fillStyle = '#6b4530';
    ctx.fillRect(0, 0, 256, 256);
    noiseLayer(ctx, 256, 70);
    blobs(ctx, 256, 34, 'rgba(112,60,26,0.95)', 48, 0.45);
    blobs(ctx, 256, 16, 'rgba(36,28,24,0.95)', 30, 0.35);
  });

  const woodTex = makeTexture(256, (ctx) => {
    ctx.fillStyle = '#4d3a28';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      ctx.strokeStyle = `rgba(${20 + Math.random() * 40},${14 + Math.random() * 26},${8 + Math.random() * 18},${0.2 + Math.random() * 0.4})`;
      ctx.lineWidth = 1 + Math.random() * 3;
      ctx.beginPath();
      const y = Math.random() * 256;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(80, y + (Math.random() - 0.5) * 20, 170, y + (Math.random() - 0.5) * 20, 256, y + (Math.random() - 0.5) * 14);
      ctx.stroke();
    }
    noiseLayer(ctx, 256, 30);
  });

  const bloodTex = makeTexture(256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(60,6,10,0.92)';
    ctx.beginPath();
    ctx.ellipse(128, 128, 92, 74, 0.3, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 60 + Math.random() * 60;
      ctx.beginPath();
      ctx.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 3 + Math.random() * 16, 2 + Math.random() * 10, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 1);

  const dirtTex = makeTexture(512, (ctx) => {
    ctx.fillStyle = '#2b2a22';
    ctx.fillRect(0, 0, 512, 512);
    noiseLayer(ctx, 512, 80);
    blobs(ctx, 512, 40, 'rgba(18,20,14,0.9)', 90, 0.55);
    blobs(ctx, 512, 20, 'rgba(64,56,34,0.8)', 60, 0.3);
  });

  const brickTex = makeTexture(256, (ctx) => {
    ctx.fillStyle = '#4a3730';
    ctx.fillRect(0, 0, 256, 256);
    const bh = 32, bw = 64;
    for (let y = 0; y < 256; y += bh) {
      const off = (y / bh) % 2 ? bw / 2 : 0;
      for (let x = -bw; x < 256; x += bw) {
        const shade = 52 + Math.random() * 30;
        ctx.fillStyle = `rgb(${shade + 24},${shade},${shade - 10})`;
        ctx.fillRect(x + off + 2, y + 2, bw - 4, bh - 4);
      }
    }
    noiseLayer(ctx, 256, 40);
    blobs(ctx, 256, 18, 'rgba(20,18,14,0.9)', 40, 0.4);
  });

  const mkStd = (map: THREE.Texture, opts: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0.04, ...opts });

  cache = {
    wall: mkStd(wallTex, { color: 0xcfd2c9, roughness: 0.95 }),
    wallDark: mkStd(wallTex, { color: 0x5c615a, roughness: 0.98 }),
    tile: mkStd(tileTex, { color: 0xb9bfbb, roughness: 0.55, metalness: 0.06 }),
    concrete: mkStd(concreteTex, { color: 0x9aa0a2, roughness: 0.97 }),
    ceiling: mkStd(ceilTex, { color: 0xa8a9a2, roughness: 0.96 }),
    metal: mkStd(metalTex, { color: 0x9aa2a6, roughness: 0.42, metalness: 0.78 }),
    rust: mkStd(rustTex, { color: 0xa08060, roughness: 0.85, metalness: 0.35 }),
    wood: mkStd(woodTex, { color: 0xb59a7c, roughness: 0.88 }),
    door: mkStd(woodTex, { color: 0x8f7d68, roughness: 0.7, metalness: 0.12 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x8fb6c0, transparent: true, opacity: 0.18, roughness: 0.1, metalness: 0.1, depthWrite: false }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xdfe6e8, emissive: 0xdfe6e8, emissiveIntensity: 0.5, roughness: 0.4 }),
    blood: new THREE.MeshStandardMaterial({ map: bloodTex, transparent: true, roughness: 0.35, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
    dirt: mkStd(dirtTex, { color: 0x8a8a7c, roughness: 1 }),
    brick: mkStd(brickTex, { color: 0xa89078, roughness: 0.96 }),
    glowRed: new THREE.MeshBasicMaterial({ color: 0xff2a22 }),
    glowAmber: new THREE.MeshBasicMaterial({ color: 0xffb45a }),
    glowGreen: new THREE.MeshBasicMaterial({ color: 0x6aff9a }),
    paper: new THREE.MeshStandardMaterial({ color: 0xd8d2bd, roughness: 0.95 }),
    fabric: new THREE.MeshStandardMaterial({ color: 0x7b8a86, roughness: 0.98 }),
    darkMetal: mkStd(metalTex, { color: 0x40484c, roughness: 0.55, metalness: 0.7 }),
  };
  return cache;
}

export function disposeMaterials() {
  if (!cache) return;
  Object.values(cache).forEach((m: any) => {
    m.map?.dispose?.();
    m.dispose?.();
  });
  cache = null;
}
