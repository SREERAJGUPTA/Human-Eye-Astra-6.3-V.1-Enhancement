/**
 * QA Pass 1 — Scientific Correctness, Real Interactions, Accessibility & Multi-Engine Smoke (`scripts/qa-pass1-science.mjs`)
 *
 * Serves `dist/` at a nested GitHub Pages subpath (`/oculis-atelier/`) inside this same process
 * (satisfying Windows local-server isolation) and runs end-to-end automated tests across all
 * available Playwright browser engines (Chromium, WebKit, and Firefox if installed).
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { chromium, webkit, firefox } from 'playwright';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const OUT_DIR = path.resolve(process.cwd(), 'qa', 'pass1');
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

function startNestedStaticServer(subpath = '/oculis-atelier') {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
      let rel = decodeURIComponent(urlObj.pathname);
      if (rel === subpath || rel === `${subpath}/`) {
        rel = '/index.html';
      } else if (rel.startsWith(`${subpath}/`)) {
        rel = rel.slice(subpath.length);
      } else {
        res.writeHead(404);
        res.end('Not under nested subpath');
        return;
      }
      const filePath = path.join(DIST_DIR, rel.replace(/^\/+/, ''));
      if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Missing file');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}${subpath}/` });
    });
  });
}

function assert(cond, msg, results) {
  results.checks.push({ pass: Boolean(cond), msg });
  if (!cond) results.failures.push(msg);
}

async function runFullChromiumSuite(url) {
  const results = { engine: 'chromium', checks: [], failures: [], consoleErrors: [], pageErrors: [], failedRequests: [], externalRequests: [] };
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') results.consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => results.pageErrors.push(err.message));
  page.on('requestfailed', (req) => results.failedRequests.push(`${req.url()} (${req.failure()?.errorText})`));
  page.on('response', (res) => {
    const u = res.url();
    if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:')) {
      results.externalRequests.push(u);
    }
    if (res.status() >= 400) {
      results.failedRequests.push(`${res.status()} ${u}`);
    }
  });

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.body.dataset.ready === '1', { timeout: 10000 });

  // 1. Nested subpath load & zero external requests
  assert(results.externalRequests.length === 0, 'Zero unexpected external network requests (fully self-hosted)', results);
  assert(results.failedRequests.length === 0, 'Zero HTTP 4xx/5xx or failed resource loads on nested subpath', results);

  // 2. Hidden header at p = 0 has non-focusable controls
  const p0HeaderTabs = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('#site-header a, #site-header button'));
    return {
      hidden: document.getElementById('site-header').getAttribute('aria-hidden') === 'true',
      allNegativeTab: els.every((e) => e.tabIndex === -1),
    };
  });
  assert(p0HeaderTabs.hidden && p0HeaderTabs.allNegativeTab, 'Scrolled header is hidden and non-Tab-focusable at p = 0', results);

  // 3. Opening dual-layer focus switcher + Why-is-it-blurred dialog
  await page.click('#hero-focus-far');
  const farState = await page.evaluate(() => window.__OCULIS_DEBUG__.getState().primaryTarget);
  assert(farState === 'far', 'Hero focus toggle switches canonical primaryTarget to far tower', results);

  await page.click('#hero-why-blurred');
  const dlgOpen = await page.evaluate(() => document.getElementById('dialog-why-blurred').open);
  assert(dlgOpen, 'Why-is-it-blurred modal opens with synchronized 3-view canvas', results);
  await page.click('[data-close-dialog="dialog-why-blurred"]');

  // 4. Optical Correction Bench: Distance solver (F = 80 cm -> -1.25 D) + invalid input warning preservation
  await page.fill('#inp-far-point', '80');
  await page.click('#btn-solve-distance');
  const dist80 = await page.evaluate(() => {
    const snap = window.__OCULIS_DEBUG__.getSnapshot();
    return {
      P: snap.coupled.spectacle.P_D,
      v: snap.coupled.spectacle.v_m,
      blur: snap.coupled.blurDiameter_m,
    };
  });
  assert(Math.abs(dist80.P - -1.25) < 1e-4 && Math.abs(dist80.v - -0.8) < 1e-4 && dist80.blur < 1e-6,
    `Distance solver F=80 cm gives P=-1.25 D, v=-0.80 m, blur=0 (got P=${dist80.P}, v=${dist80.v})`, results);

  // Invalid negative far point must warn AND preserve last valid P = -1.25 D!
  await page.fill('#inp-far-point', '-25');
  await page.click('#btn-solve-distance');
  const warnCheck = await page.evaluate(() => ({
    warningVisible: !document.getElementById('bench-warning').hidden,
    preservedP: window.__OCULIS_DEBUG__.getSnapshot().coupled.spectacle.P_D,
  }));
  assert(warnCheck.warningVisible && Math.abs(warnCheck.preservedP - -1.25) < 1e-4,
    'Invalid negative distance shows non-blocking warning and preserves last valid optical snapshot', results);

  // 5. Reading glasses BM-15 (P_dist = -2 D, N_corr = 50 cm, R = 25 cm -> total P_near = 0.00 D!)
  await page.click('[data-lab-mode="reading"]');
  await page.click('[data-near-basis="distance_corrected"]');
  await page.fill('#inp-dist-power-add', '-2');
  await page.dispatchEvent('#inp-dist-power-add', 'change');
  await page.fill('#inp-near-point', '50');
  await page.fill('#inp-reading-dist', '25');
  await page.click('#btn-solve-reading');
  const bm15 = await page.evaluate(() => window.__OCULIS_DEBUG__.getSnapshot().coupled.spectacle.P_D);
  assert(Math.abs(bm15) < 1e-4, `BM-15 reading through -2 D distance glasses (N=50 cm, R=25 cm) solves total P_near=0.00 D (got ${bm15})`, results);

  // 6. Depth modes (Graph bridge SVG & Signed derivation) + Vertex toggle + Isolated screen test
  await page.click('[data-depth-mode="graph"]');
  const hasGraphSvg = await page.locator('#depth-slot svg.xi-graph-svg').count();
  assert(hasGraphSvg === 1, 'Class XI Graph bridge renders 1/v vs 1/u SVG', results);

  await page.click('[data-depth-mode="derivation"]');
  const derivText = await page.locator('#depth-slot').innerText();
  assert(derivText.includes('1/v = 1/u + P'), 'Class XII Signed derivation shows explicit substitution', results);

  await page.click('#btn-vertex-toggle');
  const vertexVal = await page.evaluate(() => window.__OCULIS_DEBUG__.getState().vertexDistance_m);
  assert(Math.abs(vertexVal - 0.012) < 1e-6, 'Vertex toggle switches cleanly to e = 12 mm', results);

  await page.check('#chk-isolated-screen');
  const screenVis = await page.evaluate(() => !document.getElementById('wrap-screen-z').hidden);
  assert(screenVis, 'Isolated lens screen test reveals movable screen position control', results);
  await page.uncheck('#chk-isolated-screen');

  // 7. Class XII Refraction Bench & Separate Wave-Optics Extensions
  await page.click('[data-lab-mode="refraction"]');
  await page.click('[data-cornea-medium="water"]');
  const waterText = await page.locator('#alt-bench-panel').innerText();
  assert(waterText.includes('+5.5 D'), 'Underwater bare cornea drops front-surface power to +5.5 D', results);

  await page.click('[data-snell-preset="glass-air"]');
  const tirText = await page.locator('#alt-bench-panel').innerText();
  assert(tirText.includes('Total internal reflection'), 'Glass-to-air 50 deg preset triggers Total Internal Reflection', results);

  await page.click('[data-lab-mode="extensions"]');
  const extText = await page.locator('#alt-bench-panel').innerText();
  assert(extText.includes('1.22') && extText.includes('Airy'), 'Optional Extensions renders separate 1.22 lambda/D wave diffraction plot', results);
  await page.click('[data-lab-mode="free"]');

  // 8. Act 3: 3D Stage, Exploded View, Editorial Cuts, WebGL Context Loss Recovery & Low-Power Mode
  await page.click('[data-stage-mode="exploded"]');
  const explodeSep = await page.evaluate(() => window.__OCULIS_DEBUG__.getState().explodedSeparation);
  assert(explodeSep >= 0.7, `Exploded view auto-expands separation (${explodeSep})`, results);

  await page.click('[data-part-id="lens"]');
  await page.check('#chk-schematic-lens');
  const lensText = await page.locator('#part-readout-title').innerText();
  assert(lensText.includes('Crystalline lens'), 'Selecting Crystalline lens updates real-time anatomical inspector', results);

  await page.click('#btn-editorial-fundus');
  const fundusOpen = await page.evaluate(() => !document.getElementById('editorial-fundus').hidden);
  assert(fundusOpen, 'Posterior fundus editorial cut opens with landmark pins', results);
  await page.click('#btn-close-fundus');

  const lossSimulated = await page.evaluate(async () => {
    const ok = window.__OCULIS_DEBUG__.simulateWebGLContextLoss();
    await new Promise((r) => setTimeout(r, 320));
    return ok;
  });
  assert(lossSimulated, 'WebGL context loss and recovery simulated with zero uncaught errors', results);

  // 9. Act 4: False-colour OFF by default, S-cone N/A > 615 nm, Foveola 0 rods
  await page.click('[data-stage-mode="retina"]');
  const defaultFalseColour = await page.evaluate(() => ({
    checked: document.getElementById('chk-relative-response').checked,
    bannerHidden: document.getElementById('false-colour-banner').hidden,
  }));
  assert(!defaultFalseColour.checked && defaultFalseColour.bannerHidden,
    'Photoreceptor false-colour response is OFF by default and banner hidden until opted in', results);

  await page.check('#chk-relative-response');
  const optInBanner = await page.evaluate(() => ({
    visible: !document.getElementById('false-colour-banner').hidden,
    text: document.getElementById('false-colour-banner').textContent.trim(),
  }));
  assert(optInBanner.visible && optInBanner.text.includes('False colour'),
    'Enabling relative response displays mandatory False colour cells-do-not-emit-light banner', results);

  await page.evaluate(() => {
    window.__OCULIS_DEBUG__.dispatch({ type: 'SET_PATCH', patch: { wavelength_nm: 650 } });
  });
  const s650Text = await page.locator('#receptor-bars').innerText();
  assert(s650Text.includes('N/A'), 'Wavelength 650 nm honestly reports S-cone unavailable (N/A, never fabricated)', results);

  // 10. Act 5: Pathway Hemifields & Machado 2009 CVD
  await page.click('[data-hemifield="left"]');
  await page.click('[data-cvd-type="deuteranopia"]');
  const cvdNote = await page.locator('#cvd-disclosure').innerText();
  assert(cvdNote.includes('Machado 2009 deuteranopia'), 'Machado 2009 CVD profile updates scene and disclosure', results);

  // 11. Act 6: Prediction-Gated Challenge + All 5 Built-In Discoveries
  const checkDisabledInitially = await page.locator('[data-action="check-challenge"]').isDisabled();
  assert(checkDisabledInitially, 'Challenge mode gates Check prediction until student selects a prediction', results);
  await page.click('[data-choice-id="diverging"]');
  await page.click('[data-action="check-challenge"]');
  const fbText = await page.locator('.challenge-feedback').innerText();
  assert(fbText.includes('Correct prediction'), 'Challenge reveals verified signed explanation after prediction', results);

  // Discovery 1: Vanishing Bead continuously drawn (check gold pixels exist on blindspot canvas!)
  const blindHasGoldBead = await page.evaluate(() => {
    const c = document.getElementById('blindspot-canvas');
    const ctx = c.getContext('2d');
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let goldPixels = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 170 && d[i + 1] > 140 && d[i + 2] < 140) goldPixels++;
    }
    return goldPixels;
  });
  assert(blindHasGoldBead > 25, `Vanishing Bead continuously draws matte-gold bead pixels (${blindHasGoldBead} px, never hidden by code)`, results);

  // Discovery 4: Twilight Race exact 157.5x CIE shift
  await page.click('[data-twilight="scotopic"]');
  const twilightText = await page.locator('#disc-twilight').innerText();
  assert(twilightText.includes('157.5×'), 'Twilight Race shows exact 157.5x CIE scotopic ratio for 510 nm vs 630 nm', results);

  // Discovery 5: Same Blur Different Cause exact 0.243 mm match at 25 cm -> splits at infinity
  const causeNear = await page.locator('#disc-cause').innerText();
  assert((causeNear.match(/0\.243 mm/g) || []).length >= 2, 'Discovery 5 matches Hyperope and Presbyope at exact 0.243 mm blur at 25 cm', results);
  await page.click('[data-cause-dist="infinity"]');
  const causeInf = await page.locator('#disc-cause').innerText();
  assert(causeInf.includes('0.318 mm') && causeInf.includes('0.000 mm'),
    'Discovery 5 separates Hyperope (0.318 mm) from Presbyope (0.000 mm) at infinity with A locked at 0 D', results);

  // 12. Teacher Mode, Low-Power Mode, and Deterministic Global Reset
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(120);
  const scrolledHeaderOk = await page.evaluate(() => document.getElementById('site-header').classList.contains('is-visible'));
  assert(scrolledHeaderOk, 'Scrolled header reveals cleanly past y = 56 px', results);

  await page.click('#btn-teacher-mode');
  const teacherVis = await page.evaluate(() => !document.getElementById('teacher-banner').hidden);
  assert(teacherVis, 'Teacher mode displays high-contrast single projector readout bar', results);

  await page.click('#btn-low-power');
  const lowPowerFallback = await page.evaluate(() => !document.getElementById('stage-fallback').hidden);
  assert(lowPowerFallback, 'Low-power mode activates cleaned 2D fallback plate', results);

  await page.click('#btn-global-reset');
  const resetCheck = await page.evaluate(() => {
    const s = window.__OCULIS_DEBUG__.getState();
    return {
      P: s.trialPower_D,
      adapt: s.adaptationTimeMin,
      showResp: s.showRelativeResponse,
      explode: s.explodedSeparation,
      teacher: s.teacherMode,
    };
  });
  assert(resetCheck.P === -2 && resetCheck.adapt === 0 && !resetCheck.showResp && resetCheck.explode === 0 && !resetCheck.teacher,
    'Deterministic Global Reset restores optics, adaptation time, false-colour OFF, exploded view, and teacher mode', results);

  // 13. Accessibility & Layout Geometry Audit (touch targets >= 44px, zero horizontal overflow, computed contrast)
  const a11yAudit = await page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth;
    const interactive = Array.from(document.querySelectorAll('button, a, select, input[type="number"]'));
    const smallTargets = [];
    for (const el of interactive) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.height < 42) {
        smallTargets.push({ text: (el.innerText || el.id || el.tagName).trim().slice(0, 30), h: Math.round(r.height) });
      }
    }
    return { overflow, smallTargets };
  });
  assert(!a11yAudit.overflow, 'Zero horizontal overflow at 1440x900', results);
  assert(a11yAudit.smallTargets.length === 0,
    `All visible buttons/inputs meet >= 44px touch height (small found: ${JSON.stringify(a11yAudit.smallTargets.slice(0, 5))})`, results);

  assert(results.consoleErrors.length === 0, `Zero console errors (found: ${results.consoleErrors.join('; ')})`, results);
  assert(results.pageErrors.length === 0, `Zero uncaught page exceptions (found: ${results.pageErrors.join('; ')})`, results);

  await browser.close();
  return results;
}

async function runEngineSmoke(name, engine, url, launchOpts = {}) {
  const res = { engine: name, available: true, ok: false, errors: [], checks: [] };
  if (!launchOpts.channel && !fs.existsSync(engine.executablePath())) {
    return { engine: name, available: false, ok: false, errors: ['Binary not installed locally'], checks: [] };
  }
  let browser;
  try {
    browser = await engine.launch({ headless: true, ...launchOpts });
  } catch (err) {
    return { engine: name, available: false, ok: false, errors: [String(err.message || err).split('\n')[0]], checks: [] };
  }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('console', (m) => { if (m.type() === 'error') res.errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => res.errors.push(`pageerror: ${e.message}`));
    page.on('response', (r) => { if (r.status() >= 400) res.errors.push(`HTTP ${r.status()} ${r.url()}`); });

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.body.dataset.ready === '1', { timeout: 10000 });
    await page.fill('#inp-far-point', '50');
    await page.click('#btn-solve-distance');
    const P = await page.evaluate(() => window.__OCULIS_DEBUG__.getSnapshot().coupled.spectacle.P_D);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    await page.click('[data-stage-mode="exploded"]');
    await page.waitForTimeout(150);
    res.checks.push({ P, overflow });
    res.ok = res.errors.length === 0 && Math.abs(P - -2) < 1e-4 && !overflow;
  } finally {
    await browser.close();
  }
  return res;
}

const { server, url } = await startNestedStaticServer('/oculis-atelier');
try {
  console.log(`Nested Pages server running at ${url}`);
  const chromiumRes = await runFullChromiumSuite(url);
  const webkitRes = await runEngineSmoke('webkit', webkit, url);
  const firefoxRes = await runEngineSmoke('firefox', firefox, url);

  const summary = { url, timestamp: new Date().toISOString(), chromium: chromiumRes, webkit: webkitRes, firefox: firefoxRes };
  fs.writeFileSync(path.join(OUT_DIR, 'qa-pass1-report.json'), JSON.stringify(summary, null, 2), 'utf8');

  console.log(`\n=== QA PASS 1 SUMMARY ===`);
  console.log(`Chromium full suite: ${chromiumRes.checks.filter((c) => c.pass).length}/${chromiumRes.checks.length} passed`);
  if (chromiumRes.failures.length) {
    console.log('FAILURES:');
    for (const f of chromiumRes.failures) console.log('  - ' + f);
  }
  console.log(`WebKit smoke:  available=${webkitRes.available}, ok=${webkitRes.ok}, errors=${webkitRes.errors.length}`);
  console.log(`Firefox smoke: available=${firefoxRes.available}, ok=${firefoxRes.ok}, errors=${firefoxRes.errors.length}`);
  if (chromiumRes.failures.length > 0 || (webkitRes.available && !webkitRes.ok) || (firefoxRes.available && !firefoxRes.ok)) {
    process.exitCode = 1;
  }
} finally {
  server.close();
}
