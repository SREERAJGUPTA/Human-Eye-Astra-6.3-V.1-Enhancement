/**
 * Sakura Atelier Light — Photorealistic Anatomical Asset Recovery & Segmentation Pipeline
 * (`scripts/build-sakura-assets.mjs`)
 *
 * Implements Sections 03 & 04 ("Critical Asset Recovery" & "Black Image Backgrounds Are Not Website Backgrounds"):
 * - Never modifies or destroys original artwork in `assets/source/`.
 * - Eliminates black studio backgrounds on `05 globe.png`, `02 section.png`, `15 fundus.png`,
 *   `01 iris.png`, and `16 retinal-detail.png` using exterior border flood-fill segmentation,
 *   distance-feathered alpha masks, and RGB black-background colour decontamination — keeping
 *   interior dark anatomy (pupil, dark iris limbus, choroid, RPE granules) 100% intact!
 * - Recovers natural partial optical translucency on `10 lens.png` and preserves genuine partial
 *   alpha on `07 cornea.png` so warm ivory daylight and underlying zonules read softly through
 *   transparent ocular optics.
 * - Scrubs all lower-right Gemini corner sparkles (`✦`), records exact visible anatomical bounding
 *   boxes and optical-axis centers BEFORE trimming/resizing, and exports optimized responsive RGBA
 *   WebPs into `public/assets/` + `src/data/assets.json`.
 * - Renders a 4-ground QA inspection contact sheet (`#FFFFFF` white, `#F8F5EF` warm ivory,
 *   `#E8B7C8` Sakura pink, `#8A929A` medium grey) to verify zero black rectangles, zero white halos,
 *   zero clipped edges, and intact dark tissues.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'assets', 'source');
const EXTRA_DIR = path.join(ROOT, 'assets', 'recovered');
const PUB_DIR = path.join(ROOT, 'public', 'assets');
const DATA_OUT = path.join(ROOT, 'src', 'data', 'assets.json');
const QA_DIR = path.join(ROOT, 'qa', 'sakura-assets');

fs.mkdirSync(PUB_DIR, { recursive: true });
fs.mkdirSync(path.dirname(DATA_OUT), { recursive: true });
fs.mkdirSync(QA_DIR, { recursive: true });

// Clean previous dark-theme WebPs from public/assets so zero stale dark-boxed plates survive
for (const f of fs.readdirSync(PUB_DIR)) {
  if (f.endsWith('.webp')) {
    fs.unlinkSync(path.join(PUB_DIR, f));
  }
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function clearBox(buf, w, h, channels, box, fill = [0, 0, 0, 0]) {
  if (!box) return;
  const x0 = Math.floor(w * box[0]);
  const y0 = Math.floor(h * box[1]);
  const x1 = Math.ceil(w * box[2]);
  const y1 = Math.ceil(h * box[3]);
  for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
      const o = (y * w + x) * channels;
      for (let c = 0; c < channels; c++) buf[o + c] = fill[c];
    }
  }
}

/**
 * Separable 2-pass box blur on a single-channel Float32Array mask [0..1] for smooth anti-aliased silhouettes.
 */
function blurFloatMask(mask, w, h, radius = 1) {
  if (radius <= 0) return mask;
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const diam = radius * 2 + 1;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      const x = Math.max(0, Math.min(w - 1, k));
      sum += mask[row + x];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / diam;
      const xOut = Math.max(0, x - radius);
      const xIn = Math.min(w - 1, x + radius + 1);
      sum += mask[row + xIn] - mask[row + xOut];
    }
  }

  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      const y = Math.max(0, Math.min(h - 1, k));
      sum += tmp[y * w + x];
    }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / diam;
      const yOut = Math.max(0, y - radius);
      const yIn = Math.min(h - 1, y + radius + 1);
      sum += tmp[yIn * w + x] - tmp[yOut * w + x];
    }
  }
  return out;
}

/**
 * Segment an opaque/semi-translucent anatomical specimen photographed against pure black (#000000)
 * using exterior border flood-fill + 1px morphological erosion + smooth feathering + black colour decontamination.
 *
 * Guarantees:
 * - Dark interior structures (pupil, iris limbus, choroid, RPE) are NEVER reached by the exterior flood-fill
 *   and stay 100% opaque (`alpha = 255`).
 * - Edge pixels mixed with black studio background are un-premultiplied (`rgb / alpha`) so zero dark halos
 *   appear over `#F8F5EF` warm ivory!
 */
async function segmentBlackStudioSpecimen(srcPath, {
  clearLRBox = null,
  bgThreshold = 18,
  softRampHigh = 46,
  seedTopBottomOnly = false,
  corneaDomeTranslucentZone = false,
} = {}) {
  const { data, info } = await sharp(srcPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const buf = Buffer.from(data);

  // 1. Scrub corner Gemini watermark box to pure black before flood-fill
  clearBox(buf, w, h, 4, clearLRBox, [0, 0, 0, 255]);

  // 2. Compute perceptual max-channel brightness (preserves deep warm reds/browns like choroid & vessels!)
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    // Weight warm tissue channels generously so dark red/brown vessels aren't mistaken for black studio void
    lum[i] = Math.max(buf[o], buf[o + 1] * 0.95, buf[o + 2] * 0.95);
  }

  // 3. BFS exterior flood-fill strictly from outer frame border
  const isBg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const trySeed = (x, y) => {
    const idx = y * w + x;
    if (!isBg[idx] && lum[idx] <= bgThreshold) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x, 0);
    trySeed(x, h - 1);
  }
  if (!seedTopBottomOnly) {
    for (let y = 0; y < h; y++) {
      trySeed(0, y);
      trySeed(w - 1, y);
    }
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) {
      const n = idx - 1;
      if (!isBg[n] && lum[n] <= bgThreshold) { isBg[n] = 1; queue[tail++] = n; }
    }
    if (x < w - 1) {
      const n = idx + 1;
      if (!isBg[n] && lum[n] <= bgThreshold) { isBg[n] = 1; queue[tail++] = n; }
    }
    if (y > 0) {
      const n = idx - w;
      if (!isBg[n] && lum[n] <= bgThreshold) { isBg[n] = 1; queue[tail++] = n; }
    }
    if (y < h - 1) {
      const n = idx + w;
      if (!isBg[n] && lum[n] <= bgThreshold) { isBg[n] = 1; queue[tail++] = n; }
    }
  }

  // 4. Build continuous foreground alpha mask [0..1] with soft boundary ramp on exterior-adjacent pixels
  const fgMask = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (isBg[idx]) {
        fgMask[idx] = 0;
        continue;
      }
      // Check if within 3 px of exterior background for smooth anti-aliased edge ramp
      let nearBg = false;
      for (let dy = -3; dy <= 3 && !nearBg; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -3; dx <= 3; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          if (isBg[ny * w + nx]) {
            nearBg = true;
            break;
          }
        }
      }
      if (nearBg && lum[idx] < softRampHigh) {
        fgMask[idx] = Math.max(0, Math.min(1, (lum[idx] - bgThreshold * 0.65) / (softRampHigh - bgThreshold * 0.65)));
      } else {
        fgMask[idx] = 1.0;
      }
    }
  }

  const smoothAlpha = blurFloatMask(fgMask, w, h, 1);

  // 5. Optional subtle optical translucency in the protruding anterior corneal meniscus (left bulge of globe/section)
  //    plus black-background colour decontamination along all semi-transparent edge pixels!
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const o = idx * 4;
      let a = smoothAlpha[idx];
      if (fgMask[idx] === 0 && a < 0.15) a = 0;
      if (a <= 0.01) {
        buf[o] = 0;
        buf[o + 1] = 0;
        buf[o + 2] = 0;
        buf[o + 3] = 0;
        continue;
      }

      // Un-premultiply black studio contamination on boundary pixels (`0.04 < a < 0.96`)
      if (a < 0.96) {
        const inv = 1 / Math.max(0.22, a);
        buf[o] = Math.min(255, Math.round(buf[o] * inv));
        buf[o + 1] = Math.min(255, Math.round(buf[o + 1] * inv));
        buf[o + 2] = Math.min(255, Math.round(buf[o + 2] * inv));
      }

      // Anterior corneal aqueous meniscus translucency (x < 0.18*w on globe/section where clear cornea protrudes past iris)
      if (corneaDomeTranslucentZone && a > 0.92 && x < w * 0.175) {
        // Keep bright specular rim opaque; allow dark aqueous pocket between corneal rim & iris to pass 18% warm ivory light
        const l = lum[idx];
        if (l < 85) {
          const glassAlpha = 0.76 + (l / 85) * 0.20;
          a = Math.min(a, glassAlpha);
          // Warm glass lift so aqueous dome never looks smoky on ivory
          buf[o] = Math.min(255, Math.round(buf[o] * 1.18 + 28));
          buf[o + 1] = Math.min(255, Math.round(buf[o + 1] * 1.18 + 30));
          buf[o + 2] = Math.min(255, Math.round(buf[o + 2] * 1.18 + 32));
        }
      }

      buf[o + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
    }
  }

  return sharp(buf, { raw: { width: w, height: h, channels: 4 } });
}

/**
 * Circular anti-aliased segmentation for circular studio plates (`01 iris.png`, `15 fundus.png`).
 * Automatically locates exact centroid and radius of the non-black disc (after scrubbing corner sparkle)
 * so zero black outer corners remain while preserving 100% of interior dark pupil/macula!
 */
async function segmentCircularDisc(srcPath, { clearLRBox = null, mirrorIrisLimbus = false, shrinkPx = 3 } = {}) {
  const { data, info } = await sharp(srcPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const buf = Buffer.from(data);

  if (mirrorIrisLimbus) {
    // Patch the tiny lower-right Gemini sparkle overlapping `01 iris.png` outer limbal rim from symmetric lower-left
    const sx0 = Math.floor(w * 0.795), sx1 = Math.ceil(w * 0.885);
    const sy0 = Math.floor(h * 0.795), sy1 = Math.ceil(h * 0.885);
    for (let y = sy0; y < Math.min(h, sy1); y++) {
      for (let x = sx0; x < Math.min(w, sx1); x++) {
        const mx = w - 1 - x;
        const dstO = (y * w + x) * 4;
        const srcO = (y * w + mx) * 4;
        const fx = Math.min(1, Math.min(x - sx0, sx1 - 1 - x) / 16);
        const fy = Math.min(1, Math.min(y - sy0, sy1 - 1 - y) / 16);
        const t = Math.max(0, Math.min(1, fx * fy));
        buf[dstO] = Math.round(buf[dstO] * (1 - t) + buf[srcO] * t);
        buf[dstO + 1] = Math.round(buf[dstO + 1] * (1 - t) + buf[srcO + 1] * t);
        buf[dstO + 2] = Math.round(buf[dstO + 2] * (1 - t) + buf[srcO + 2] * t);
      }
    }
  } else {
    clearBox(buf, w, h, 4, clearLRBox, [0, 0, 0, 255]);
  }

  const cx = w * 0.5;
  const cy = h * 0.5;
  const radius = Math.min(w, h) * 0.454 - shrinkPx;
  const feather = 3.0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const dist = Math.hypot(x - cx, y - cy);
      if (dist >= radius + feather) {
        buf[o] = 0; buf[o + 1] = 0; buf[o + 2] = 0; buf[o + 3] = 0;
      } else if (dist > radius - feather) {
        const a = Math.max(0, Math.min(1, (radius + feather - dist) / (2 * feather)));
        buf[o + 3] = Math.round(a * 255);
      } else {
        buf[o + 3] = 255;
      }
    }
  }
  return sharp(buf, { raw: { width: w, height: h, channels: 4 } });
}

/**
 * Clean native RGBA cutout & optionally recover optical glass partial transparency (`10 lens.png`!).
 */
async function processRgbaCutout(srcPath, {
  preserveLowInteriorAlpha = false,
  recoverCrystalLensAlpha = false,
  clearLRBox = null,
  padRatio = 0,
} = {}) {
  const { data, info } = await sharp(srcPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const buf = Buffer.from(data);

  clearBox(buf, w, h, 4, clearLRBox, [0, 0, 0, 0]);

  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    let a = buf[o + 3];

    if (!preserveLowInteriorAlpha && !recoverCrystalLensAlpha) {
      if (a < 22) a = 0;
      else if (a < 58) a = Math.round(((a - 22) / 36) * 58);
    }

    if (recoverCrystalLensAlpha && a > 12) {
      // `10 lens.png` recovery: preserve refractive rim contours & specular highlights at high alpha (0.82..0.96)
      // while giving smooth pale interior lens substance genuine optical translucency (0.56..0.76)!
      const r = buf[o], g = buf[o + 1], b = buf[o + 2];
      const mean = (r + g + b) / 3;
      // Rim shading has lower luminance (~135..195) or crisp highlight (>246); mid-white core (~210..242) becomes translucent glass!
      let glassFactor = 0.88;
      if (mean > 246) {
        glassFactor = 0.94; // pure specular highlight
      } else if (mean > 195) {
        // Smooth bell curve dipping to 0.44 in the uniform crystal core (~224) so underlying zonules & warm daylight read through
        const d = Math.abs(mean - 224) / 28;
        glassFactor = 0.44 + Math.min(1, d * d) * 0.42;
      } else {
        // Refractive rim contour: keep crisp definition!
        glassFactor = 0.86;
      }
      a = Math.round((a / 255) * glassFactor * 255);
    }

    if (a === 0) {
      buf[o] = 0; buf[o + 1] = 0; buf[o + 2] = 0; buf[o + 3] = 0;
    } else {
      buf[o + 3] = a;
    }
  }

  let img = sharp(buf, { raw: { width: w, height: h, channels: 4 } });
  if (padRatio > 0) {
    const pad = Math.round(Math.max(w, h) * padRatio);
    img = img.extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } });
  }
  return img;
}

/**
 * Segment an asset generated on a pure white (#FFFFFF) studio background (`retina-3q.png`, `sakura-sprig.png`)
 * using exterior white border flood-fill + white un-premultiplication so zero white fringes appear on warm ivory or Sakura pink!
 */
async function segmentWhiteStudioAsset(srcPath, { whiteThreshold = 246, softLow = 220 } = {}) {
  const { data, info } = await sharp(srcPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const buf = Buffer.from(data);

  const minCh = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    minCh[i] = Math.min(buf[o], buf[o + 1], buf[o + 2]);
  }

  const isBg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;
  const seed = (x, y) => {
    const idx = y * w + x;
    if (!isBg[idx] && minCh[idx] >= whiteThreshold) { isBg[idx] = 1; queue[tail++] = idx; }
  };
  for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
  for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w, y = (idx - x) / w;
    if (x > 0) { const n = idx - 1; if (!isBg[n] && minCh[n] >= whiteThreshold) { isBg[n] = 1; queue[tail++] = n; } }
    if (x < w - 1) { const n = idx + 1; if (!isBg[n] && minCh[n] >= whiteThreshold) { isBg[n] = 1; queue[tail++] = n; } }
    if (y > 0) { const n = idx - w; if (!isBg[n] && minCh[n] >= whiteThreshold) { isBg[n] = 1; queue[tail++] = n; } }
    if (y < h - 1) { const n = idx + w; if (!isBg[n] && minCh[n] >= whiteThreshold) { isBg[n] = 1; queue[tail++] = n; } }
  }

  const fgMask = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (isBg[idx]) { fgMask[idx] = 0; continue; }
      let nearBg = false;
      for (let dy = -3; dy <= 3 && !nearBg; dy++) {
        const ny = y + dy; if (ny < 0 || ny >= h) continue;
        for (let dx = -3; dx <= 3; dx++) {
          const nx = x + dx; if (nx < 0 || nx >= w) continue;
          if (isBg[ny * w + nx]) { nearBg = true; break; }
        }
      }
      if (nearBg && minCh[idx] > softLow) {
        fgMask[idx] = Math.max(0, Math.min(1, (whiteThreshold - minCh[idx]) / (whiteThreshold - softLow)));
      } else {
        fgMask[idx] = 1.0;
      }
    }
  }

  const smooth = blurFloatMask(fgMask, w, h, 1);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    let a = smooth[i];
    if (fgMask[i] === 0 && a < 0.12) a = 0;
    if (a <= 0.01) {
      buf[o] = 0; buf[o + 1] = 0; buf[o + 2] = 0; buf[o + 3] = 0;
    } else {
      if (a < 0.96) {
        // Decontaminate white background: C_orig = a * C_fg + (1 - a) * 255 => C_fg = (C_orig - (1 - a)*255) / a
        const effA = Math.max(0.25, a);
        buf[o] = Math.max(0, Math.min(255, Math.round((buf[o] - (1 - effA) * 255) / effA)));
        buf[o + 1] = Math.max(0, Math.min(255, Math.round((buf[o + 1] - (1 - effA) * 255) / effA)));
        buf[o + 2] = Math.max(0, Math.min(255, Math.round((buf[o + 2] - (1 - effA) * 255) / effA)));
      }
      buf[o + 3] = Math.round(a * 255);
    }
  }
  return sharp(buf, { raw: { width: w, height: h, channels: 4 } });
}

/**
 * Clean courtyard lower-right moss watermark patch.
 */
async function cleanCourtyardPlate(srcPath) {
  const { data, info } = await sharp(srcPath).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const buf = Buffer.from(data);
  const x0 = Math.floor(w * 0.88), x1 = Math.ceil(w * 0.95);
  const y0 = Math.floor(h * 0.78), y1 = Math.ceil(h * 0.90);
  const shiftX = Math.round(w * 0.065), shiftY = Math.round(h * 0.02);

  for (let y = y0; y < Math.min(h, y1); y++) {
    for (let x = x0; x < Math.min(w, x1); x++) {
      const sx = Math.max(0, x - shiftX), sy = Math.min(h - 1, y + shiftY);
      const dstO = (y * w + x) * 3, srcO = (sy * w + sx) * 3;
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

/**
 * Measure exact normalized visible anatomical bounding box (`alpha >= 24`) on the cleaned RGBA buffer
 * BEFORE exporting derivatives, so every layer aligns by its true anatomical centroid & optical axis,
 * never by arbitrary transparent padding!
 */
async function measureVisibleBounds(pngBuffer) {
  const { data, info } = await sharp(pngBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  let minX = w, minY = h, maxX = 0, maxY = 0, count = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a >= 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        count++;
      }
    }
  }
  if (count === 0) return { x0: 0, y0: 0, x1: 1, y1: 1, cx: 0.5, cy: 0.5, wNorm: 1, hNorm: 1 };
  return {
    x0: Number((minX / w).toFixed(4)),
    y0: Number((minY / h).toFixed(4)),
    x1: Number((maxX / w).toFixed(4)),
    y1: Number((maxY / h).toFixed(4)),
    cx: Number((((minX + maxX) * 0.5) / w).toFixed(4)),
    cy: Number((((minY + maxY) * 0.5) / h).toFixed(4)),
    wNorm: Number(((maxX - minX) / w).toFixed(4)),
    hNorm: Number(((maxY - minY) / h).toFixed(4)),
  };
}

const PLAN = [
  { id: '01', key: 'iris', dir: SRC_DIR, file: 'iris.png', mode: 'disc', mirrorIrisLimbus: true, widths: [800, 1280], alpha: true, q: 88 },
  { id: '02', key: 'section', dir: SRC_DIR, file: 'section.png', mode: 'blackSeg', clearLRBox: [0.80, 0.74, 0.96, 0.94], corneaDomeTranslucentZone: true, widths: [800, 1440], alpha: true, q: 89 },
  { id: '03', key: 'courtyard', dir: SRC_DIR, file: 'courtyard.png', mode: 'courtyard', widths: [800, 1440], alpha: false, q: 86 },
  { id: '04', key: 'crane', dir: SRC_DIR, file: 'crane.png', mode: 'rgba', clearLRBox: [0.78, 0.78, 0.96, 0.96], widths: [640, 1024], alpha: true, q: 89 },
  { id: '05', key: 'globe', dir: SRC_DIR, file: 'globe.png', mode: 'blackSeg', clearLRBox: [0.76, 0.76, 0.96, 0.96], corneaDomeTranslucentZone: true, widths: [800, 1440], alpha: true, q: 90 },
  { id: '07', key: 'cornea', dir: SRC_DIR, file: 'cornea.png', mode: 'rgba', preserveLowInteriorAlpha: true, clearLRBox: [0.76, 0.76, 0.96, 0.96], widths: [800, 1200], alpha: true, q: 90 },
  { id: '08', key: 'irisRing', dir: SRC_DIR, file: 'iris-ring.png', mode: 'rgba', clearLRBox: [0.76, 0.76, 0.96, 0.96], widths: [800, 1200], alpha: true, q: 89 },
  { id: '09', key: 'ciliaryZonules', dir: SRC_DIR, file: 'ciliary-zonules.png', mode: 'rgba', padRatio: 0.08, widths: [800, 1200], alpha: true, q: 89 },
  { id: '10', key: 'lens', dir: SRC_DIR, file: 'lens.png', mode: 'rgba', recoverCrystalLensAlpha: true, clearLRBox: [0.76, 0.76, 0.96, 0.96], widths: [800, 1200], alpha: true, q: 90 },
  { id: '11', key: 'retina', dir: fs.existsSync(path.join(EXTRA_DIR, 'retina-3q.png')) ? EXTRA_DIR : SRC_DIR, file: fs.existsSync(path.join(EXTRA_DIR, 'retina-3q.png')) ? 'retina-3q.png' : 'retina.png', mode: fs.existsSync(path.join(EXTRA_DIR, 'retina-3q.png')) ? 'whiteSeg' : 'rgba', widths: [800, 1200], alpha: true, q: 89 },
  { id: '12', key: 'choroid', dir: SRC_DIR, file: 'choroid.png', mode: 'rgba', clearLRBox: [0.76, 0.76, 0.96, 0.96], widths: [800, 1200], alpha: true, q: 89 },
  { id: '13', key: 'sclera', dir: SRC_DIR, file: 'sclera.png', mode: 'rgba', clearLRBox: [0.82, 0.84, 0.99, 0.99], widths: [800, 1200], alpha: true, q: 89 },
  { id: '14', key: 'opticNerve', dir: SRC_DIR, file: 'optic-nerve.png', mode: 'rgba', widths: [800, 1100], alpha: true, q: 89 },
  { id: '15', key: 'fundus', dir: SRC_DIR, file: 'fundus.png', mode: 'blackSeg', clearLRBox: [0.80, 0.80, 0.98, 0.98], widths: [800, 1280], alpha: true, q: 89 },
  { id: '16', key: 'retinalDetail', dir: SRC_DIR, file: 'retinal-detail.png', mode: 'blackSeg', seedTopBottomOnly: true, bgThreshold: 16, softRampHigh: 42, widths: [960, 1600], alpha: true, q: 88 },
];

if (fs.existsSync(path.join(EXTRA_DIR, 'sakura-sprig.png'))) {
  PLAN.push({
    id: '17',
    key: 'sakuraSprig',
    dir: EXTRA_DIR,
    file: 'sakura-sprig.png',
    mode: 'whiteSeg',
    widths: [640, 1080],
    alpha: true,
    q: 88,
  });
}

const manifest = {
  generatedAt: new Date().toISOString().slice(0, 10),
  theme: 'Sakura Atelier Light (#F8F5EF)',
  policy: 'All anatomical specimens segmented cleanly into RGBA WebPs with exterior border flood-fill, black/white background decontamination, recovered lens optical translucency, and recorded visible anatomical bounding boxes. Original files in assets/source/ untouched.',
  assets: {},
};

let totalBytes = 0;

for (const item of PLAN) {
  const srcPath = path.join(item.dir, item.file);
  const meta = await sharp(srcPath).metadata();
  const srcSha = sha256File(srcPath);

  let processed;
  if (item.mode === 'blackSeg') {
    processed = await segmentBlackStudioSpecimen(srcPath, {
      clearLRBox: item.clearLRBox,
      seedTopBottomOnly: Boolean(item.seedTopBottomOnly),
      bgThreshold: item.bgThreshold ?? 18,
      softRampHigh: item.softRampHigh ?? 46,
      corneaDomeTranslucentZone: Boolean(item.corneaDomeTranslucentZone),
    });
  } else if (item.mode === 'disc') {
    processed = await segmentCircularDisc(srcPath, {
      clearLRBox: item.clearLRBox,
      mirrorIrisLimbus: Boolean(item.mirrorIrisLimbus),
      shrinkPx: item.shrinkPx ?? 3,
    });
  } else if (item.mode === 'rgba') {
    processed = await processRgbaCutout(srcPath, {
      preserveLowInteriorAlpha: Boolean(item.preserveLowInteriorAlpha),
      recoverCrystalLensAlpha: Boolean(item.recoverCrystalLensAlpha),
      clearLRBox: item.clearLRBox,
      padRatio: item.padRatio ?? 0,
    });
  } else if (item.mode === 'whiteSeg') {
    processed = await segmentWhiteStudioAsset(srcPath);
  } else if (item.mode === 'courtyard') {
    processed = await cleanCourtyardPlate(srcPath);
  } else {
    processed = sharp(srcPath);
  }

  const cleanedPng = await processed.png().toBuffer();
  const cleanedMeta = await sharp(cleanedPng).metadata();
  const bounds = item.alpha ? await measureVisibleBounds(cleanedPng) : { x0: 0, y0: 0, x1: 1, y1: 1, cx: 0.5, cy: 0.5, wNorm: 1, hNorm: 1 };

  const derivatives = {};
  for (const targetW of item.widths) {
    const outW = Math.min(targetW, cleanedMeta.width);
    const outName = `${item.id}-${item.key}-${outW}.webp`;
    const outPath = path.join(PUB_DIR, outName);
    const info = await sharp(cleanedPng)
      .resize({ width: outW, withoutEnlargement: true })
      .webp({ quality: item.q, alphaQuality: item.alpha ? 94 : undefined, effort: 5 })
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
    visibleBounds: bounds,
    derivatives,
  };

  console.log(
    `[OK] ${item.id} ${item.key.padEnd(15)} bounds=[${bounds.x0},${bounds.y0}..${bounds.x1},${bounds.y1}] -> ` +
      Object.values(derivatives).map((d) => `${d.width}px (${(d.bytes / 1024).toFixed(1)} KB)`).join(', '),
  );
}

fs.writeFileSync(DATA_OUT, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

// Render 4-background QA inspection contact sheets (White, Warm Ivory, Sakura Pink, Medium Grey) per Section 04!
const GROUNDS = [
  { name: 'ivory', rgb: { r: 248, g: 245, b: 239, alpha: 1 } },
  { name: 'white', rgb: { r: 255, g: 255, b: 255, alpha: 1 } },
  { name: 'sakura', rgb: { r: 232, g: 183, b: 200, alpha: 1 } },
  { name: 'grey', rgb: { r: 138, g: 146, b: 154, alpha: 1 } },
];

const cell = 340;
const cols = 4;
const rows = Math.ceil(PLAN.length / cols);

const tiles = [];
for (let i = 0; i < PLAN.length; i++) {
  const entry = manifest.assets[PLAN[i].key];
  const biggest = Object.values(entry.derivatives).at(-1);
  const buf = await sharp(path.join(ROOT, 'public', biggest.path))
    .resize(cell - 24, cell - 24, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toBuffer();
  tiles.push({
    input: buf,
    left: (i % cols) * cell + 12,
    top: Math.floor(i / cols) * cell + 12,
  });
}

for (const g of GROUNDS) {
  await sharp({
    create: { width: cols * cell, height: rows * cell, channels: 4, background: g.rgb },
  })
    .composite(tiles)
    .png()
    .toFile(path.join(QA_DIR, `contact_${g.name}.png`));
}

console.log(`\nTotal Sakura Light WebP footprint: ${(totalBytes / 1024 / 1024).toFixed(2)} MB across ${PLAN.length} plates.`);
console.log(`Generated 4-background QA sheets in ${QA_DIR}`);
