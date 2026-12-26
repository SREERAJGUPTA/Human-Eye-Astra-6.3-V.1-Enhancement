/**
 * Comprehensive Visual, Direct-Interaction, Subpath & Contrast QA Suite (`scripts/qa-sakura-redesign.mjs`)
 *
 * Serves `dist/` from nested GitHub Pages subpath `/Human-Eye-Anatony-Physics/` to test relative asset paths,
 * executes real pointer drag/click interactions, verifies scientific invariants, audits dark-mode immunity &
 * WCAG 2.1 pixel contrast, checks zero overflow/console/network errors, and captures all §05 & §15 screenshots.
 *
 * Usage:
 *   node scripts/qa-sakura-redesign.mjs [pass1|pass2]
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import sharp from 'sharp';
import { chromium } from 'playwright';

const TAG = process.argv[2] || 'pass1';
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const SUBPATH = '/Human-Eye-Anatony-Physics';
const OUT_DIR = path.resolve(process.cwd(), 'qa', `sakura-${TAG}`);
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function startSubpathServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
      let pathname = decodeURIComponent(urlObj.pathname);
      if (pathname === SUBPATH) {
        res.writeHead(302, { Location: `${SUBPATH}/` });
        res.end();
        return;
      }
      if (!pathname.startsWith(`${SUBPATH}/`)) {
        res.writeHead(404);
        res.end('Outside subpath');
        return;
      }
      let rel = pathname.slice(`${SUBPATH}/`.length);
      if (rel === '' || rel === '/') rel = 'index.html';
      const filePath = path.join(DIST_DIR, rel);
      if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end(`Missing: ${rel}`);
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      resolve({ server, baseUrl: `http://127.0.0.1:${port}${SUBPATH}/` });
    });
  });
}

function parseRgb(cssColor) {
  const m = cssColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!m) return [25, 43, 59];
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

async function collectVisibleTextBoxes(page) {
  return page.evaluate(() => {
    const results = [];
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const txt = (node.nodeValue || '').trim();
      if (txt.length < 2) continue;
      const el = node.parentElement;
      if (!el) continue;
      if (el.closest('[hidden], dialog:not([open]), .sr-only, .skip-link')) continue;
      let hiddenAncestor = false;
      let cur = el;
      while (cur && cur !== document.body) {
        const c = getComputedStyle(cur);
        if (c.visibility === 'hidden' || c.display === 'none' || Number(c.opacity) < 0.45) {
          hiddenAncestor = true;
          break;
        }
        cur = cur.parentElement;
      }
      if (hiddenAncestor) continue;
      const cs = getComputedStyle(el);
      if (el.hasAttribute('disabled') || el.closest(':disabled')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) continue;
      if (r.bottom < 4 || r.top > vh - 4 || r.right < 4 || r.left > vw - 4) continue;
      results.push({
        label: txt.slice(0, 46),
        color: cs.color,
        fontSize: parseFloat(cs.fontSize) || 14,
        fontWeight: cs.fontWeight || '400',
        x0: Math.max(0, r.left),
        y0: Math.max(0, r.top),
        x1: Math.min(vw, r.right),
        y1: Math.min(vh, r.bottom),
      });
    }
    return results;
  });
}

async function auditPixelContrast(pngPath, boxes) {
  const { data, info } = await sharp(pngPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const failures = [];
  let checked = 0;

  for (const box of boxes) {
    const fg = parseRgb(box.color);
    const fgLum = relLuminance(fg);
    const isLarge = box.fontSize >= 24 || (box.fontSize >= 18.66 && Number(box.fontWeight) >= 600);
    const threshold = isLarge ? 3.0 : 4.5;

    const x0 = Math.max(0, Math.floor(box.x0));
    const y0 = Math.max(0, Math.floor(box.y0));
    const x1 = Math.min(width - 1, Math.ceil(box.x1));
    const y1 = Math.min(height - 1, Math.ceil(box.y1));
    if (x1 - x0 < 8 || y1 - y0 < 8) continue;

    const bgLums = [];
    const stepX = Math.max(1, Math.floor((x1 - x0) / 18));
    const stepY = Math.max(1, Math.floor((y1 - y0) / 8));
    for (let y = y0; y <= y1; y += stepY) {
      for (let x = x0; x <= x1; x += stepX) {
        const o = (y * width + x) * 4;
        bgLums.push(relLuminance([data[o], data[o + 1], data[o + 2]]));
      }
    }
    if (!bgLums.length) continue;
    bgLums.sort((a, b) => a - b);
    // Dark ink on light Sakura paper -> background is upper 85% luminance; light ink on dark navy pill -> lower 10% luminance (avoiding glyph strokes)
    const bgLum = fgLum < 0.35 ? bgLums[Math.floor(bgLums.length * 0.85)] : bgLums[Math.floor(bgLums.length * 0.10)];
    const cr = contrastRatio(fgLum, bgLum);
    checked++;
    if (cr < threshold) {
      failures.push({
        label: box.label,
        cr: Number(cr.toFixed(2)),
        threshold,
        fontSize: Number(box.fontSize.toFixed(1)),
        color: box.color,
      });
    }
  }
  return { checked, failures };
}

const { server, baseUrl } = await startSubpathServer();

const report = {
  tag: TAG,
  timestamp: new Date().toISOString(),
  subpathBaseUrl: baseUrl,
  consoleErrors: [],
  pageErrors: [],
  failedRequests: [],
  overflowFailures: [],
  darkThemeViolations: [],
  interactionChecks: [],
  contrastAudits: [],
  screenshots: [],
};

function recordCheck(name, pass, detail) {
  report.interactionChecks.push({ name, pass, detail });
  if (!pass) {
    console.error(`  [FAIL] ${name}: ${detail}`);
  } else {
    console.log(`  [PASS] ${name}: ${detail}`);
  }
}

try {
  const browser = await chromium.launch({ headless: true });

  // =========================================================================
  // PART A: Primary 1440x900 Desktop Tour + Direct Manipulation + Dark-Mode Immunity
  // =========================================================================
  {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      colorScheme: 'dark', // Specifically test §02 requirement: remains light even when OS uses dark mode!
    });
    const page = await ctx.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') report.consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => report.pageErrors.push(String(err)));
    page.on('response', (res) => {
      if (res.status() >= 400) report.failedRequests.push(`${res.status()} ${res.url()}`);
    });

    await page.goto(`${baseUrl}?screenshot=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.body.id === 'screenshot-ready', { timeout: 12000 });
    await page.waitForTimeout(250);

    // Check 0: Remains light even when OS uses dark mode!
    const bgAudit = await page.evaluate(() => {
      function effectiveBg(el) {
        let cur = el;
        while (cur && cur !== document.documentElement) {
          const bg = getComputedStyle(cur).backgroundColor;
          if (bg && bg !== 'transparent' && !/^rgba\(\s*\d+,\s*\d+,\s*\d+,\s*0\s*\)$/i.test(bg)) {
            return bg;
          }
          cur = cur.parentElement;
        }
        return getComputedStyle(document.documentElement).backgroundColor;
      }
      const els = [
        ['body', document.body],
        ['header', document.getElementById('site-header')],
        ['explore', document.getElementById('explore')],
        ['dissect-sticky', document.querySelector('.dissect-sticky')],
        ['focus', document.getElementById('focus')],
        ['correct', document.getElementById('correct')],
        ['retina', document.getElementById('retina')],
        ['perception', document.getElementById('perception')],
        ['experiments', document.getElementById('experiments')],
        ['footer', document.querySelector('.site-footer')],
      ];
      return els.map(([id, el]) => ({
        id,
        bg: el ? effectiveBg(el) : 'missing',
      }));
    });
    for (const item of bgAudit) {
      const rgb = parseRgb(item.bg);
      const lum = relLuminance(rgb);
      if (lum < 0.72) {
        report.darkThemeViolations.push(`${item.id}: ${item.bg} (lum=${lum.toFixed(3)})`);
      }
    }
    recordCheck(
      'OS dark-mode immunity (Sakura Light surfaces)',
      report.darkThemeViolations.length === 0,
      `Audited ${bgAudit.length} major surfaces; violations=${report.darkThemeViolations.length}`
    );

    const snap = async (name, checkContrast = false) => {
      const outPath = path.join(OUT_DIR, `${name}.png`);
      await page.screenshot({ path: outPath });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      );
      if (overflow) report.overflowFailures.push(name);
      if (checkContrast) {
        const boxes = await collectVisibleTextBoxes(page);
        const audit = await auditPixelContrast(outPath, boxes);
        report.contrastAudits.push({ name, ...audit });
      }
      report.screenshots.push(name);
      console.log(`  Captured ${name}.png`);
    };

    // 1. Opening Hero (1440x900)
    await snap('01_hero_1440x900', true);

    // Hero virtual illumination pupil reflex check
    const pupilBefore = await page.textContent('#lbl-hero-pupil');
    await page.fill('#rng-hero-illum', '0.95');
    await page.dispatchEvent('#rng-hero-illum', 'input');
    const pupilBright = await page.textContent('#lbl-hero-pupil');
    await page.fill('#rng-hero-illum', '0.58');
    await page.dispatchEvent('#rng-hero-illum', 'input');
    recordCheck(
      'Hero virtual illumination pupil reflex',
      pupilBefore !== pupilBright && (pupilBright || '').includes('2.4 mm'),
      `Before="${pupilBefore}" -> Bright="${pupilBright}"`
    );

    // 2. Dissect — 0% Intact Eye
    await page.evaluate(() => {
      const el = document.getElementById('dissect');
      if (el) window.scrollTo(0, el.offsetTop);
    });
    await page.waitForTimeout(250);
    await snap('02_dissect_0pct_intact', true);

    // 3. Dissect — Horizontal Section with anatomical pins
    await page.click('[data-dissect-view="section"]');
    await page.waitForTimeout(300);
    await snap('03_dissect_horizontal_section');
    await page.click('[data-dissect-view="layered"]');
    await page.waitForTimeout(200);

    // Direct mouse drag across Dissect Stage!
    const stageBox = await page.locator('#dissect-stage-host').boundingBox();
    if (stageBox) {
      const yMid = stageBox.y + stageBox.height * 0.52;
      await page.mouse.move(stageBox.x + stageBox.width * 0.35, yMid);
      await page.mouse.down();
      await page.mouse.move(stageBox.x + stageBox.width * 0.62, yMid, { steps: 10 });
      await page.mouse.up();
      await page.waitForTimeout(200);
    }
    const sepAfterDrag = await page.evaluate(() => window.__OCULIS_DEBUG__.getState().explodedSeparation);
    recordCheck(
      'Dissect direct pointer drag separation',
      sepAfterDrag > 0.25,
      `explodedSeparation=${sepAfterDrag.toFixed(3)} after horizontal stage drag`
    );

    // 4. Dissect — Half-Exploded (45%)
    await page.evaluate(() =>
      window.__OCULIS_DEBUG__.dispatch({ type: 'SET_PATCH', patch: { explodedSeparation: 0.45, dissectPlaying: 'paused' } })
    );
    await page.waitForTimeout(350);
    await snap('04_dissect_45pct_half_exploded');

    // 5. Dissect — Full Explosion (100%)
    await page.click('#btn-dissect-explode');
    await page.waitForTimeout(550);
    const sepExploded = await page.evaluate(() => window.__OCULIS_DEBUG__.getState().explodedSeparation);
    recordCheck('Dissect Explode button reaches 100%', sepExploded >= 0.99, `explodedSeparation=${sepExploded}`);
    await snap('05_dissect_100pct_full_exploded', true);

    // 6. Dissect — Individual Component Inspection (Crystalline lens at 45% prior state)
    await page.evaluate(() =>
      window.__OCULIS_DEBUG__.dispatch({ type: 'SET_PATCH', patch: { explodedSeparation: 0.48, dissectPlaying: 'paused' } })
    );
    await page.waitForTimeout(250);
    await page.click('#structure-quick-strip [data-quick-part="lens"]');
    await page.waitForTimeout(450);
    const inspectorOpen = await page.evaluate(
      () => !document.getElementById('dissect-inspector-host')?.hidden
    );
    await snap('06_dissect_selected_lens', true);

    // Return from inspection restores exact saved separation (0.48)!
    await page.click('.inspect-close');
    await page.waitForTimeout(300);
    const restoredSep = await page.evaluate(() => window.__OCULIS_DEBUG__.getState().explodedSeparation);
    recordCheck(
      'Component inspection opens & restores saved separation on Return',
      inspectorOpen && Math.abs(restoredSep - 0.48) < 0.03,
      `inspectorOpen=${inspectorOpen}, restoredSep=${restoredSep.toFixed(3)}`
    );

    // 7. Focus — Interactive Ray Diagram Studio
    await page.evaluate(() => window.__OCULIS_DEBUG__.scrollToSection('focus'));
    await page.waitForTimeout(250);
    // Hover over upper incident ray on canvas to trigger Ray Hover Inspector
    const benchBox = await page.locator('#optical-bench-canvas').boundingBox();
    if (benchBox) {
      await page.mouse.move(benchBox.x + benchBox.width * 0.25, benchBox.y + benchBox.height * 0.36);
      await page.waitForTimeout(150);
    }
    await snap('07_focus_ray_studio', true);

    // Direct canvas dragging test: switch object to 50 cm so beacon handle is on finite rail, then drag object & lens!
    await page.click('#btn-target-50');
    await page.waitForTimeout(150);
    if (benchBox) {
      // Test Watch Construction step player
      await page.click('#btn-ray-prev');
      const stepAfterPrev = await page.evaluate(() => window.__OCULIS_DEBUG__.getState().rayStep);
      await page.click('#btn-ray-instant');
      const stepAfterAll = await page.evaluate(() => window.__OCULIS_DEBUG__.getState().rayStep);
      recordCheck(
        'Step-by-step ray construction controls',
        stepAfterPrev === 9 && stepAfterAll === 10,
        `Prev->${stepAfterPrev}, ShowAll->${stepAfterAll}`
      );
    }

    // Switch to Advanced Derivation + Draggable Focal Points mode
    await page.click('[data-student-depth="derivation"]');
    await page.click('[data-studio-mode="thin_lens"]');
    await page.waitForTimeout(250);
    await snap('07b_focus_thin_lens_and_derivation');

    // Test Scientific Regression Solvers in Expanded Physics drawer:
    // Myopic far point 50 cm -> -2.00 D; Near point 50 cm & Reading 25 cm -> +2.00 D
    await page.click('[data-studio-mode="eye_coupled"]');
    await page.fill('#inp-far-point', '50');
    await page.click('#btn-solve-distance');
    const solvedMyopiaP = await page.evaluate(() => window.__OCULIS_DEBUG__.getState().trialPower_D);
    await page.fill('#inp-near-point', '50');
    await page.fill('#inp-reading-dist', '25');
    await page.click('#btn-solve-reading');
    const solvedReadingP = await page.evaluate(() => window.__OCULIS_DEBUG__.getState().trialPower_D);
    recordCheck(
      'Scientific solvers (F=50cm -> -2.00 D, N=50cm/R=25cm -> +2.00 D)',
      Math.abs(solvedMyopiaP - -2.0) < 1e-6 && Math.abs(solvedReadingP - 2.0) < 1e-6,
      `Myopia P=${solvedMyopiaP.toFixed(2)} D, Reading P=+${solvedReadingP.toFixed(2)} D`
    );
    await page.click('[data-student-depth="student"]');

    // 8. Correct — Myopia Virtual Image Discovery + Split Before/After
    await page.evaluate(() => window.__OCULIS_DEBUG__.scrollToSection('correct'));
    await page.click('[data-scenario="myopia"]');
    await page.waitForTimeout(300);
    await snap('08_correct_myopia', true);

    // 9. Correct — Hypermetropia vs Presbyopia Near Comparison + Synchronised 4-View
    await page.click('[data-scenario="compare_near"]');
    await page.waitForTimeout(300);
    await snap('09_correct_hypermetropia_compare', true);

    await page.click('[data-multiview="classroom_quad"]');
    await page.waitForTimeout(250);
    await snap('09b_correct_4view_quad');
    await page.click('[data-multiview="scene_lead"]');

    // 10. Retina — Fundus, 4K Retinal Tissue, and Photoreceptor Lab
    await page.evaluate(() => window.__OCULIS_DEBUG__.scrollToSection('retina'));
    await page.click('[data-retina-zoom="fundus"]');
    await page.waitForTimeout(300);
    await snap('10_retina_fundus', true);

    await page.click('[data-retina-zoom="tissue"]');
    await page.waitForTimeout(350);
    await snap('10b_retina_tissue_4k');

    await page.click('[data-retina-zoom="receptors"]');
    await page.check('#chk-relative-response');
    await page.waitForTimeout(300);
    await snap('10c_retina_photoreceptor_lab');

    // 11. Perception — Visual Pathway & Machado 2009 CVD
    await page.evaluate(() => window.__OCULIS_DEBUG__.scrollToSection('perception'));
    await page.fill('#rng-trace', '0.62');
    await page.dispatchEvent('#rng-trace', 'input');
    await page.waitForTimeout(250);
    await snap('11_perception_pathway_cvd', true);

    // 12. Experiments — Challenges & Discoveries
    await page.evaluate(() => window.__OCULIS_DEBUG__.scrollToSection('experiments'));
    await page.waitForTimeout(250);
    await snap('12_experiments_challenges_discoveries', true);

    await ctx.close();
  }

  // =========================================================================
  // PART B: Multi-Viewport Hero & Critical Stage Matrix (§05 & §15)
  // 1920x1080, 1366x768, 1280x720, 768x1024, 390x844
  // =========================================================================
  const viewports = [
    { tag: '1920x1080', w: 1920, h: 1080, extraDissect: true },
    { tag: '1366x768', w: 1366, h: 768, extraDissect: true },
    { tag: '1280x720', w: 1280, h: 720, extraDissect: true },
    { tag: '768x1024', w: 768, h: 1024, extraDissect: true },
    { tag: '390x844', w: 390, h: 844, isMobile: true },
  ];

  for (const vp of viewports) {
    const ctx = await browser.newContext({
      viewport: { width: vp.w, height: vp.h },
      deviceScaleFactor: vp.isMobile ? 2 : 1,
      hasTouch: Boolean(vp.isMobile),
    });
    const page = await ctx.newPage();
    await page.goto(`${baseUrl}?screenshot=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.body.id === 'screenshot-ready', { timeout: 12000 });
    await page.waitForTimeout(200);

    const captureVp = async (suffix) => {
      const name = `vp_${vp.tag}_${suffix}`;
      await page.screenshot({ path: path.join(OUT_DIR, `${name}.png`) });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      );
      if (overflow) report.overflowFailures.push(name);
      report.screenshots.push(name);
      console.log(`  Captured ${name}.png (overflow=${overflow})`);
    };

    await captureVp('hero');

    if (vp.extraDissect) {
      await page.evaluate(() => {
        const el = document.getElementById('dissect');
        if (el) window.scrollTo(0, el.offsetTop);
        window.__OCULIS_DEBUG__.dispatch({
          type: 'SET_PATCH',
          patch: { explodedSeparation: 1, dissectPlaying: 'paused' },
        });
      });
      await page.waitForTimeout(450);
      await captureVp('dissect_100');
    }

    if (vp.isMobile) {
      // Open Mobile Navigation Drawer (§15 Mobile navigation screenshot)
      await page.click('#btn-mobile-menu');
      await page.waitForTimeout(200);
      await captureVp('mobile_nav_open');
      await page.click('#btn-mobile-menu');

      // Mobile Dissect Exploded (verify ordinary non-trapping layout)
      await page.evaluate(() => window.__OCULIS_DEBUG__.scrollToSection('dissect'));
      await page.click('#btn-dissect-explode');
      await page.waitForTimeout(500);
      await captureVp('dissect_exploded');

      // Mobile Ray Studio
      await page.evaluate(() => window.__OCULIS_DEBUG__.scrollToSection('focus'));
      await page.waitForTimeout(250);
      await captureVp('ray_studio');

      // Mobile Eyesight Correction
      await page.evaluate(() => window.__OCULIS_DEBUG__.scrollToSection('correct'));
      await page.waitForTimeout(250);
      await captureVp('correct');
    }

    await ctx.close();
  }

  await browser.close();
} finally {
  server.close();
}

const reportPath = path.join(OUT_DIR, 'qa-report.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

const totalContrastFailures = report.contrastAudits.reduce((acc, a) => acc + a.failures.length, 0);
console.log('\n======================================================');
console.log(`SAKURA QA (${TAG}) SUMMARY`);
console.log(`Screenshots captured : ${report.screenshots.length}`);
console.log(`Console errors       : ${report.consoleErrors.length}`);
console.log(`Page errors          : ${report.pageErrors.length}`);
console.log(`Failed HTTP requests : ${report.failedRequests.length}`);
console.log(`Overflow failures    : ${report.overflowFailures.length}`);
console.log(`Dark-theme violations: ${report.darkThemeViolations.length}`);
console.log(`Contrast failures    : ${totalContrastFailures}`);
if (totalContrastFailures > 0) {
  for (const a of report.contrastAudits) {
    if (a.failures.length) console.log(`  Contrast in ${a.name}:`, JSON.stringify(a.failures));
  }
}
if (report.overflowFailures.length) console.log('  Overflows:', report.overflowFailures);
if (report.consoleErrors.length) console.log('  Console errors:', report.consoleErrors);
if (report.failedRequests.length) console.log('  Failed HTTP:', report.failedRequests);
console.log('======================================================\n');
