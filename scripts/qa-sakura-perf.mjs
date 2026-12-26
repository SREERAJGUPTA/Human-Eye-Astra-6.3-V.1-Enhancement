/**
 * Sakura Atelier Hardware Smoothness, 60 FPS Frame Pacing & Idle-Sleep Audit (`scripts/qa-sakura-perf.mjs`)
 *
 * Evaluates real production `dist/` performance (normal motion, NOT `?screenshot=1`):
 * - Captures raw unsmoothed `requestAnimationFrame` intervals via `window.__OCULIS_PERF__` AND
 *   Chrome CDP `DrawFrame` presentation traces (`devtools.timeline`, `disabled-by-default-devtools.timeline.frame`).
 * - Profiles 4 core interactive workloads:
 *   1. `dissect_choreography` (continuous 8-part RGBA disassembly/reassembly + component inspection)
 *   2. `ray_studio_direct_drag` (continuous direct manipulation of object distance/height & lens power)
 *   3. `eyesight_correction_4view` (live power sweep across Synchronised 4-View + Before/After courtyard)
 *   4. `retina_receptor_sweep` (live wavelength 400..700 nm & adaptation sweep on Photoreceptor Lab)
 * - Verifies offscreen hero-petal culling & 10-second settled idle sleep (0 rAF callbacks over 10 s).
 * - Verifies Optional 3D Rig WebGL D3D11 hardware renderer & 15x mode-switch zero resource leak.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const OUT_DIR = path.resolve(process.cwd(), 'qa', 'sakura-perf');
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

function summarizeCdpTrace(events) {
  let drawFrames = 0;
  let droppedFrames = 0;
  const tsUs = [];
  for (const ev of events) {
    if (ev.name === 'DrawFrame') {
      drawFrames++;
      if (typeof ev.ts === 'number') tsUs.push(ev.ts);
    } else if (ev.name === 'DroppedFrame') {
      droppedFrames++;
    }
  }
  tsUs.sort((a, b) => a - b);
  const spanS = tsUs.length >= 2 ? (tsUs[tsUs.length - 1] - tsUs[0]) / 1e6 : 0;
  const presentedFps = spanS > 0.2 ? (tsUs.length - 1) / spanS : 0;
  return {
    drawFrames,
    droppedFrames,
    presentedSpanS: Number(spanS.toFixed(2)),
    presentedFps: Number(presentedFps.toFixed(2)),
  };
}

async function runMeasuredInteraction(page, cdp, name, durationMs) {
  const traceChunks = [];
  const onData = (payload) => {
    if (payload.value) traceChunks.push(...payload.value);
  };
  cdp.on('Tracing.dataCollected', onData);

  await cdp.send('Tracing.start', {
    categories: 'devtools.timeline,disabled-by-default-devtools.timeline.frame',
    transferMode: 'ReportEvents',
  });

  await page.evaluate((lbl) => window.__OCULIS_PERF__.startTrial(lbl), name);

  await page.evaluate(
    async ({ name, durationMs }) => {
      const dbg = window.__OCULIS_DEBUG__;
      const t0 = performance.now();

      if (name === 'dissect_choreography') {
        dbg.scrollToSection('dissect');
        dbg.dispatch({ type: 'SET_PATCH', patch: { dissectViewMode: 'layered', selectedPart: null } });
      } else if (name === 'ray_studio_direct_drag') {
        dbg.scrollToSection('focus');
        dbg.dispatch({
          type: 'SET_PATCH',
          patch: { studioMode: 'eye_coupled', lensInserted: true, targetDistance_m: 0.6 },
        });
      } else if (name === 'eyesight_correction_4view') {
        dbg.scrollToSection('correct');
        dbg.dispatch({
          type: 'SET_PATCH',
          patch: { multiViewLayout: 'classroom_quad', compareBeforeAfter: true, lensInserted: true },
        });
      } else if (name === 'retina_receptor_sweep') {
        dbg.scrollToSection('retina');
        dbg.dispatch({
          type: 'SET_PATCH',
          patch: { retinaZoomStage: 'receptors', showRelativeResponse: true },
        });
      }

      await new Promise((resolve) => {
        function step() {
          const elapsed = performance.now() - t0;
          if (elapsed >= durationMs) {
            resolve();
            return;
          }
          const u = elapsed / durationMs;
          const wave = 0.5 - 0.5 * Math.cos(u * Math.PI * 4); // 2 smooth full reversible cycles!

          if (name === 'dissect_choreography') {
            dbg.dispatch({ type: 'SET_PATCH', patch: { explodedSeparation: wave } });
          } else if (name === 'ray_studio_direct_drag') {
            const dist = 0.22 + wave * 1.1;
            const power = -4.0 + Math.sin(u * Math.PI * 4) * 3.5;
            const h = 0.045 + Math.cos(u * Math.PI * 2) * 0.02;
            dbg.dispatch({
              type: 'SET_PATCH',
              patch: { targetDistance_m: dist, trialPower_D: Number(power.toFixed(2)), objectHeight_m: h },
            });
          } else if (name === 'eyesight_correction_4view') {
            const power = -4.0 + wave * 6.0;
            dbg.dispatch({
              type: 'SET_PATCH',
              patch: { trialPower_D: Number(power.toFixed(2)) },
            });
          } else if (name === 'retina_receptor_sweep') {
            const wl = Math.round(405 + wave * 285);
            const adapt = wave * 36;
            dbg.dispatch({
              type: 'SET_PATCH',
              patch: { wavelength_nm: wl, adaptationTimeMin: adapt },
            });
          }

          requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      });
    },
    { name, durationMs }
  );

  const appTrial = await page.evaluate(() => window.__OCULIS_PERF__.stopTrial());

  const traceComplete = new Promise((resolve) => {
    cdp.once('Tracing.tracingComplete', resolve);
  });
  await cdp.send('Tracing.end');
  await traceComplete;
  cdp.off('Tracing.dataCollected', onData);

  const cdpSummary = summarizeCdpTrace(traceChunks);
  return {
    name,
    elapsed_ms: Number((appTrial?.elapsed_ms ?? 0).toFixed(1)),
    callbackCount: appTrial?.callbackCount ?? 0,
    renderSubmissions: appTrial?.renderSubmissions ?? 0,
    callbackFps: Number((appTrial?.elapsedCallbackFps ?? 0).toFixed(2)),
    median_ms: Number((appTrial?.median_ms ?? 0).toFixed(2)),
    p95_ms: Number((appTrial?.p95_ms ?? 0).toFixed(2)),
    p99_ms: Number((appTrial?.p99_ms ?? 0).toFixed(2)),
    pctOver25ms: Number((appTrial?.pctOver25ms ?? 0).toFixed(2)),
    pctOver50ms: Number((appTrial?.pctOver50ms ?? 0).toFixed(2)),
    maxStall_ms: Number((appTrial?.maxStall_ms ?? 0).toFixed(2)),
    cdp: cdpSummary,
  };
}

const { server, url } = await startServer();

try {
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-unsafe-swiftshader',
    ],
  });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.body.dataset.ready === '1', { timeout: 12000 });
  await page.waitForTimeout(350);

  const browserVersion = browser.version();

  // Run 4 active 4.5-second trials
  const workloads = [
    'dissect_choreography',
    'ray_studio_direct_drag',
    'eyesight_correction_4view',
    'retina_receptor_sweep',
  ];
  const trials = [];
  for (const w of workloads) {
    const res = await runMeasuredInteraction(page, cdp, w, 4500);
    trials.push(res);
    console.log(
      `  [${w}] callbackFps=${res.callbackFps} | median=${res.median_ms}ms | p95=${res.p95_ms}ms | CDP presentedFps=${res.cdp.presentedFps}`
    );
  }

  // Return to focus bench (hero petals offscreen -> paused by IntersectionObserver!) and verify 10-second settled idle sleep!
  await page.evaluate(() => {
    const dbg = window.__OCULIS_DEBUG__;
    dbg.dispatch({
      type: 'SET_PATCH',
      patch: {
        multiViewLayout: 'scene_lead',
        explosionPlayDir: 0,
        rayPlaying: false,
        adaptationPlaying: false,
        tracePlaying: false,
      },
    });
    dbg.scrollToSection('focus');
  });
  await page.waitForTimeout(500);

  await page.evaluate(() => window.__OCULIS_PERF__.resetIdleCounter());
  await page.waitForTimeout(10000);
  const idleAudit = await page.evaluate(() => ({
    callbacksDuring10sIdle: window.__OCULIS_PERF__.getIdleCallbackCount(),
    schedulerRunning: window.__OCULIS_PERF__.isRunning(),
  }));
  console.log(
    `  [10s settled idle check] callbacks=${idleAudit.callbacksDuring10sIdle}, running=${idleAudit.schedulerRunning}`
  );

  // Mount Optional 3D Rig & run 15x view-mode switch resource leak check
  await page.evaluate(() => {
    const dbg = window.__OCULIS_DEBUG__;
    dbg.scrollToSection('dissect');
    dbg.dispatch({ type: 'SET_PATCH', patch: { dissectViewMode: 'stage3d' } });
  });
  await page.waitForTimeout(450);
  const statsBefore = await page.evaluate(() => window.__OCULIS_DEBUG__.getRendererStats());

  const modes = ['layered', 'section', 'stage3d'];
  for (let i = 0; i < 15; i++) {
    const m = modes[i % modes.length];
    await page.evaluate((mode) => {
      window.__OCULIS_DEBUG__.dispatch({ type: 'SET_PATCH', patch: { dissectViewMode: mode } });
    }, m);
    await page.waitForTimeout(60);
  }
  await page.evaluate(() => {
    window.__OCULIS_DEBUG__.dispatch({ type: 'SET_PATCH', patch: { dissectViewMode: 'stage3d' } });
  });
  await page.waitForTimeout(200);
  const statsAfter = await page.evaluate(() => window.__OCULIS_DEBUG__.getRendererStats());

  const perfReport = {
    timestamp: new Date().toISOString(),
    environment: {
      os: `${os.platform()} ${os.release()} (${os.arch()})`,
      cpu: os.cpus()[0]?.model ?? 'unknown',
      logicalCores: os.cpus().length,
      browser: `Playwright Chromium ${browserVersion}`,
      viewport: '1440x900 @ DPR 1',
      webglRenderer: statsAfter.rendererString,
    },
    trials,
    idle10s: idleAudit,
    webglLeakAudit: {
      before15Switches: statsBefore,
      after15Switches: statsAfter,
      geometryDelta: statsAfter.geometries - statsBefore.geometries,
      textureDelta: statsAfter.textures - statsBefore.textures,
    },
  };

  const outPath = path.join(OUT_DIR, 'perf-report.json');
  fs.writeFileSync(outPath, JSON.stringify(perfReport, null, 2));
  console.log(`  Saved ${outPath}`);

  await ctx.close();
  await browser.close();
} finally {
  server.close();
}
