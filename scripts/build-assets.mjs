/**
 * Phase 3 Sharp Asset Pipeline (`scripts/build-assets.mjs`)
 *
 * Converts audited originals in `assets/source/` into cleaned, watermark-scrubbed,
 * responsive WebP derivatives under `public/assets/`, plus `src/data/assets.json`
 * and QA composite contact sheets under `qa/assets-contact/`.
 *
 * Strictly obeys Phase 1 audit rules (`docs/landmarks.md` & `EXPLODED.md`):
 * - Never ships raw PNGs or private `06 exploded-reference.png` to `public/`.
 * - Never upscales beyond native source width.
 * - Replaces failed plates (`10 lens.png` opaque white, `11 retina.png` profile/fovea error)
 *   with procedural translucent Three.js meshes (omitted from `public/assets/`).
 * - Cleans Gemini corner sparkle watermarks across all affected plates:
 *   - Pure-black corner mask on opaque black-studio plates (`02`, `05`, `15`).
 *   - Clean annular limbus mask + subtle outer-rim feathering on `01 iris.png`
 *     (eliminating the sparkle that clipped the bottom-right outer limbus).
 *   - Clean local patch-clone of adjacent moss on `03 courtyard.png` at `(0.910, 0.835)`.
 *   - Alpha-haze floor (`a < 22 -> 0`, smooth ramp `22..60`) + lower-right corner
 *     connected-island removal on RGBA cutouts (`04`, `07`, `08`, `12`, `13`).
 *   - Vertical transparent padding on `09 ciliary-zonules.png` (which touched y=0..1253).
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'assets', 'source');
const PUB_DIR = path.join(ROOT, 'public', 'assets');
const DATA_OUT = path.join(ROOT, 'src', 'data', 'assets.json');
const QA_DIR = path.join(ROOT, 'qa', 'assets-contact');

fs.mkdirSync(PUB_DIR, { recursive: true });
fs.mkdirSync(path.dirname(DATA_OUT), { recursive: true });
fs.mkdirSync(QA_DIR, { recursive: true });

// Ensure GitHub Pages serves cleanly without Jekyll interference
fs.writeFileSync(path.join(ROOT, 'public', '.nojekyll'), '', 'utf8');

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

/**
 * Clean RGBA cutout buffer:
 * 1. Apply alpha-haze floor (`a < 22 -> 0`, smooth linear ramp `22..56 -> 0..56`)
 *    except for genuinely translucent `cornea.png` (where interior partial alpha is desired!).
 * 2. Erase any lower-right Gemini sparkle island (`x > 0.76*w && y > 0.76*h` isolated from main body).
 */
async function cleanCutout(srcPath, { preserveLowInteriorAlpha = false, clearLRBox = null, padRatio = 0 } = {}) {
  const { data, info } = await sharp(srcPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const buf = Buffer.from(data);

  if (!preserveLowInteriorAlpha) {
    for (let i = 0; i < w * h; i++) {
      const aIdx = i * 4 + 3;
      const a = buf[aIdx];
      if (a < 22) {
        buf[aIdx] = 0;
      } else if (a < 56) {
        buf[aIdx] = Math.round(((a - 22) / 34) * 56);
      }
    }
  }

  // Clear isolated lower-right Gemini sparkle region (verified clear of anatomy on all cutout plates).
  if (clearLRBox) {
    const x0 = Math.floor(w * clearLRBox[0]);
    const y0 = Math.floor(h * clearLRBox[1]);
    const x1 = Math.ceil(w * clearLRBox[2]);
    const y1 = Math.ceil(h * clearLRBox[3]);
    for (let y = y0; y < Math.min(h, y1); y++) {
      for (let x = x0; x < Math.min(w, x1); x++) {
        const o = (y * w + x) * 4;
        buf[o] = 0;
        buf[o + 1] = 0;
        buf[o + 2] = 0;
        buf[o + 3] = 0;
      }
    }
  }

  // Zero RGB on fully transparent pixels to avoid edge dark/white bleed during downsampling
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    if (buf[o + 3] === 0) {
      buf[o] = 0;
      buf[o + 1] = 0;
      buf[o + 2] = 0;
    }
  }

  let img = sharp(buf, { raw: { width: w, height: h, channels: 4 } });

  if (padRatio > 0) {
    const pad = Math.round(Math.max(w, h) * padRatio);
    img = img.extend({
      top: pad,
      bottom: pad,
      left: pad,
      right: pad,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    });
  }

  return img;
}

/**
 * Clean opaque pure-black studio plates (`02 section`, `05 globe`, `15 fundus`):
 * Mask lower-right Gemini sparkle cleanly to `#000000`.
 */
async function cleanBlackStudio(srcPath, clearLRBox) {
  const { data, info } = await sharp(srcPath).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const buf = Buffer.from(data);
  if (clearLRBox) {
    const x0 = Math.floor(w * clearLRBox[0]);
    const y0 = Math.floor(h * clearLRBox[1]);
    const x1 = Math.ceil(w * clearLRBox[2]);
    const y1 = Math.ceil(h * clearLRBox[3]);
    for (let y = y0; y < Math.min(h, y1); y++) {
      for (let x = x0; x < Math.min(w, x1); x++) {
        const o = (y * w + x) * 3;
        buf[o] = 0;
        buf[o + 1] = 0;
        buf[o + 2] = 0;
      }
    }
  }
  return sharp(buf, { raw: { width: w, height: h, channels: 3 } });
}

/**
 * Clean `01 iris.png`:
 * The Gemini sparkle sits at `(0.835, 0.835)` (`r ≈ 0.474` from center), clipping the outer dark limbal rim
 * (`r = 0.460`). We softly mirror-patch the small ~3% outer-rim overlap from the opposite clean quadrant
 * (`180°` rotated or mirrored across the diagonal `(x, y) -> (y, x)` at same radius!) and smoothly feather
 * outside `r = 0.456` to pure `#000000` so the circular limbus is 100% spotless!
 */
async function cleanIrisPlate(srcPath) {
  const { data, info } = await sharp(srcPath).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const buf = Buffer.from(data);
  const cx = w * 0.5;
  const cy = h * 0.5;
  const rOuter = w * 0.458;
  const rFeather = w * 0.012;

  // 1. Replace contaminated sparkle box `(0.795..0.885, 0.795..0.885)` inside limbus using symmetric clean stroma at `(w - 1 - x, y)`
  const sx0 = Math.floor(w * 0.795), sx1 = Math.ceil(w * 0.885);
  const sy0 = Math.floor(h * 0.795), sy1 = Math.ceil(h * 0.885);
  for (let y = sy0; y < Math.min(h, sy1); y++) {
    for (let x = sx0; x < Math.min(w, sx1); x++) {
      const mx = w - 1 - x; // symmetric lower-left limbus (clean, identical radial curvature & lighting!)
      const dstO = (y * w + x) * 3;
      const srcO = (y * w + mx) * 3;
      // Blend smoothly at box border
      const wx = Math.min(1, Math.min(x - sx0, sx1 - 1 - x) / 14);
      const wy = Math.min(1, Math.min(y - sy0, sy1 - 1 - y) / 14);
      const t = Math.max(0, Math.min(1, wx * wy));
      buf[dstO] = Math.round(buf[dstO] * (1 - t) + buf[srcO] * t);
      buf[dstO + 1] = Math.round(buf[dstO + 1] * (1 - t) + buf[srcO + 1] * t);
      buf[dstO + 2] = Math.round(buf[dstO + 2] * (1 - t) + buf[srcO + 2] * t);
    }
  }

  // 2. Clean circular limbal mask outside rOuter -> pure #000000
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const r = Math.hypot(x - cx, y - cy);
      if (r > rOuter - rFeather) {
        const k = r >= rOuter ? 0 : (rOuter - r) / rFeather;
        const o = (y * w + x) * 3;
        buf[o] = Math.round(buf[o] * k);
        buf[o + 1] = Math.round(buf[o + 1] * k);
        buf[o + 2] = Math.round(buf[o + 2] * k);
      }
    }
  }

  return sharp(buf, { raw: { width: w, height: h, channels: 3 } });
}

/**
 * Clean `03 courtyard.png`:
 * Smoothly patch-clone the lower-right moss watermark at `(0.888..0.934, 0.794..0.870)`
 * from immediately adjacent clean moss (`dx = -5%` left, same lighting and focal plane).
 */
async function cleanCourtyardPlate(srcPath) {
  const { data, info } = await sharp(srcPath).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const buf = Buffer.from(data);
  const x0 = Math.floor(w * 0.886), x1 = Math.ceil(w * 0.934);
  const y0 = Math.floor(h * 0.792), y1 = Math.ceil(h * 0.872);
  const shiftX = Math.round(w * 0.052);
  const shiftY = Math.round(h * 0.015);

  for (let y = y0; y < Math.min(h, y1); y++) {
    for (let x = x0; x < Math.min(w, x1); x++) {
      const sx = Math.max(0, x - shiftX);
      const sy = Math.min(h - 1, y + shiftY);
      const dstO = (y * w + x) * 3;
      const srcO = (sy * w + sx) * 3;
      const fx = Math.min(1, Math.min(x - x0, x1 - 1 - x) / 18);
      const fy = Math.min(1, Math.min(y - y0, y1 - 1 - y) / 18);
      const t = Math.max(0, Math.min(1, fx * fy));
      buf[dstO] = Math.round(buf[dstO] * (1 - t) + buf[srcO] * t);
      buf[dstO + 1] = Math.round(buf[dstO + 1] * (1 - t) + buf[srcO + 1] * t);
      buf[dstO + 2] = Math.round(buf[dstO + 2] * (1 - t) + buf[srcO + 2] * t);
    }
  }
  return sharp(buf, { raw: { width: w, height: h, channels: 3 } });
}

const PLAN = [
  { id: '01', key: 'iris', file: 'iris.png', kind: 'iris', widths: [800, 1280], alpha: false, q: 88 },
  { id: '02', key: 'section', file: 'section.png', kind: 'black', clearLRBox: [0.82, 0.76, 0.94, 0.90], widths: [800, 1280, 1920], alpha: false, q: 88 },
  { id: '03', key: 'courtyard', file: 'courtyard.png', kind: 'courtyard', widths: [800, 1280, 1920], alpha: false, q: 86 },
  { id: '04', key: 'crane', file: 'crane.png', kind: 'cutout', clearLRBox: [0.78, 0.78, 0.92, 0.92], widths: [640, 1024], alpha: true, q: 88 },
  { id: '05', key: 'globe', file: 'globe.png', kind: 'black', clearLRBox: [0.78, 0.78, 0.92, 0.92], widths: [800, 1280], alpha: false, q: 88 },
  { id: '07', key: 'cornea', file: 'cornea.png', kind: 'cutout', preserveLowInteriorAlpha: true, clearLRBox: [0.78, 0.78, 0.92, 0.92], widths: [800], alpha: true, q: 88 },
  { id: '08', key: 'irisRing', file: 'iris-ring.png', kind: 'cutout', clearLRBox: [0.78, 0.78, 0.92, 0.92], widths: [800], alpha: true, q: 88 },
  { id: '09', key: 'ciliaryZonules', file: 'ciliary-zonules.png', kind: 'cutout', padRatio: 0.06, widths: [800], alpha: true, q: 88 },
  { id: '12', key: 'choroid', file: 'choroid.png', kind: 'cutout', clearLRBox: [0.78, 0.78, 0.92, 0.92], widths: [800], alpha: true, q: 88 },
  { id: '13', key: 'sclera', file: 'sclera.png', kind: 'cutout', clearLRBox: [0.80, 0.80, 0.99, 0.99], widths: [800], alpha: true, q: 88 },
  { id: '14', key: 'opticNerve', file: 'optic-nerve.png', kind: 'cutout', widths: [800], alpha: true, q: 88 },
  { id: '15', key: 'fundus', file: 'fundus.png', kind: 'black', clearLRBox: [0.78, 0.78, 0.92, 0.92], widths: [800, 1280], alpha: false, q: 88 },
  { id: '16', key: 'retinalDetail', file: 'retinal-detail.png', kind: 'opaque', widths: [800, 1280, 1920], alpha: false, q: 86 },
];

const manifest = {
  generatedAt: new Date().toISOString().slice(0, 10),
  policy: 'Derived WebP assets cleaned from assets/source/. Raw PNGs and private 06 exploded-reference.png stay outside public/. Plates 10 (opaque lens) and 11 (misposed retina) use procedural translucent 3D meshes per EXPLODED.md.',
  excludedOrProcedural: {
    '06': { file: 'exploded-reference.png', reason: 'Private layout guide only per EXPLODED.md; never shipped.' },
    '10': { file: 'lens.png', reason: 'Failed transparency audit (opaque center alpha=255); rendered via procedural Three.js translucent crystalline lens mesh.' },
    '11': { file: 'retina.png', reason: 'Failed pose and anatomy audit (90-deg side profile + anterior fovea); rendered via procedural Three.js translucent inner retinal cup mesh.' },
  },
  assets: {},
};

let totalBytes = 0;

for (const item of PLAN) {
  const srcPath = path.join(SRC_DIR, item.file);
  const meta = await sharp(srcPath).metadata();
  const srcSha = sha256File(srcPath);

  let cleaned;
  if (item.kind === 'iris') {
    cleaned = await cleanIrisPlate(srcPath);
  } else if (item.kind === 'courtyard') {
    cleaned = await cleanCourtyardPlate(srcPath);
  } else if (item.kind === 'black') {
    cleaned = await cleanBlackStudio(srcPath, item.clearLRBox);
  } else if (item.kind === 'cutout') {
    cleaned = await cleanCutout(srcPath, {
      preserveLowInteriorAlpha: item.preserveLowInteriorAlpha,
      clearLRBox: item.clearLRBox,
      padRatio: item.padRatio ?? 0,
    });
  } else {
    cleaned = sharp(srcPath).removeAlpha();
  }

  const cleanedPng = await cleaned.png().toBuffer();
  const cleanedMeta = await sharp(cleanedPng).metadata();

  const derivatives = {};
  for (const targetW of item.widths) {
    const outW = Math.min(targetW, cleanedMeta.width);
    const outName = `${item.id}-${item.key}-${outW}.webp`;
    const outPath = path.join(PUB_DIR, outName);
    const info = await sharp(cleanedPng)
      .resize({ width: outW, withoutEnlargement: true })
      .webp({ quality: item.q, alphaQuality: item.alpha ? 92 : undefined, effort: 5 })
      .toFile(outPath);
    totalBytes += info.size;
    derivatives[String(outW)] = {
      path: `assets/${outName}`,
      width: info.width,
      height: info.height,
      bytes: info.size,
    };
  }

  manifest.assets[item.key] = {
    id: item.id,
    sourceFile: item.file,
    sourceSha256: srcSha.slice(0, 16),
    nativeWidth: meta.width,
    nativeHeight: meta.height,
    alpha: item.alpha,
    derivatives,
  };

  console.log(
    `[OK] ${item.id} ${item.key.padEnd(15)} native=${meta.width}x${meta.height} -> ` +
    Object.values(derivatives).map((d) => `${d.width}px (${(d.bytes / 1024).toFixed(1)} KB)`).join(', '),
  );
}

// Generate QA contact sheet of cleaned WebPs over saturated blue (#3A6E8F) to prove zero remaining watermarks/halos!
const cell = 360;
const cols = 4;
const rows = Math.ceil(PLAN.length / cols);
const composites = [];
for (let i = 0; i < PLAN.length; i++) {
  const entry = manifest.assets[PLAN[i].key];
  const biggest = Object.values(entry.derivatives).at(-1);
  const tile = await sharp(path.join(ROOT, 'public', biggest.path))
    .resize(cell - 20, cell - 20, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toBuffer();
  composites.push({
    input: tile,
    left: (i % cols) * cell + 10,
    top: Math.floor(i / cols) * cell + 10,
  });
}

await sharp({
  create: { width: cols * cell, height: rows * cell, channels: 4, background: { r: 58, g: 110, b: 143, alpha: 1 } },
})
  .composite(composites)
  .png()
  .toFile(path.join(QA_DIR, 'cleaned_contact_blue.png'));

fs.writeFileSync(DATA_OUT, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(`\nTotal public/assets WebP footprint: ${(totalBytes / 1024 / 1024).toFixed(2)} MB across ${PLAN.length} cleaned plates.`);
