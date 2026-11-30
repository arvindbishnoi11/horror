/**
 * Generates the Android launcher icons + adaptive-icon foreground with a tiny
 * PNG encoder (node:zlib). No image tooling required:
 *
 *   node tools/make-android-icons.mjs
 *
 * Art: a bone cross over a lit doorway in the fog, with a blood drip.
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/* ------------------------------------------------------------------ png ---- */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ---------------------------------------------------------------- canvas --- */

class Canvas {
  constructor(size) {
    this.size = size;
    this.data = Buffer.alloc(size * size * 4);
  }

  blend(x, y, r, g, b, a) {
    if (a <= 0) return;
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return;
    const i = (y * this.size + x) * 4;
    const d = this.data;
    const sa = a / 255;
    const da = d[i + 3] / 255;
    const oa = sa + da * (1 - sa);
    if (oa <= 0) return;
    d[i] = Math.round((r * sa + d[i] * da * (1 - sa)) / oa);
    d[i + 1] = Math.round((g * sa + d[i + 1] * da * (1 - sa)) / oa);
    d[i + 2] = Math.round((b * sa + d[i + 2] * da * (1 - sa)) / oa);
    d[i + 3] = Math.round(oa * 255);
  }

  /** coverage-mask fill: fn(x, y) → alpha 0..1 in supersampled space */
  fillMask(mask, r, g, b, alpha = 1) {
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        const a = mask(x + 0.5, y + 0.5);
        if (a > 0) this.blend(x, y, r, g, b, Math.min(255, a * 255 * alpha));
      }
    }
  }

  circle(cx, cy, radius, r, g, b, alpha = 1, soft = 1) {
    this.fillMask((x, y) => {
      const d = Math.hypot(x - cx, y - cy);
      return Math.max(0, Math.min(1, (radius - d) / soft));
    }, r, g, b, alpha);
  }

  rect(x0, y0, x1, y1, r, g, b, alpha = 1, soft = 1) {
    this.fillMask((x, y) => {
      const inX = Math.min(x - x0, x1 - x) / soft;
      const inY = Math.min(y - y0, y1 - y) / soft;
      return Math.max(0, Math.min(1, Math.min(inX, inY)));
    }, r, g, b, alpha);
  }
}

/* ------------------------------------------------------------------ art ---- */

function drawMark(cv, cx, cy, scale, opts = {}) {
  const bone = [222, 214, 198];
  const blood = [154, 32, 32];
  const armW = 0.17 * scale;
  const armL = 0.62 * scale;
  const barW = 0.46 * scale;
  const barH = 0.155 * scale;
  const barY = cy - 0.2 * scale;

  // vertical arm
  cv.rect(cx - armW / 2, cy - armL / 2, cx + armW / 2, cy + armL / 2, bone[0], bone[1], bone[2], 1, 1.4);
  // horizontal arm
  cv.rect(cx - barW / 2, barY, cx + barW / 2, barY + barH, bone[0], bone[1], bone[2], 1, 1.4);

  // blood running down from the joint
  cv.rect(cx - 0.022 * scale, barY + barH * 0.6, cx + 0.022 * scale, cy + 0.34 * scale, blood[0], blood[1], blood[2], 0.85, 1);
  cv.circle(cx, cy + 0.35 * scale, 0.032 * scale, blood[0], blood[1], blood[2], 0.9, 2.4);

  // faint halo so the mark reads on a dark launcher
  const halo = cv.circle.bind(cv);
  void halo;
  if (opts.glow) {
    cv.fillMask((x, y) => {
      const d = Math.hypot(x - cx, y - cy) / (0.62 * scale);
      return Math.max(0, 1 - d) * 0.16;
    }, 150, 200, 190, 1);
  }
}

function noise(cv, amount) {
  const s = cv.size;
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const n = (Math.random() - 0.5) * amount;
      const i = (y * s + x) * 4;
      for (let c = 0; c < 3; c++) cv.data[i + c] = Math.max(0, Math.min(255, cv.data[i + c] + n));
    }
  }
}

/** square icon with rounded corners */
function makeSquare(size) {
  const S = size * 4;
  const cv = new Canvas(S);
  // rounded-square background with a vertical gradient
  const radius = S * 0.19;
  cv.fillMask((x, y) => {
    const dx = Math.max(radius - x, 0) + Math.max(x - (S - radius), 0);
    const dy = Math.max(radius - y, 0) + Math.max(y - (S - radius), 0);
    const d = Math.hypot(dx, dy);
    return Math.max(0, Math.min(1, (radius - d) / 1.6));
  }, 10, 13, 17, 1);

  // fog gradient
  cv.fillMask((x, y) => {
    const t = y / S;
    return Math.min(1, 0.55 * Math.pow(t, 1.6));
  }, 26, 34, 40, 1);
  cv.fillMask((x, y) => {
    const d = Math.hypot(x - S / 2, y - S * 0.44) / (S * 0.62);
    return Math.max(0, 1 - d) * 0.18;
  }, 90, 120, 130, 1);

  drawMark(cv, S / 2, S * 0.47, S * 0.52, { glow: true });
  noise(cv, 10);
  return downscale(cv, size);
}

/** round legacy icon */
function makeRound(size) {
  const S = size * 4;
  const cv = new Canvas(S);
  cv.circle(S / 2, S / 2, S / 2 - 1, 10, 13, 17, 1, 1.6);
  cv.fillMask((x, y) => {
    const d = Math.hypot(x - S / 2, y - S * 0.44) / (S * 0.6);
    return Math.max(0, 1 - d) * 0.2;
  }, 90, 120, 130, 1);
  drawMark(cv, S / 2, S * 0.47, S * 0.5, { glow: true });
  noise(cv, 10);
  return downscale(cv, size);
}

/** adaptive-icon foreground: transparent, mark inside the 66% safe zone */
function makeForeground(size) {
  const S = size * 4;
  const cv = new Canvas(S);
  drawMark(cv, S / 2, S / 2, S * 0.44, { glow: false });
  return downscale(cv, size);
}

function downscale(src, size) {
  const out = new Canvas(size);
  const f = src.size / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < f; sy++) {
        for (let sx = 0; sx < f; sx++) {
          const i = ((y * f + sy) * src.size + (x * f + sx)) * 4;
          const sa = src.data[i + 3] / 255;
          r += src.data[i] * sa;
          g += src.data[i + 1] * sa;
          b += src.data[i + 2] * sa;
          a += sa;
        }
      }
      const n = f * f;
      const i = (y * size + x) * 4;
      if (a > 0) {
        out.data[i] = Math.round(r / a);
        out.data[i + 1] = Math.round(g / a);
        out.data[i + 2] = Math.round(b / a);
      }
      out.data[i + 3] = Math.round((a / n) * 255);
    }
  }
  return out;
}

/* ----------------------------------------------------------------- main ---- */

const DENSITIES = [
  ['mdpi', 48, 108],
  ['hdpi', 72, 162],
  ['xhdpi', 96, 216],
  ['xxhdpi', 144, 324],
  ['xxxhdpi', 192, 432],
];

const root = join(process.cwd(), 'android/app/src/main/res');
let written = 0;
for (const [density, icon, foreground] of DENSITIES) {
  const dir = join(root, `mipmap-${density}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'ic_launcher.png'), encodePng(icon, icon, makeSquare(icon).data));
  writeFileSync(join(dir, 'ic_launcher_round.png'), encodePng(icon, icon, makeRound(icon).data));
  const fg = makeForeground(foreground);
  writeFileSync(join(dir, 'ic_launcher_foreground.png'), encodePng(foreground, foreground, fg.data));
  written += 3;
  console.log(`  ${density.padEnd(8)} ${icon}px icon, ${foreground}px foreground`);
}
console.log(`wrote ${written} PNGs to android/app/src/main/res/mipmap-*`);

/* PWA icons (browser "add to home screen", also handy for a TWA) */
const pub = join(process.cwd(), 'public');
mkdirSync(pub, { recursive: true });
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512]]) {
  writeFileSync(join(pub, name), encodePng(size, size, makeSquare(size).data));
  console.log(`  public/${name} ${size}px`);
}
void dirname;
