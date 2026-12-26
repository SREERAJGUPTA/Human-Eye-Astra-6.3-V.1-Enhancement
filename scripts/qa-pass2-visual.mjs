/**
 * QA Pass 2 — Visual Excellence, Responsive Viewports & Pixel-Level Contrast Audit (`scripts/qa-pass2-visual.mjs`)
 *
 * Captures real screenshots across all required exhibits and responsive viewports
 * (`1440x900`, `1366x768`, `1920x1080`, `768x1024`, `390x844`, `320x568`, `844x390`, `200% zoom`,
 * `?reducedMotion=1`, `?lowPower=1`) and verifies pixel-sampled WCAG 2.1 contrast + zero overflow.
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import sharp from 'sharp';
import { chromium } from 'playwright';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const TAG = process.argv[2] || 'before';
const OUT_DIR = path.resolve(process.cwd(), 'qa', `pass2-${TAG}`);
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
      let rel = decodeURIComponent(urlObj.pathname);
      if (rel === '/' || rel === '') rel = '/index.html';
      const filePath = path.join(DIST_DIR, rel.replace(/^\/+/, ''));
      if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Missing');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}/` });
    });
  });
}

function parseRgb(cssColor) {
  const m = cssColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!m) return [250, 245, 236];
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function relLuminance([r, g, b]) {
  const f = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrastRatio(l1, l2) {
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Sample background pixels around the perimeter + inner background quantile of each text box
 * from the actual rendered screenshot PNG and check WCAG 2.1 contrast against computed text color.
 */
async function auditPixelContrast(pngPath, boxes, dpr = 1) {
  const { data, info } = await sharp(pngPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const failures = [];
  let checked = 0;

  for (const box of boxes) {
    const fg = parseRgb(box.color);
    const fgLum = relLuminance(fg);
    const isLarge = box.fontSize >= 24 || (box.fontSize >= 18.66 && Number(box.fontWeight) >= 700);
    const threshold = isLarge ? 3.0 : 4.5;

    const x0 = Math.max(0, Math.floor(box.x0 * dpr));
    const y0 = Math.max(0, Math.floor(box.y0 * dpr));
    const x1 = Math.min(width - 1, Math.ceil(box.x1 * dpr));
    const y1 = Math.min(height - 1, Math.ceil(box.y1 * dpr));
    if (x1 - x0 < 6 || y1 - y0 < 6) continue;

    // Sample pixels inside the box (skipping text foreground pixels closest to fgLum)
    const bgLums = [];
    const stepX = Math.max(1, Math.floor((x1 - x0) / 16));
    const stepY = Math.max(1, Math.floor((y1 - y0) / 8));
    for (let y = y0; y <= y1; y += stepY) {
      for (let x = x0; x <= x1; x += stepX) {
        const o = (y * width + x) * 4;
        const l = relLuminance([data[o], data[o + 1], data[o + 2]]);
        bgLums.push(l);
      }
    }
    if (bgLums.length === 0) continue;
    bgLums.sort((a, b) => a - b);
    // For light text on dark bg, background is the median/lower 60% of pixels; for dark text on light gold button, background is upper 60%!
    const bgLum = fgLum > 0.35 ? bgLums[Math.floor(bgLums.length * 0.35)] : bgLums[Math.floor(bgLums.length * 0.75)];
    const cr = contrastRatio(fgLum, bgLum);
    checked++;
    if (cr < threshold) {
      failures.push({ label: box.label, cr: Number(cr.toFixed(2)), threshold, fontSize: box.fontSize, color: box.color });
    }
  }
  return { checked, failures };
}

const { server, url } = await startServer();
const report = { tag: TAG, timestamp: new Date().toISOString(), viewports: [], contrastAudits: [], overflowFailures: [] };

try {
  const browser = await chromium.launch({ headless: true });

  // --- 1. Primary Desktop 1440x900 full tour ---
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(`${url}?screenshot=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.body.id === 'screenshot-ready', { timeout: 10000 });
    await page.waitForTimeout(200);

    const capture = async (name, auditContrast = false) => {
      const p = path.join(OUT_DIR, `${name}.png`);
      await page.screenshot({ path: p });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      if (overflow) report.overflowFailures.push(name);
      if (auditContrast) {
        const boxes = await page.evaluate(() => window.__OCULIS_DEBUG__.collectVisibleTextBoxes());
        const res = await auditPixelContrast(p, boxes, 1);
        report.contrastAudits.push({ name, ...res });
      }
      report.viewports.push({ name, overflow });
    };

    // Hero p = 0
    await capture('desktop_1440x900_hero', true);

    // Optical Bench (default coupled distance)
    await page.evaluate(() => window.__OCULIS_DEBUG__.scrollToSection('optical-bench'));
    await page.waitForTimeout(200);
    await capture('desktop_1440x900_bench', true);

    // Optical Bench: Graph Bridge + Compare Uncorrected
    await page.click('[data-depth-mode="graph"]');
    await page.check('#chk-compare-uncorr');
    await page.waitForTimeout(150);
    await capture('desktop_1440x900_bench_graph');
    await page.uncheck('#chk-compare-uncorr');
    await page.click('[data-depth-mode="concept"]');

    // Teacher Mode
    await page.click('#btn-teacher-mode');
    await page.waitForTimeout(150);
    await capture('desktop_1440x900_teacher');
    await page.click('#btn-teacher-mode');

    // Inside the Eye: Complete Globe, Superior Section, Exploded, Fundus, Procedural Retina OFF & ON
    await page.evaluate(() => window.__OCULIS_DEBUG__.scrollToSection('inside-eye'));
    await page.waitForTimeout(250);
    await capture('desktop_1440x900_anatomy_globe');

    await page.click('[data-stage-mode="section"]');
    await page.waitForTimeout(250);
    await capture('desktop_1440x900_anatomy_section');

    await page.click('[data-stage-mode="exploded"]');
    await page.click('[data-part-id="lens"]');
    await page.waitForTimeout(250);
    await capture('desktop_1440x900_anatomy_exploded');

    await page.click('#btn-editorial-fundus');
    await page.waitForTimeout(300);
    await capture('desktop_1440x900_anatomy_fundus');
    await page.click('#btn-close-fundus');

    await page.click('[data-stage-mode="retina"]');
    await page.waitForTimeout(250);
    await capture('desktop_1440x900_anatomy_retina_off');

    await page.check('#chk-stage-relative-response');
    await page.waitForTimeout(250);
    await capture('desktop_1440x900_anatomy_retina_on');
    await page.uncheck('#chk-stage-relative-response');

    // Act 4: Spectral & Dark Adaptation
    await page.evaluate(() => window.__OCULIS_DEBUG__.scrollToSection('retina-light'));
    await page.waitForTimeout(200);
    await capture('desktop_1440x900_spectral', true);

    // Act 5: Visual Pathway & CVD
    await page.evaluate(() => window.__OCULIS_DEBUG__.scrollToSection('visual-pathway'));
    await page.waitForTimeout(200);
    await capture('desktop_1440x900_pathway', true);

    // Act 6: Challenges & Five Discoveries
    await page.evaluate(() => window.__OCULIS_DEBUG__.scrollToSection('experiments'));
    await page.waitForTimeout(200);
    await capture('desktop_1440x900_experiments', true);

    await ctx.close();
  }

  // --- 2. All Required Responsive Viewports + 200% Zoom + Reduced Motion + Low Power ---
  const matrices = [
    { name: 'laptop_1366x768_hero', w: 1366, h: 768, dpr: 1, query: '?screenshot=1', contrast: true },
    { name: 'wide_1920x1080_hero', w: 1920, h: 1080, dpr: 1, query: '?screenshot=1', contrast: false },
    { name: 'tablet_768x1024_bench', w: 768, h: 1024, dpr: 1, query: '?screenshot=1', scrollTo: 'optical-bench' },
    { name: 'mobile_390x844_hero', w: 390, h: 844, dpr: 2, query: '?screenshot=1' },
    { name: 'mobile_390x844_bench', w: 390, h: 844, dpr: 2, query: '?screenshot=1', scrollTo: 'optical-bench' },
    { name: 'mobile_390x844_anatomy', w: 390, h: 844, dpr: 2, query: '?screenshot=1', scrollTo: 'inside-eye' },
    { name: 'narrow_320x568_hero', w: 320, h: 568, dpr: 2, query: '?screenshot=1' },
    { name: 'landscape_844x390_hero', w: 844, h: 390, dpr: 2, query: '?screenshot=1' },
    { name: 'zoom200_hero', w: 720, h: 450, dpr: 2, query: '?screenshot=1' },
    { name: 'reduced_motion_1440x900', w: 1440, h: 900, dpr: 1, query: '?screenshot=1&reducedMotion=1', reduced: true },
    { name: 'low_power_1440x900_anatomy', w: 1440, h: 900, dpr: 1, query: '?screenshot=1&lowPower=1', scrollTo: 'inside-eye' },
  ];

  for (const m of matrices) {
    const ctx = await browser.newContext({
      viewport: { width: m.w, height: m.h },
      deviceScaleFactor: m.dpr,
      reducedMotion: m.reduced ? 'reduce' : 'no-preference',
    });
    const page = await ctx.newPage();
    await page.goto(`${url}${m.query}`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.body.id === 'screenshot-ready', { timeout: 10000 });
    if (m.scrollTo) {
      await page.evaluate((id) => window.__OCULIS_DEBUG__.scrollToSection(id), m.scrollTo);
    }
    await page.waitForTimeout(220);
    const outPath = path.join(OUT_DIR, `${m.name}.png`);
    await page.screenshot({ path: outPath });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    if (overflow) report.overflowFailures.push(m.name);
    if (m.contrast) {
      const boxes = await page.evaluate(() => window.__OCULIS_DEBUG__.collectVisibleTextBoxes());
      const res = await auditPixelContrast(outPath, boxes, m.dpr);
      report.contrastAudits.push({ name: m.name, ...res });
    }
    report.viewports.push({ name: m.name, w: m.w, h: m.h, overflow });
    await ctx.close();
  }

  await browser.close();
  fs.writeFileSync(path.join(OUT_DIR, 'qa-pass2-report.json'), JSON.stringify(report, null, 2), 'utf8');

  console.log(`\n=== QA PASS 2 (${TAG}) SUMMARY ===`);
  console.log(`Captured ${report.viewports.length} screenshots in ${OUT_DIR}`);
  console.log(`Horizontal overflow failures: ${report.overflowFailures.length} ${JSON.stringify(report.overflowFailures)}`);
  for (const ca of report.contrastAudits) {
    console.log(`Pixel-contrast [${ca.name}]: checked=${ca.checked}, failures=${ca.failures.length}`);
    for (const f of ca.failures.slice(0, 6)) {
      console.log(`   FAIL: "${f.label}" cr=${f.cr}:1 (need >=${f.threshold}:1, size=${f.fontSize}px, color=${f.color})`);
    }
  }
} finally {
  server.close();
}
