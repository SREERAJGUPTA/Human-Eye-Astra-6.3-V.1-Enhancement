/**
 * QA Pass 3 — Hardware GPU Performance, 60 FPS Protocol, Chrome Frame Traces & Memory Audit (`scripts/qa-pass3-perf.mjs`)
 *
 * Implements Oculis-Blueprint.md §08 ("How to earn the 60 FPS claim"):
 * - Runs against the production `dist/` static build (normal motion, NOT `?screenshot=1`).
 * - Records OS, CPU, browser version, exact WebGL UNMASKED_RENDERER_WEBGL string, resolution, DPR, quality tier.
 * - Captures raw unsmoothed callback intervals via `window.__OCULIS_PERF__` AND Chrome CDP
 *   Presentation Frame traces (`devtools.timeline`, `disabled-by-default-devtools.timeline.frame`).
 * - Runs active trials across all 5 required interactions:
 *   1. orbit_and_section
 *   2. focus_sweep
 *   3. iris_transition
 *   4. receptor_sweep
 *   5. full_camera_journey
 * - Runs 10-second settled idle check (must report 0 rAF callbacks).
 * - Runs 20x scene-switch resource/heap leak check (geometries, textures, drawCalls, triangles, JS heap).
 * - Tests resize, interrupted camera flight, and WebGL context loss recovery.
 *
 * Usage:
 *   node scripts/qa-pass3-perf.mjs [--trials 3] [--seconds 30] [--headed] [--channel chrome]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
function getArg(name, fallback) {
  const idx = args.indexOf(name);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}
const TRIALS = Number(getArg('--trials', '3'));
const SECONDS = Number(getArg('--seconds', '30'));
const HEADED = args.includes('--headed');
const CHANNEL = getArg('--channel', '');

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const OUT_DIR = path.resolve(process.cwd(), 'qa', 'perf');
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

function summarizeTrace(traceEvents) {
  let drawFrames = 0;
  let beginMainFrames = 0;
  let droppedFrames = 0;
  let frameTimestampsUs = [];

  for (const ev of traceEvents) {
    if (ev.name === 'DrawFrame' || ev.name === 'Commit') {
      if (ev.name === 'DrawFrame') {
        drawFrames++;
        if (typeof ev.ts === 'number') frameTimestampsUs.push(ev.ts);
      }
    } else if (ev.name === 'BeginMainThreadFrame') {
      beginMainFrames++;
    } else if (ev.name === 'DroppedFrame') {
      droppedFrames++;
    }
  }

  frameTimestampsUs.sort((a, b) => a - b);
  let presentedSpanS = 0;
  if (frameTimestampsUs.length >= 2) {
    presentedSpanS = (frameTimestampsUs[frameTimestampsUs.length - 1] - frameTimestampsUs[0]) / 1e6;
  }
  const presentedFps = presentedSpanS > 0.2 ? (frameTimestampsUs.length - 1) / presentedSpanS : 0;

  return {
    drawFrames,
    beginMainFrames,
    droppedFrames,
    presentedSpanS: Number(presentedSpanS.toFixed(2)),
    presentedFps: Number(presentedFps.toFixed(2)),
  };
}

async function runDriverInPage(page, actionName, durationMs) {
  await page.evaluate(
    async ({ actionName, durationMs }) => {
      const dbg = window.__OCULIS_DEBUG__;
      const end = performance.now() + durationMs;
      let step = 0;

      if (actionName === 'orbit_and_section') {
        dbg.scrollToSection('inside-eye');
        dbg.dispatch({ type: 'SET_PATCH', patch: { stage3DMode: 'section' } });
      } else if (actionName === 'focus_sweep') {
        dbg.scrollToSection('optical-bench');
        dbg.dispatch({ type: 'SET_PATCH', patch: { labMode: 'free', accommodationMode: 'auto' } });
      } else if (actionName === 'iris_transition') {
        dbg.scrollToSection('inside-eye');
        dbg.dispatch({ type: 'SET_PATCH', patch: { stage3DMode: 'globe' } });
      } else if (actionName === 'receptor_sweep') {
        dbg.scrollToSection('inside-eye');
        dbg.dispatch({
          type: 'SET_PATCH',
          patch: { stage3DMode: 'retina', retinaRegion: 'peripheral', showRelativeResponse: true },
        });
      } else if (actionName === 'full_camera_journey') {
        dbg.scrollToSection('inside-eye');
      }

      const canvas = document.querySelector('#stage3d-canvas-host canvas');
      const rect = canvas ? canvas.getBoundingClientRect() : null;

      await new Promise((resolve) => {
        const modes = ['globe', 'section', 'exploded', 'retina'];
        const pump = () => {
          const now = performance.now();
          if (now >= end) {
            resolve();
            return;
          }
          const t = (now - (end - durationMs)) / 1000;
          step++;

          if (actionName === 'orbit_and_section') {
            if (step % 150 === 0) {
              const cur = dbg.getState().stage3DMode;
              dbg.dispatch({ type: 'SET_PATCH', patch: { stage3DMode: cur === 'section' ? 'globe' : 'section' } });
            }
            if (canvas && rect) {
              const x = rect.left + rect.width * (0.5 + 0.25 * Math.sin(t * 2.1));
              const y = rect.top + rect.height * (0.5 + 0.14 * Math.cos(t * 1.7));
              canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: rect.left + rect.width * 0.5, clientY: rect.top + rect.height * 0.5, pointerId: 1, buttons: 1, bubbles: true }));
              canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerId: 1, buttons: 1, bubbles: true }));
              canvas.dispatchEvent(new PointerEvent('pointerup', { clientX: x, clientY: y, pointerId: 1, buttons: 0, bubbles: true }));
            }
            // Gently vary accommodation too to keep section GPU scene continuously active
            dbg.dispatch({ type: 'SET_PATCH', patch: { manualA_D: 4 + 3.5 * Math.sin(t * 2.2), accommodationMode: 'manual' } });
          } else if (actionName === 'focus_sweep') {
            const p = -6 * Math.sin(t * 1.4);
            const r = 0.25 + 1.8 * (0.5 + 0.5 * Math.cos(t * 1.9));
            dbg.dispatch({ type: 'SET_PATCH', patch: { trialPower_D: Number(p.toFixed(2)), targetDistance_m: Number(r.toFixed(3)) } });
          } else if (actionName === 'iris_transition') {
            const pupMm = 4.5 + 2.3 * Math.sin(t * 2.4);
            dbg.dispatch({ type: 'SET_PATCH', patch: { pupil_m: pupMm / 1000 } });
          } else if (actionName === 'receptor_sweep') {
            const wl = 550 + 145 * Math.sin(t * 1.8);
            dbg.dispatch({ type: 'SET_PATCH', patch: { wavelength_nm: Math.round(wl) } });
          } else if (actionName === 'full_camera_journey') {
            const mIdx = Math.floor(t / 2.2) % modes.length;
            const sep = 0.5 + 0.5 * Math.sin(t * 1.6);
            dbg.dispatch({
              type: 'SET_PATCH',
              patch: { stage3DMode: modes[mIdx], explodedSeparation: sep },
            });
          }

          requestAnimationFrame(pump);
        };
        requestAnimationFrame(pump);
      });
    },
    { actionName, durationMs },
  );
}

const { server, url } = await startServer();

try {
  const launchOpts = {
    headless: !HEADED,
    args: [
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-unsafe-swiftshader',
      '--js-flags=--expose-gc',
    ],
  };
  if (CHANNEL) launchOpts.channel = CHANNEL;

  const browser = await chromium.launch(launchOpts);
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  const tLoad0 = performance.now();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.body.dataset.ready === '1', { timeout: 15000 });
  const initialLoadMs = Math.round(performance.now() - tLoad0);

  const envInfo = await page.evaluate(() => {
    const stats = window.__OCULIS_DEBUG__.getRendererStats();
    return {
      userAgent: navigator.userAgent,
      dpr: window.devicePixelRatio,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      webglStats: stats,
      qualityTier: window.__OCULIS_PERF__.getQualityTier(),
    };
  });

  const isSoftwareRenderer = /swiftshader|llvmpipe|softpipe|microsoft basic render/i.test(
    envInfo.webglStats.rendererString || '',
  );

  console.log(`\n=== QA PASS 3 ENVIRONMENT ===`);
  console.log(`OS: ${os.platform()} ${os.release()} · CPU: ${os.cpus()[0]?.model}`);
  console.log(`Browser: ${browser.version()} (headed=${HEADED}, channel=${CHANNEL || 'bundled'})`);
  console.log(`WebGL Renderer: ${envInfo.webglStats.rendererString} (software=${isSoftwareRenderer})`);
  console.log(`Initial cold load: ${initialLoadMs} ms · Draw calls: ${envInfo.webglStats.drawCalls} · Triangles: ${envInfo.webglStats.triangles}`);

  const actions = [
    'orbit_and_section',
    'focus_sweep',
    'iris_transition',
    'receptor_sweep',
    'full_camera_journey',
  ];

  const trialResults = [];

  // Disclosed 3-second warm-up across all 4 3D modes + false-colour shader variant
  console.log(`\nRunning 3 s warm-up across all 3D modes...`);
  await runDriverInPage(page, 'receptor_sweep', 1000);
  await runDriverInPage(page, 'full_camera_journey', 2000);
  await page.waitForTimeout(400);

  for (const action of actions) {
    for (let trial = 1; trial <= TRIALS; trial++) {
      const trialName = `${action}_t${trial}`;
      const recordTrace = trial === 1; // save representative Chrome Performance Frame trace per action!
      const traceChunks = [];

      if (recordTrace) {
        cdp.on('Tracing.dataCollected', (ev) => {
          if (Array.isArray(ev.value)) traceChunks.push(...ev.value);
        });
        await cdp.send('Tracing.start', {
          categories: 'devtools.timeline,disabled-by-default-devtools.timeline.frame',
          transferMode: 'ReportEvents',
        });
        // Short settle so DevTools Tracing.start IPC overhead does not bleed into trial frame 1
        await page.waitForTimeout(150);
      }

      await page.evaluate((lbl) => window.__OCULIS_PERF__.startTrial(lbl), trialName);
      await runDriverInPage(page, action, SECONDS * 1000);
      const perf = await page.evaluate(() => window.__OCULIS_PERF__.stopTrial());

      let traceSummary = null;
      let traceFile = null;
      if (recordTrace) {
        await new Promise((resolve) => {
          cdp.once('Tracing.tracingComplete', resolve);
          cdp.send('Tracing.end');
        });
        cdp.removeAllListeners('Tracing.dataCollected');
        traceSummary = summarizeTrace(traceChunks);
        traceFile = `qa/perf/trace-${action}.json`;
        fs.writeFileSync(
          path.resolve(process.cwd(), traceFile),
          JSON.stringify({ metadata: { action, renderer: envInfo.webglStats.rendererString }, summary: traceSummary, eventCount: traceChunks.length, sampleEvents: traceChunks.slice(0, 600) }),
          'utf8',
        );
      }

      const row = {
        action,
        trial,
        elapsed_ms: Math.round(perf.elapsed_ms),
        callbacks: perf.callbackCount,
        renderSubmissions: perf.renderSubmissions,
        elapsedCallbackFps: Number(perf.elapsedCallbackFps.toFixed(2)),
        median_ms: Number(perf.median_ms.toFixed(2)),
        p95_ms: Number(perf.p95_ms.toFixed(2)),
        p99_ms: Number(perf.p99_ms.toFixed(2)),
        pctOver25ms: Number(perf.pctOver25ms.toFixed(2)),
        pctOver50ms: Number(perf.pctOver50ms.toFixed(2)),
        maxStall_ms: Number(perf.maxStall_ms.toFixed(2)),
        qualityTierEnd: await page.evaluate(() => window.__OCULIS_PERF__.getQualityTier()),
        traceSummary,
        traceFile,
      };
      trialResults.push(row);
      console.log(
        `  [${trialName.padEnd(23)}] cbFPS=${String(row.elapsedCallbackFps).padStart(6)} · med=${String(row.median_ms).padStart(5)}ms · p95=${String(row.p95_ms).padStart(5)}ms · >25ms=${row.pctOver25ms}% · max=${row.maxStall_ms}ms · subs=${row.renderSubmissions}` +
          (traceSummary ? ` · DrawFrames=${traceSummary.drawFrames} (${traceSummary.presentedFps} fps, dropped=${traceSummary.droppedFrames})` : ''),
      );
      await page.waitForTimeout(350);
    }
  }

  // --- 10-Second Settled Idle Sleep Verification ---
  console.log(`\nChecking 10-second settled idle sleep (expect 0 rAF callbacks)...`);
  await page.evaluate(() => {
    window.__OCULIS_DEBUG__.dispatch({ type: 'SET_PATCH', patch: { adaptationPlaying: false, tracePlaying: false, stage3DMode: 'globe' } });
  });
  await page.waitForTimeout(900); // allow damping to settle cleanly
  await page.evaluate(() => window.__OCULIS_PERF__.resetIdleCounter());
  await page.waitForTimeout(10000);
  const idleCallbacksIn10s = await page.evaluate(() => window.__OCULIS_PERF__.getIdleCallbackCount());
  const stillRunning = await page.evaluate(() => window.__OCULIS_PERF__.isRunning());
  console.log(`  10-second idle callbacks: ${idleCallbacksIn10s} (loop running=${stillRunning})`);

  // --- 20x Scene Switch Memory & Resource Leak Audit ---
  console.log(`\nRunning 20x scene-switch resource & memory stability audit...`);
  const beforeSwitch = await page.evaluate(() => ({
    stats: window.__OCULIS_DEBUG__.getRendererStats(),
    heapBytes: performance.memory ? performance.memory.usedJSHeapSize : null,
  }));

  await page.evaluate(async () => {
    const dbg = window.__OCULIS_DEBUG__;
    const modes = ['globe', 'section', 'exploded', 'retina'];
    for (let i = 0; i < 20; i++) {
      for (const m of modes) {
        dbg.dispatch({ type: 'SET_PATCH', patch: { stage3DMode: m, explodedSeparation: m === 'exploded' ? 0.8 : 0 } });
      }
      await new Promise((r) => setTimeout(r, 25));
    }
  });
  await page.waitForTimeout(500);
  const afterSwitch = await page.evaluate(() => ({
    stats: window.__OCULIS_DEBUG__.getRendererStats(),
    heapBytes: performance.memory ? performance.memory.usedJSHeapSize : null,
  }));

  // --- Resize, Interrupted Camera Flight & WebGL Loss Recovery ---
  await page.evaluate(() => {
    window.__OCULIS_DEBUG__.dispatch({ type: 'SET_PATCH', patch: { stage3DMode: 'exploded', explodedSeparation: 1 } });
  });
  await page.waitForTimeout(90);
  // Interrupt mid-flight!
  await page.evaluate(() => {
    window.__OCULIS_DEBUG__.dispatch({ type: 'SET_PATCH', patch: { stage3DMode: 'section' } });
  });
  await page.setViewportSize({ width: 960, height: 640 });
  await page.waitForTimeout(150);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(150);
  const contextLossOk = await page.evaluate(async () => {
    const ok = window.__OCULIS_DEBUG__.simulateWebGLContextLoss();
    await new Promise((r) => setTimeout(r, 320));
    return ok;
  });

  const finalReport = {
    timestamp: new Date().toISOString(),
    config: { trials: TRIALS, secondsPerTrial: SECONDS, headed: HEADED, channel: CHANNEL || 'bundled' },
    hardware: {
      os: `${os.platform()} ${os.release()}`,
      cpu: os.cpus()[0]?.model || 'unknown',
      totalRamGiB: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
      browserVersion: browser.version(),
      webglRenderer: envInfo.webglStats.rendererString,
      isSoftwareRenderer,
      viewport: envInfo.viewport,
      dpr: envInfo.dpr,
      initialLoadMs,
    },
    rendererBudget: {
      drawCalls: afterSwitch.stats.drawCalls,
      triangles: afterSwitch.stats.triangles,
      geometriesBefore: beforeSwitch.stats.geometries,
      geometriesAfter: afterSwitch.stats.geometries,
      texturesBefore: beforeSwitch.stats.textures,
      texturesAfter: afterSwitch.stats.textures,
      heapBeforeMiB: beforeSwitch.heapBytes ? Number((beforeSwitch.heapBytes / 1024 / 1024).toFixed(2)) : null,
      heapAfterMiB: afterSwitch.heapBytes ? Number((afterSwitch.heapBytes / 1024 / 1024).toFixed(2)) : null,
    },
    idleCheck: { duration_s: 10, callbacks: idleCallbacksIn10s, stillRunning },
    resilience: { interruptedFlightAndResizeOk: pageErrors.length === 0, contextLossOk, pageErrors },
    trials: trialResults,
  };

  const outJson = path.join(OUT_DIR, 'qa-pass3-perf-report.json');
  fs.writeFileSync(outJson, JSON.stringify(finalReport, null, 2), 'utf8');
  console.log(`\nSaved performance audit JSON -> ${outJson}`);
  console.log(`Renderer counts: drawCalls=${afterSwitch.stats.drawCalls}, triangles=${afterSwitch.stats.triangles}, geometries=${beforeSwitch.stats.geometries}->${afterSwitch.stats.geometries}, textures=${beforeSwitch.stats.textures}->${afterSwitch.stats.textures}`);
  console.log(`Page errors: ${pageErrors.length}`);

  await browser.close();
} finally {
  server.close();
}
