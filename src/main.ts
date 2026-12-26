/**
 * Oculis Atelier — Sakura Atelier Light Application Orchestrator (`src/main.ts`)
 *
 * Unifies:
 * 01. Explore: Morning-daylight opening experience, photorealistic `05-globe` specimen,
 *     Sakura botanical corner detail + gentle drifting petals, and simulated virtual-illumination pupil reflex.
 * 02. Dissect: Choreographed 8-part photorealistic RGBA dissection (`DissectStage`) + horizontal section +
 *     lazy-initialized optional 3D optical rig (`EyeStage3D` on warm ivory), unified on one shared progress state.
 * 03. Focus: Direct-manipulation Ray Diagram Studio (`OpticalBenchCanvas`) with draggable object, draggable
 *     spectacle lens, draggable focal points, draggable screen, 10-step animated construction, ray hover inspector,
 *     and 4 progressive depth tiers (`student` | `physics` | `derivation` | `presentation`).
 * 04. Correct: Synchronised 4-view optical experience (`Real object` + `Ray diagram` + `180° Retinal projection` +
 *     `Perceived courtyard & origami crane scene` with Before/After split & virtual image discovery).
 * 05. Retina: 4-scale zoom (`Posterior cup` -> `Circular fundus` -> `4K Retinal tissue` -> `Photoreceptor lab`)
 *     with verified CIE 2006 2-deg LMS/V/V' curves & biphasic adaptation.
 * 06. Perception: Paired-eye chiasmal pathway + 20-second reversible trace + Machado 2009 CVD simulator.
 * 07. Experiments: Six prediction-gated challenges & five hands-on discoveries.
 */

import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/manrope';
import './styles.css';

import assetsManifest from './data/assets.json';
import {
  store,
  type AnatomyPartId,
  type CorrectionScenario,
  type DerivedOpticalSnapshot,
  type DissectViewMode,
  type MultiViewLayout,
  type OculisState,
  type RetinaRegion,
  type RetinaZoomStage,
  type StudentDepth,
  type StudioMode,
} from './core/state.js';
import { scheduler } from './core/loop.js';
import { ScenePreviewRenderer } from './core/scenePreview.js';
import { HeroPetalsCanvas } from './ui/HeroPetalsCanvas.js';
import { DissectStage } from './dissect/DissectStage.js';
import { EyeStage3D } from './scene/EyeStage3D.js';
import {
  OpticalBenchCanvas,
  renderClassXIGraphSvg,
  type RayInspectionHit,
} from './exhibits/OpticalBenchCanvas.js';
import { ReceptorMosaicCanvas } from './exhibits/ReceptorMosaicCanvas.js';
import { updateAdaptationCurveDom, updateSpectralCurvesDom } from './exhibits/SpectralCanvas.js';
import { getTraceStageInfo, renderPathwaySvg } from './exhibits/PathwaySvg.js';
import { renderExtensionsPanelHtml, renderRefractionPanelHtml } from './exhibits/RefractionBench.js';
import { DiscoveriesController } from './exhibits/DiscoveriesAndChallenges.js';
import { ANATOMY_PARTS, FUNDUS_LANDMARKS } from './ui/anatomyCopy.js';
import type { CvdType, IlluminationRegime } from './science/index.js';

function assetUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.replace(/\/$/, '')}/${relPath}`;
}

function fmtSigned(val: number, decimals = 2, suffix = ''): string {
  const s = val >= 0 ? `+${val.toFixed(decimals)}` : val.toFixed(decimals);
  return `${s}${suffix}`;
}

function fmtDist(m: number | 'infinity' | null, unit: 'cm' | 'm'): string {
  if (m === null) return 'Undetermined';
  if (m === 'infinity') return '∞';
  return unit === 'cm' ? `${(m * 100).toFixed(1)} cm` : `${m.toFixed(3)} m`;
}

// ============================================================================
// DOM References
// ============================================================================

const scrollProgressBar = document.getElementById('scroll-progress-bar') as HTMLElement;
const btnPresentationMode = document.getElementById('btn-presentation-mode') as HTMLButtonElement;
const btnGlobalReset = document.getElementById('btn-global-reset') as HTMLButtonElement;
const btnMobileMenu = document.getElementById('btn-mobile-menu') as HTMLButtonElement;
const mobileNavDrawer = document.getElementById('mobile-nav-drawer') as HTMLElement;

// 01. Hero
const heroSakuraSprig = document.getElementById('hero-sakura-sprig') as HTMLImageElement;
const heroPetalsEl = document.getElementById('hero-petals-canvas') as HTMLCanvasElement;
const heroGlobeImg = document.getElementById('hero-globe-img') as HTMLImageElement;
const heroLivePupil = document.getElementById('hero-live-pupil') as HTMLCanvasElement;
const heroBeamOverlay = document.getElementById('hero-beam-overlay') as HTMLElement;
const rngHeroIllum = document.getElementById('rng-hero-illum') as HTMLInputElement;
const lblHeroPupil = document.getElementById('lbl-hero-pupil') as HTMLElement;

// 02. Dissect
const dissectSectionEl = document.getElementById('dissect') as HTMLElement;
const dissectStageHost = document.getElementById('dissect-stage-host') as HTMLElement;
const stage3dCanvasHost = document.getElementById('stage3d-canvas-host') as HTMLElement;
const dissectInspectorHost = document.getElementById('dissect-inspector-host') as HTMLElement;
const rngDissectSep = document.getElementById('rng-dissect-sep') as HTMLInputElement;
const lblDissectPct = document.getElementById('lbl-dissect-pct') as HTMLElement;
const chkSchematicLens = document.getElementById('chk-schematic-lens') as HTMLInputElement;
const structureQuickStrip = document.getElementById('structure-quick-strip') as HTMLElement;

// 03. Focus (Ray Diagram Studio)
const classroomBanner = document.getElementById('classroom-banner') as HTMLElement;
const classroomReadout = document.getElementById('classroom-readout') as HTMLElement;
const btnStudioUndo = document.getElementById('btn-studio-undo') as HTMLButtonElement;
const btnStudioReset = document.getElementById('btn-studio-reset') as HTMLButtonElement;
const benchCanvasEl = document.getElementById('optical-bench-canvas') as HTMLCanvasElement;
const rayHoverInspector = document.getElementById('ray-hover-inspector') as HTMLElement;

const btnRayPrev = document.getElementById('btn-ray-prev') as HTMLButtonElement;
const btnRayPlay = document.getElementById('btn-ray-play') as HTMLButtonElement;
const btnRayNext = document.getElementById('btn-ray-next') as HTMLButtonElement;
const btnRayInstant = document.getElementById('btn-ray-instant') as HTMLButtonElement;
const chkRaySlow = document.getElementById('chk-ray-slow') as HTMLInputElement;
const lblRayStep = document.getElementById('lbl-ray-step') as HTMLElement;

const chkRay1 = document.getElementById('chk-ray1') as HTMLInputElement;
const chkRay2 = document.getElementById('chk-ray2') as HTMLInputElement;
const chkRay3 = document.getElementById('chk-ray3') as HTMLInputElement;
const chkFocalPts = document.getElementById('chk-focal-pts') as HTMLInputElement;
const chkVirtExt = document.getElementById('chk-virt-ext') as HTMLInputElement;
const chkWhatEyeThinks = document.getElementById('chk-what-eye-thinks') as HTMLInputElement;
const chkUncorrGhost = document.getElementById('chk-uncorr-ghost') as HTMLInputElement;
const chkAnatUnderlay = document.getElementById('chk-anat-underlay') as HTMLInputElement;
const chkMeasurements = document.getElementById('chk-measurements') as HTMLInputElement;

const rngTargetDist = document.getElementById('rng-target-dist') as HTMLInputElement;
const lblTargetDist = document.getElementById('lbl-target-dist') as HTMLElement;
const wrapManualAccomm = document.getElementById('wrap-manual-accomm') as HTMLElement;
const rngManualA = document.getElementById('rng-manual-a') as HTMLInputElement;
const lblManualA = document.getElementById('lbl-manual-a') as HTMLElement;

const chkLensInserted = document.getElementById('chk-lens-inserted') as HTMLInputElement;
const rngTrialPower = document.getElementById('rng-trial-power') as HTMLInputElement;
const lblTrialPower = document.getElementById('lbl-trial-power') as HTMLElement;
const btnVertexToggle = document.getElementById('btn-vertex-toggle') as HTMLButtonElement;
const rngPupil = document.getElementById('rng-pupil') as HTMLInputElement;
const lblPupilMm = document.getElementById('lbl-pupil-mm') as HTMLElement;
const benchTelemetry = document.getElementById('bench-telemetry') as HTMLElement;

const progressivePhysicsDrawer = document.getElementById('progressive-physics-drawer') as HTMLElement;
const benchWarning = document.getElementById('bench-warning') as HTMLElement;
const inpFarPoint = document.getElementById('inp-far-point') as HTMLInputElement;
const btnSolveDistance = document.getElementById('btn-solve-distance') as HTMLButtonElement;
const wrapDistPowerAdd = document.getElementById('wrap-dist-power-add') as HTMLElement;
const inpDistPowerAdd = document.getElementById('inp-dist-power-add') as HTMLInputElement;
const inpNearPoint = document.getElementById('inp-near-point') as HTMLInputElement;
const inpReadingDist = document.getElementById('inp-reading-dist') as HTMLInputElement;
const btnSolveReading = document.getElementById('btn-solve-reading') as HTMLButtonElement;
const selEyePreset = document.getElementById('sel-eye-preset') as HTMLSelectElement;
const depthSlot = document.getElementById('depth-slot') as HTMLElement;
const refractionAccordion = document.getElementById('refraction-accordion') as HTMLDetailsElement;
const refractionBenchHost = document.getElementById('refraction-bench-host') as HTMLElement;
const extensionsBenchHost = document.getElementById('extensions-bench-host') as HTMLElement;

// 04. Correct (Synchronised 4-View & Virtual Image Discovery)
const multiviewGrid = document.getElementById('multiview-grid') as HTMLElement;
const mvQuadRayCard = document.getElementById('mv-quad-ray-card') as HTMLElement;
const correctRayCanvas = document.getElementById('correct-ray-canvas') as HTMLCanvasElement;
const inpCorrectFar = document.getElementById('inp-correct-far') as HTMLInputElement;
const inpCorrectNear = document.getElementById('inp-correct-near') as HTMLInputElement;
const inpCorrectObj = document.getElementById('inp-correct-obj') as HTMLInputElement;
const btnCorrectInf = document.getElementById('btn-correct-inf') as HTMLButtonElement;
const rngCorrectPower = document.getElementById('rng-correct-power') as HTMLInputElement;
const lblCorrectPower = document.getElementById('lbl-correct-power') as HTMLElement;
const chkCorrectLens = document.getElementById('chk-correct-lens') as HTMLInputElement;
const chkSplitBeforeAfter = document.getElementById('chk-split-before-after') as HTMLInputElement;
const chkCataractScatter = document.getElementById('chk-cataract-scatter') as HTMLInputElement;
const lblSceneFocusSummary = document.getElementById('lbl-scene-focus-summary') as HTMLElement;
const benchSceneCanvas = document.getElementById('bench-scene-canvas') as HTMLCanvasElement;
const benchRetinaCanvas = document.getElementById('bench-retina-canvas') as HTMLCanvasElement;
const virtualImageStory = document.getElementById('virtual-image-story') as HTMLElement;
const nearMechanismCompare = document.getElementById('near-mechanism-compare') as HTMLElement;

// 05. Retina Microscopic Journey
const rzGlobeWall = document.getElementById('rz-globe-wall') as HTMLElement;
const rzFundus = document.getElementById('rz-fundus') as HTMLElement;
const rzTissue = document.getElementById('rz-tissue') as HTMLElement;
const rzReceptors = document.getElementById('rz-receptors') as HTMLElement;
const rzCupImg = document.getElementById('rz-cup-img') as HTMLImageElement;
const fundusPlateImg = document.getElementById('fundus-plate-img') as HTMLImageElement;
const fundusPins = document.getElementById('fundus-pins') as HTMLElement;
const fundusLandmarkDesc = document.getElementById('fundus-landmark-desc') as HTMLElement;
const retinalDetailImg = document.getElementById('retinal-detail-img') as HTMLImageElement;
const receptorMosaicEl = document.getElementById('receptor-mosaic-canvas') as HTMLCanvasElement;
const chkRelativeResponse = document.getElementById('chk-relative-response') as HTMLInputElement;
const retinaRegionNote = document.getElementById('retina-region-note') as HTMLElement;
const rngWavelength = document.getElementById('rng-wavelength') as HTMLInputElement;
const lblWavelength = document.getElementById('lbl-wavelength') as HTMLElement;
const rngEnergy = document.getElementById('rng-energy') as HTMLInputElement;
const lblEnergy = document.getElementById('lbl-energy') as HTMLElement;
const receptorBars = document.getElementById('receptor-bars') as HTMLElement;
const spectralSvgHost = document.getElementById('spectral-svg-host') as HTMLElement;
const adaptationSvgHost = document.getElementById('adaptation-svg-host') as HTMLElement;
const btnAdaptPlay = document.getElementById('btn-adapt-play') as HTMLButtonElement;
const rngAdaptMin = document.getElementById('rng-adapt-min') as HTMLInputElement;
const lblAdaptMin = document.getElementById('lbl-adapt-min') as HTMLElement;

// 06 & 07. Perception, Experiments & Dialogs
const pathwaySvgHost = document.getElementById('pathway-svg-host') as HTMLElement;
const btnTracePlay = document.getElementById('btn-trace-play') as HTMLButtonElement;
const btnTraceReset = document.getElementById('btn-trace-reset') as HTMLButtonElement;
const rngTrace = document.getElementById('rng-trace') as HTMLInputElement;
const lblTraceSec = document.getElementById('lbl-trace-sec') as HTMLElement;
const traceStageNote = document.getElementById('trace-stage-note') as HTMLElement;
const rngCvdSev = document.getElementById('rng-cvd-sev') as HTMLInputElement;
const lblCvdSev = document.getElementById('lbl-cvd-sev') as HTMLElement;
const cvdSceneCanvas = document.getElementById('cvd-scene-canvas') as HTMLCanvasElement;
const cvdDisclosure = document.getElementById('cvd-disclosure') as HTMLElement;
const discoveriesHost = document.getElementById('discoveries-host') as HTMLElement;
const dialogCredits = document.getElementById('dialog-credits') as HTMLDialogElement;

// ============================================================================
// Load Essential Hero Artwork & Lazy-Assign Later Stages
// ============================================================================

const globeDerivs = Object.values(assetsManifest.assets.globe.derivatives);
// The pupil in the square 05-globe plate is centred at (23.05%, 50.5%).
// Remap only the inner iris, keeping its outer edge registered with the photograph.
const pupilCtx = heroLivePupil.getContext('2d');
let drawPupil: ((diameter: number) => void) | undefined;
heroGlobeImg.addEventListener('load', () => {
  if (!pupilCtx) return;
  const size = heroGlobeImg.naturalWidth;
  const w = heroLivePupil.width = 232;
  const h = heroLivePupil.height = 360;
  const scale = w / (size * .16);
  pupilCtx.drawImage(heroGlobeImg, w / 2 - size * .2305 * scale,
    h / 2 - size * .505 * scale, size * scale, size * scale);
  const src = pupilCtx.getImageData(0, 0, w, h).data;
  const patch = pupilCtx.createImageData(w, h);
  let last = 0;
  drawPupil = diameter => {
    if (last === diameter) return;
    last = diameter;
    const radius = diameter / 4.13;
    const edge = 2.55;
    for (let i = 0; i < w * h; i++) {
      const x = i % w - w / 2;
      const y = Math.floor(i / w) - h / 2;
      const r = Math.sqrt((x / 41) ** 2 + (y / 64) ** 2);
      if (r >= edge) continue;
      const ratio = r <= radius ? 1 / radius : (1 + (r - radius) * (edge - 1) / (edge - radius)) / r;
      const u = w / 2 + x * ratio;
      const v = h / 2 + y * ratio;
      const ix = Math.floor(u), iy = Math.floor(v);
      const a = u - ix, b = v - iy;
      for (let c = 0; c < 3; c++) {
        const j = (iy * w + ix) * 4 + c;
        const k = j + w * 4;
        patch.data[i * 4 + c] = (1 - b) * ((1 - a) * src[j] + a * src[j + 4])
          + b * ((1 - a) * src[k] + a * src[k + 4]);
      }
      patch.data[i * 4 + 3] = 255 * Math.min(1, (edge - r) * 3);
    }
    pupilCtx.putImageData(patch, 0, 0);
  };
  drawPupil(6.8 - store.getState().heroIllumination * 4.6);
}, { once: true });
heroGlobeImg.src = assetUrl(globeDerivs[globeDerivs.length - 1].path);

if ('sakuraSprig' in assetsManifest.assets) {
  const sprigDerivs = Object.values(
    (assetsManifest.assets as Record<string, { derivatives: Record<string, { path: string }> }>).sakuraSprig
      .derivatives,
  );
  heroSakuraSprig.src = assetUrl(sprigDerivs[sprigDerivs.length - 1].path);
}

const fundusDerivs = Object.values(assetsManifest.assets.fundus.derivatives);
fundusPlateImg.src = assetUrl(fundusDerivs[fundusDerivs.length - 1].path);

const cupDerivs = Object.values(assetsManifest.assets.retina.derivatives);
rzCupImg.src = assetUrl(cupDerivs[cupDerivs.length - 1].path);

const tissueDerivs = Object.values(assetsManifest.assets.retinalDetail.derivatives);
retinalDetailImg.src = assetUrl(tissueDerivs[tissueDerivs.length - 1].path);

// Populate quick structure chips & fundus landmark pins
structureQuickStrip.innerHTML = ANATOMY_PARTS.map(
  (p) => `<button type="button" class="structure-chip" data-quick-part="${p.id}">${p.name}</button>`,
).join('');

fundusPins.innerHTML = FUNDUS_LANDMARKS.map(
  (lm, i) => `
    <button type="button" class="fundus-pin ${i === 0 ? 'is-active' : ''}" style="left:${lm.xPct}%; top:${lm.yPct}%;" data-fundus-pin="${lm.id}">
      ${lm.label}
    </button>
  `,
).join('');

// ============================================================================
// Instantiate Visual Stages & Single-Scheduler Coalesced Render Loop
// ============================================================================

const heroPetals = new HeroPetalsCanvas(heroPetalsEl);
const dissectStage = new DissectStage(dissectStageHost, dissectInspectorHost);

// Lazy-created Three.js 3D optical rig (zero WebGL overhead unless visitor selects Optional 3D rig!)
let eyeStage3D: EyeStage3D | null = null;
function ensureEyeStage3D(): EyeStage3D {
  if (!eyeStage3D) {
    eyeStage3D = new EyeStage3D(stage3dCanvasHost, {
      onSelectPart: (part) => store.dispatch({ type: 'SELECT_ANATOMY_PART', part }),
    });
  }
  return eyeStage3D;
}

function handleRayInspect(hit: RayInspectionHit | null): void {
  if (!hit) {
    rayHoverInspector.hidden = true;
    return;
  }
  rayHoverInspector.hidden = false;
  rayHoverInspector.innerHTML = `
    <strong>${hit.title} · ${hit.kind}</strong>
    <div>${hit.origin}. ${hit.principle}.</div>
  `;
}

const opticalBench = new OpticalBenchCanvas(benchCanvasEl, handleRayInspect);
const quadRayBench = new OpticalBenchCanvas(correctRayCanvas);
const receptorMosaic = new ReceptorMosaicCanvas(receptorMosaicEl);

let dirtyBenchCanvas = true;
let dirtyQuadRayCanvas = true;
let dirtyCorrectScenes = true;
let dirtyCvdScene = true;
let dirtyMosaicCanvas = true;

let focusInView = true;
let correctInView = true;
let perceptionInView = false;

const sectionFocusEl = document.getElementById('focus');
const sectionCorrectEl = document.getElementById('correct');
const sectionPerceptionEl = document.getElementById('perception');

if (typeof IntersectionObserver !== 'undefined') {
  const sectionIo = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.target === sectionFocusEl) {
          focusInView = e.isIntersecting;
          if (focusInView && dirtyBenchCanvas) scheduler.wake();
        } else if (e.target === sectionCorrectEl) {
          correctInView = e.isIntersecting;
          if (correctInView && (dirtyCorrectScenes || dirtyQuadRayCanvas)) scheduler.wake();
        } else if (e.target === sectionPerceptionEl) {
          perceptionInView = e.isIntersecting;
          if (perceptionInView && dirtyCvdScene) scheduler.wake();
        }
      }
    },
    { rootMargin: '20px 0px' },
  );
  if (sectionFocusEl) sectionIo.observe(sectionFocusEl);
  if (sectionCorrectEl) sectionIo.observe(sectionCorrectEl);
  if (sectionPerceptionEl) sectionIo.observe(sectionPerceptionEl);
}

const wakeScenes = () => {
  dirtyCorrectScenes = true;
  dirtyCvdScene = true;
  if (store.getState().screenshotMode) {
    renderScenePreviews(store.getState(), store.getSnapshot(), true, true);
    dirtyCorrectScenes = false;
    dirtyCvdScene = false;
  } else {
    scheduler.wake();
  }
};

const benchScene = new ScenePreviewRenderer(benchSceneCanvas, wakeScenes);
benchScene.enableSplitControl();
const benchRetinaScene = new ScenePreviewRenderer(benchRetinaCanvas, wakeScenes);
const cvdScene = new ScenePreviewRenderer(cvdSceneCanvas, wakeScenes);
const discoveries = new DiscoveriesController(discoveriesHost);
discoveries.render();

let rayStepAccumS = 0;

scheduler.register({
  id: 'sakura-2d-canvases',
  isActive: () =>
    (dirtyBenchCanvas && focusInView) ||
    (dirtyQuadRayCanvas && correctInView && store.getState().multiViewLayout === 'classroom_quad') ||
    (dirtyCorrectScenes && correctInView) ||
    (dirtyCvdScene && perceptionInView) ||
    dirtyMosaicCanvas,
  tick: () => {
    const s = store.getState();
    const snap = store.getSnapshot();
    let drew = false;
    if (dirtyBenchCanvas && focusInView) {
      opticalBench.render(s, snap);
      dirtyBenchCanvas = false;
      drew = true;
    }
    if (dirtyQuadRayCanvas && correctInView && s.multiViewLayout === 'classroom_quad') {
      quadRayBench.render(s, snap);
      dirtyQuadRayCanvas = false;
      drew = true;
    }
    if ((dirtyCorrectScenes && correctInView) || (dirtyCvdScene && perceptionInView)) {
      const doCorrect = dirtyCorrectScenes && correctInView;
      const doCvd = dirtyCvdScene && perceptionInView;
      renderScenePreviews(s, snap, doCorrect, doCvd);
      if (doCorrect) dirtyCorrectScenes = false;
      if (doCvd) dirtyCvdScene = false;
      drew = true;
    }
    if (dirtyMosaicCanvas) {
      if (s.retinaZoomStage === 'receptors') {
        receptorMosaic.render(s, snap);
        drew = true;
      }
      dirtyMosaicCanvas = false;
    }
    return drew;
  },
});

scheduler.register({
  id: 'sakura-timelines',
  isActive: () => {
    const s = store.getState();
    return !s.reducedMotion && (s.rayPlaying || s.adaptationPlaying || s.tracePlaying);
  },
  tick: (dt_s) => {
    const s = store.getState();
    let changed = false;

    if (s.rayPlaying) {
      const stepDur = s.raySlowMotion ? 1.15 : 0.45;
      rayStepAccumS += dt_s;
      if (rayStepAccumS >= stepDur) {
        rayStepAccumS = 0;
        if (s.rayStep >= 10) {
          store.dispatch({ type: 'SET_PATCH', patch: { rayStep: 10, rayPlaying: false } });
        } else {
          store.dispatch({ type: 'SET_PATCH', patch: { rayStep: s.rayStep + 1 } });
        }
        changed = true;
      }
    }

    if (s.adaptationPlaying) {
      const nextMin = s.adaptationTimeMin + dt_s * 3.4;
      if (nextMin >= 40) {
        store.dispatch({ type: 'SET_PATCH', patch: { adaptationTimeMin: 40, adaptationPlaying: false } });
      } else {
        store.dispatch({ type: 'SET_PATCH', patch: { adaptationTimeMin: nextMin } });
      }
      changed = true;
    }

    if (s.tracePlaying) {
      const nextP = s.traceProgress + dt_s / 20.0;
      if (nextP >= 1) {
        store.dispatch({ type: 'SET_PATCH', patch: { traceProgress: 1, tracePlaying: false } });
      } else {
        store.dispatch({ type: 'SET_PATCH', patch: { traceProgress: nextP } });
      }
      changed = true;
    }

    return changed;
  },
});

// ============================================================================
// Scroll-Controlled Dissection & Contextual Chapter Highlight (Sections 06, 11)
// ============================================================================

const CHAPTER_IDS = ['explore', 'dissect', 'focus', 'correct', 'retina', 'perception', 'experiments'];

// A direct adjustment takes priority over a queued scroll event at the same position.
let separationScrollY = -1;
let lastSeparation = 0;
function handleScroll(): void {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const pct = Math.max(0, Math.min(100, (window.scrollY / maxScroll) * 100));
  scrollProgressBar.style.width = `${pct.toFixed(1)}%`;

  // Contextual nav highlight
  let activeChapter = 'explore';
  const midY = window.innerHeight * 0.36;
  for (const id of CHAPTER_IDS) {
    const el = document.getElementById(id);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top <= midY) activeChapter = id;
    }
  }
  document.querySelectorAll<HTMLAnchorElement>('[data-nav-link]').forEach((a) => {
    a.classList.toggle('is-current', a.dataset.navLink === activeChapter);
  });

  // Scroll-controlled anatomical disassembly on desktop (>= 980px) when layered view is active and no organ drawer is locked
  if (window.innerWidth > 980 && separationScrollY !== window.scrollY) {
    const s = store.getState();
    if (s.dissectViewMode === 'layered' && s.selectedPart === null && s.explosionPlayDir === 0) {
      const rect = dissectSectionEl.getBoundingClientRect();
      const scrollable = dissectSectionEl.offsetHeight - window.innerHeight;
      if (scrollable > 120 && rect.top <= 72 && rect.bottom >= window.innerHeight * 0.7) {
        const rawP = Math.max(0, Math.min(1, -rect.top / scrollable));
        if (Math.abs(rawP - s.explodedSeparation) > 0.004) {
          store.dispatch({ type: 'SET_PATCH', patch: { explodedSeparation: rawP } });
        }
      }
    }
  }
}

window.addEventListener('scroll', handleScroll, { passive: true });

// ============================================================================
// Renderers Driven by Canonical Snapshot
// ============================================================================

let lastBenchKey = '';
let lastSceneKey = '';
let lastSpectralKey = '';
let lastAdaptKey = '';
let lastPathwayKey = '';
let lastRefractKey = '';

function renderScenePreviews(
  state: OculisState,
  snapshot: DerivedOpticalSnapshot,
  drawCorrect = true,
  drawCvd = true,
): void {
  const lensBadge =
    state.lensInserted && Math.abs(snapshot.effectivePower_D) > 0.01
      ? `${fmtSigned(snapshot.effectivePower_D, 2, ' D')} lens`
      : null;

  if (drawCorrect) {
    benchScene.render({
      twoLayer: snapshot.twoLayer,
      uncorrectedTwoLayer: snapshot.twoLayerUncorrected,
      splitBeforeAfter: state.compareBeforeAfter && state.lensInserted,
      lensActiveBadge: lensBadge,
      inverted180: false,
      showMarkers: true,
      cataractScatter: state.cataractScatter,
      lowPower: state.lowPowerMode,
    });

    benchRetinaScene.render({
      twoLayer: snapshot.twoLayer,
      inverted180: true,
      showMarkers: true,
      cataractScatter: state.cataractScatter,
      lowPower: state.lowPowerMode,
    });
  }

  if (drawCvd) {
    cvdScene.render({
      twoLayer: snapshot.twoLayer,
      inverted180: false,
      showMarkers: false,
      cvdType: state.cvdType,
      cvdSeverity: state.cvdSeverity,
      illuminationRegime: state.illuminationRegime,
      lowPower: state.lowPowerMode,
    });
  }
}

function renderTelemetryAndVirtualStory(state: OculisState, snapshot: DerivedOpticalSnapshot): void {
  const c = snapshot.coupled;
  const spec = c.spectacle;
  const u = state.distanceUnit;

  benchWarning.hidden = !state.inputWarning;
  if (state.inputWarning) benchWarning.textContent = state.inputWarning;

  const blurStr = c.blurDiameter_m !== null ? `${(c.blurDiameter_m * 1000).toFixed(3)} mm` : 'Unspecified';
  const accommStr =
    c.A_lens_achieved_D !== null && c.A_lens_max_D !== null
      ? `+${c.A_lens_achieved_D.toFixed(2)} / ${c.A_lens_max_D.toFixed(1)} D`
      : 'Unspecified';

  const vStr = !state.lensInserted || spec.isZeroPower
    ? 'None (unaided ray path)'
    : spec.outputClass === 'parallel'
      ? 'At infinity (collimated)'
      : spec.v_m !== null
        ? `${fmtDist(Math.abs(spec.v_m), u)} (${spec.outputClass === 'diverging_virtual' ? 'virtual, front' : 'real, behind'})`
        : 'None';

  let rangeText = 'Needs A_max';
  if (c.nearLimitState === 'determined' && c.clearInterval) {
    rangeText = c.clearInterval.hasClearRealRange
      ? `${fmtDist(c.clearInterval.R_near_m, u)} to ${c.clearInterval.infinityClear ? '∞' : fmtDist(c.clearInterval.R_far_m, u)}`
      : 'Outside clear range';
  }

  if (!benchTelemetry.dataset.mounted) {
    benchTelemetry.dataset.mounted = '1';
    benchTelemetry.innerHTML = `
      <div class="telemetry-cell"><span class="metric-label">Active lens power</span><span class="metric-val num" data-tm="power"></span></div>
      <div class="telemetry-cell"><span class="metric-label">Virtual / apparent image</span><span class="metric-val num" data-tm="virt"></span></div>
      <div class="telemetry-cell"><span class="metric-label">Eye accommodation</span><span class="metric-val num" data-tm="accomm"></span></div>
      <div class="telemetry-cell"><span class="metric-label">Retinal blur circle</span><span class="metric-val num" data-tm="blur"></span></div>
      <div class="telemetry-cell"><span class="metric-label">Accessible clear range</span><span class="metric-val num" data-tm="range"></span></div>
      <div class="telemetry-cell"><span class="metric-label">Image orientation</span><span class="metric-val">180° inverted</span></div>
    `;
  }
  const setTm = (k: string, txt: string) => {
    const el = benchTelemetry.querySelector<HTMLElement>(`[data-tm="${k}"]`);
    if (el && el.textContent !== txt) el.textContent = txt;
  };
  setTm('power', fmtSigned(snapshot.effectivePower_D, 2, ' D'));
  setTm('virt', vStr);
  setTm('accomm', accommStr);
  setTm('blur', blurStr);
  setTm('range', rangeText);

  // Classroom / Presentation Banner
  const showClassroom = state.presentationMode || state.studentDepth === 'presentation';
  classroomBanner.hidden = !showClassroom;
  btnStudioUndo.disabled = !store.canUndo();
  if (showClassroom) {
    classroomReadout.textContent = `Object R = ${fmtDist(state.targetDistance_m, u)} · Lens P = ${fmtSigned(snapshot.effectivePower_D, 2, ' D')} · Apparent image = ${vStr} · Retinal blur = ${blurStr}`;
  }

  // Synchronised 4-View Causal Chain Story (Section 23 & 24)
  const uncorrBlurMm = (snapshot.uncorrectedComparison.blurDiameter_m ?? 0) * 1000;
  const corrBlurMm = (c.blurDiameter_m ?? 0) * 1000;
  const virtualExplain =
    state.lensInserted && !spec.isZeroPower && spec.outputClass === 'diverging_virtual' && spec.v_m !== null
      ? spec.P_D < 0
        ? `Diverging ${fmtSigned(spec.P_D, 2, ' D')} lens bends distant rays so they appear to originate from a virtual image at ${fmtDist(Math.abs(spec.v_m), u)}, right at the myopic eye's accessible far point.`
        : `Converging ${fmtSigned(spec.P_D, 2, ' D')} lens reduces near divergence so the 25 cm crane appears at ${fmtDist(Math.abs(spec.v_m), u)}, safely beyond the receded near point.`
      : 'No corrective spectacle lens is bending the incoming bundle; the eye receives raw rays directly from the real object.';

  if (!virtualImageStory.dataset.mounted) {
    virtualImageStory.dataset.mounted = '1';
    virtualImageStory.innerHTML = `
      <h3>Four synchronised optical stages</h3>
      <p class="muted-copy" data-vs="explain"></p>
      <div class="causal-steps num">
        <div class="causal-step"><strong>1. Real-world object</strong><span data-vs="s1"></span></div>
        <div class="causal-step"><strong>2. Virtual image construction</strong><span data-vs="s2"></span></div>
        <div class="causal-step"><strong>3. Retinal image projection</strong><span data-vs="s3"></span></div>
        <div class="causal-step"><strong>4. Perceived clarity</strong><span data-vs="s4"></span></div>
      </div>
    `;
  }
  const setVs = (k: string, txt: string) => {
    const el = virtualImageStory.querySelector<HTMLElement>(`[data-vs="${k}"]`);
    if (el && el.textContent !== txt) el.textContent = txt;
  };
  setVs('explain', virtualExplain);
  setVs('s1', `Located at ${fmtDist(state.targetDistance_m, u)} · upright markers 1 (wing) & 2 (beak)`);
  setVs('s2', vStr);
  setVs('s3', `180° rotated · blur ${corrBlurMm.toFixed(3)} mm (unaided ${uncorrBlurMm.toFixed(3)} mm)`);
  setVs('s4', corrBlurMm <= 0.005 ? 'Crisp foveal focus restored' : 'Defocused blur disc softens fine edges');

  if (snapshot.twoLayer) {
    const nearB = (snapshot.twoLayer.nearLayer.blurDiameter_m ?? 0) * 1000;
    const farB = (snapshot.twoLayer.farLayer.blurDiameter_m ?? 0) * 1000;
    lblSceneFocusSummary.textContent = `Crane blur ${nearB.toFixed(2)} mm · Clock tower blur ${farB.toFixed(2)} mm`;
  }

  // Derivation slot inside Expanded Physics / Advanced Derivation (skip SVG rebuild when drawer is closed!)
  if (state.studentDepth === 'physics' || state.studentDepth === 'derivation') {
    if (state.studentDepth === 'derivation') {
      depthSlot.innerHTML = `
        <h3>Signed Cartesian derivation &amp; Class XI vergence bridge</h3>
        <div class="derivation-lines num">
          <div class="derivation-line">
            <span>Object coordinate u (left of lens is negative)</span>
            <strong>${spec.u_m === null ? 'u = -∞ · 1/u = 0.00 D' : `u = ${spec.u_m.toFixed(3)} m · 1/u = ${fmtSigned(spec.invU_D, 2, ' D')}`}</strong>
          </div>
          <div class="derivation-line">
            <span>Thin-lens vergence: 1/v = 1/u + P</span>
            <strong>1/v = ${fmtSigned(spec.invU_D, 2)} + (${fmtSigned(spec.P_D, 2)}) = ${fmtSigned(spec.B_D, 2, ' D')}</strong>
          </div>
          <div class="derivation-line">
            <span>Apparent image coordinate v</span>
            <strong>${spec.v_m === null ? 'v = ∞ (parallel)' : `v = ${spec.v_m.toFixed(3)} m`}</strong>
          </div>
          <div class="derivation-line">
            <span>Corneal vergence Q (vertex e = ${(state.vertexDistance_m * 1000).toFixed(0)} mm)</span>
            <strong>${c.Q_D !== null ? fmtSigned(c.Q_D, 2, ' D') : 'Singular'}</strong>
          </div>
        </div>
        ${renderClassXIGraphSvg(state, snapshot)}
      `;
    } else {
      depthSlot.innerHTML = `
        <h3>Class XI linear bridge: reciprocal distance vs dioptre demand</h3>
        <p class="muted-copy">Switch to Advanced derivation above to reveal full signed Cartesian equations alongside this live vergence plot.</p>
        ${renderClassXIGraphSvg(state, snapshot)}
      `;
    }
  }
}

function syncUI(state: OculisState, snapshot: DerivedOpticalSnapshot): void {
  document.documentElement.dataset.reducedMotion = String(state.reducedMotion);
  const isPres = state.presentationMode || state.studentDepth === 'presentation';
  document.body.classList.toggle('presentation-mode', isPres);
  btnPresentationMode.setAttribute('aria-pressed', String(isPres));

  // 01. Hero virtual illumination -> simulated pupil reflex
  const heroPupMm = 6.8 - state.heroIllumination * 4.6;
  const heroAreaMm2 = Math.PI * (heroPupMm * 0.5) ** 2;
  lblHeroPupil.textContent = `Pupil ${heroPupMm.toFixed(1)} mm · ${heroAreaMm2.toFixed(1)} mm²`;
  rngHeroIllum.value = state.heroIllumination.toFixed(2);
  drawPupil?.(heroPupMm);
  rngHeroIllum.style.setProperty('--light', (state.heroIllumination * 100) + '%');
  rngHeroIllum.setAttribute('aria-valuetext', lblHeroPupil.textContent);
  heroBeamOverlay.style.opacity = (0.25 + state.heroIllumination * 0.75).toFixed(2);

  // 02. Dissect Stage & View Modes
  document.querySelectorAll<HTMLButtonElement>('[data-dissect-view]').forEach((b) => {
    const active = b.dataset.dissectView === state.dissectViewMode;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-selected', String(active));
  });

  const is3D = state.dissectViewMode === 'stage3d';
  dissectStageHost.hidden = is3D;
  stage3dCanvasHost.hidden = !is3D;
  if (is3D) {
    const stage3d = ensureEyeStage3D();
    stage3d.setPaused(false);
    stage3d.syncState({ ...state, stage3DMode: state.explodedSeparation > 0.15 ? 'exploded' : 'section' }, snapshot);
    stage3d.handleResize();
  } else if (eyeStage3D) {
    eyeStage3D.setPaused(true);
  }

  if (lastSeparation !== state.explodedSeparation) {
    separationScrollY = window.scrollY;
    lastSeparation = state.explodedSeparation;
  }
  dissectStage.syncState(state, snapshot);
  lblDissectPct.textContent = `${Math.round(state.explodedSeparation * 100)}%`;
  rngDissectSep.value = state.explodedSeparation.toFixed(3);
  chkSchematicLens.checked = state.lensSchematicallySeparated;

  const btnPlay = document.getElementById('btn-dissect-play') as HTMLButtonElement;
  const btnRev = document.getElementById('btn-dissect-reverse') as HTMLButtonElement;
  btnPlay.textContent = state.explosionPlayDir === 1 ? 'Pause' : 'Play';
  btnPlay.classList.toggle('is-active', state.explosionPlayDir === 1);
  btnRev.classList.toggle('is-active', state.explosionPlayDir === -1);

  document.querySelectorAll<HTMLButtonElement>('[data-dissect-step]').forEach((b) => {
    const stepVal = Number(b.dataset.dissectStep);
    const active = Math.abs(state.explodedSeparation - stepVal) < 0.12 && state.dissectViewMode === 'layered';
    b.classList.toggle('is-active', active);
  });

  structureQuickStrip.querySelectorAll<HTMLButtonElement>('[data-quick-part]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.quickPart === state.selectedPart);
  });

  // 03. Focus (Ray Diagram Studio)
  document.querySelectorAll<HTMLButtonElement>('[data-student-depth]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.studentDepth === state.studentDepth);
  });
  progressivePhysicsDrawer.hidden = state.studentDepth === 'student' || state.studentDepth === 'presentation';
  if (state.studentDepth === 'derivation') {
    refractionAccordion.open = true;
  }

  document.querySelectorAll<HTMLButtonElement>('[data-studio-mode]').forEach((b) => {
    const active = b.dataset.studioMode === state.studioMode;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-selected', String(active));
  });

  document.querySelectorAll<HTMLButtonElement>('[data-quick-eye]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.quickEye === state.eyePreset);
  });

  btnRayPlay.classList.toggle('is-active', state.rayPlaying);
  btnRayPlay.textContent = state.rayPlaying ? 'Pause' : state.rayStep < 10 ? 'Resume' : 'Replay rays';
  lblRayStep.textContent = `Step ${state.rayStep} / 10`;
  chkRaySlow.checked = state.raySlowMotion;
  chkRay1.checked = state.showRay1Parallel;
  chkRay2.checked = state.showRay2Chief;
  chkRay3.checked = state.showRay3Focal;
  chkFocalPts.checked = state.showFocalPoints;
  chkVirtExt.checked = state.showVirtualExtensions;
  chkWhatEyeThinks.checked = state.showWhatEyeThinks;
  chkUncorrGhost.checked = state.compareUncorrected;
  chkAnatUnderlay.checked = state.showAnatomicalUnderlay;
  chkMeasurements.checked = state.showMeasurements;

  lblTargetDist.textContent = fmtDist(state.targetDistance_m, state.distanceUnit);
  rngTargetDist.value = state.targetDistance_m === 'infinity' ? '3.00' : String(Math.min(3, Math.max(0.15, state.targetDistance_m)));
  document.getElementById('btn-target-inf')?.classList.toggle('is-active', state.targetDistance_m === 'infinity');
  document.getElementById('btn-target-100')?.classList.toggle('is-active', state.targetDistance_m !== 'infinity' && Math.abs(state.targetDistance_m - 1.0) < 0.02);
  document.getElementById('btn-target-50')?.classList.toggle('is-active', state.targetDistance_m !== 'infinity' && Math.abs(state.targetDistance_m - 0.5) < 0.02);
  document.getElementById('btn-target-25')?.classList.toggle('is-active', state.targetDistance_m !== 'infinity' && Math.abs(state.targetDistance_m - 0.25) < 0.02);

  document.querySelectorAll<HTMLButtonElement>('[data-accomm-mode]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.accommMode === state.accommodationMode);
  });
  wrapManualAccomm.hidden = state.accommodationMode !== 'manual';
  const maxA = snapshot.coupled.A_lens_max_D ?? 8.0;
  rngManualA.max = maxA.toFixed(2);
  rngManualA.value = String(Math.min(maxA, state.manualA_D));
  lblManualA.textContent = `${state.manualA_D.toFixed(2)} D`;

  chkLensInserted.checked = state.lensInserted;
  chkCorrectLens.checked = state.lensInserted;
  lblTrialPower.textContent = state.lensInserted ? fmtSigned(state.trialPower_D, 2, ' D') : `Removed (${fmtSigned(state.trialPower_D, 2, ' D')} ready)`;
  rngTrialPower.value = String(Math.max(-10, Math.min(10, state.trialPower_D)));
  btnVertexToggle.textContent = `Vertex e = ${Math.round(state.vertexDistance_m * 1000)} mm`;
  btnVertexToggle.classList.toggle('is-active', state.vertexDistance_m > 0.0005);

  const pupMm = state.pupil_m * 1000;
  lblPupilMm.textContent = `${pupMm.toFixed(1)} mm`;
  rngPupil.value = pupMm.toFixed(1);

  document.querySelectorAll<HTMLButtonElement>('[data-unit]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.unit === state.distanceUnit);
  });
  document.querySelectorAll<HTMLElement>('.unit-label').forEach((el) => {
    el.textContent = state.distanceUnit;
  });
  document.querySelectorAll<HTMLButtonElement>('[data-near-basis]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.nearBasis === state.nearPointBasis);
  });
  wrapDistPowerAdd.hidden = state.nearPointBasis !== 'distance_corrected';
  if (state.eyePreset !== 'custom' && selEyePreset.value !== state.eyePreset) {
    selEyePreset.value = state.eyePreset;
  }

  // Class XII Refraction Bench inside progressive drawer
  const refKey = `${state.snellN1}:${state.snellN2}:${state.snellAngle_deg}:${state.corneaMedium}:${state.lensmakerN}:${state.lensmakerR1_m}:${state.lensmakerR2_m}:${state.comboP1_D}:${state.comboP2_D}:${state.comboSep_m}:${state.wavelength_nm}:${state.pupil_m}:${state.trialPower_D}`;
  if (refKey !== lastRefractKey && !progressivePhysicsDrawer.hidden) {
    lastRefractKey = refKey;
    refractionBenchHost.innerHTML = renderRefractionPanelHtml(state);
    extensionsBenchHost.innerHTML = renderExtensionsPanelHtml(state);
  }

  // 04. Correct (Synchronised 4-View & Scenarios)
  document.querySelectorAll<HTMLButtonElement>('[data-multiview]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.multiview === state.multiViewLayout);
  });
  const isQuad = state.multiViewLayout === 'classroom_quad';
  multiviewGrid.classList.toggle('is-quad', isQuad);
  mvQuadRayCard.hidden = !isQuad;

  document.querySelectorAll<HTMLButtonElement>('[data-scenario]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.scenario === state.correctionScenario);
  });
  nearMechanismCompare.hidden = state.correctionScenario !== 'compare_near';
  chkSplitBeforeAfter.checked = state.compareBeforeAfter;
  const comparisonEnabled = state.lensInserted && state.compareBeforeAfter;
  benchSceneCanvas.setAttribute('aria-label', comparisonEnabled
    ? 'Courtyard comparison. Drag or use arrow keys to change the unaided portion.'
    : 'Japanese courtyard and near origami crane responding to the optical settings.');
  const correctionHint = document.querySelector('#correct .section-sub')!;
  const hint = comparisonEnabled
    ? 'Drag the divider to compare vision with and without a corrective lens.'
    : 'Select a target in the courtyard to see how focus changes with distance.';
  if (correctionHint.textContent !== hint) correctionHint.textContent = hint;
  chkCataractScatter.checked = state.cataractScatter;

  // Sync direct prescription bar in #correct (avoiding clobbering active typing focus)
  const unitScale = state.distanceUnit === 'cm' ? 100 : 1;
  const fmtUnitVal = (m: number) =>
    state.distanceUnit === 'cm' ? String(Math.round(m * 100)) : m.toFixed(2);
  if (document.activeElement !== inpCorrectFar && state.farPointInput_m !== null) {
    inpCorrectFar.value = fmtUnitVal(state.farPointInput_m);
  }
  if (document.activeElement !== inpCorrectNear && state.nearPointInput_m !== null) {
    inpCorrectNear.value = fmtUnitVal(state.nearPointInput_m);
  }
  if (document.activeElement !== inpCorrectObj && state.targetDistance_m !== 'infinity') {
    inpCorrectObj.value = fmtUnitVal(state.targetDistance_m);
  }
  btnCorrectInf.classList.toggle('is-active', state.targetDistance_m === 'infinity');
  rngCorrectPower.value = String(Math.max(-10, Math.min(10, state.trialPower_D)));
  lblCorrectPower.textContent = state.lensInserted
    ? fmtSigned(state.trialPower_D, 2, ' D')
    : `Off (${fmtSigned(state.trialPower_D, 2, ' D')})`;
  void unitScale;

  const bKey = [
    state.studioMode, state.studentDepth, state.presentationMode, state.distanceUnit,
    state.targetDistance_m, state.objectHeight_m, state.objectOffsetY_m, state.lensInserted,
    state.trialPower_D, state.vertexDistance_m, state.thinLensFocal_m, state.eyePreset,
    JSON.stringify(state.eyeInput), state.accommodationMode, state.manualA_D, state.pupil_m,
    state.rayStep, state.showRay1Parallel, state.showRay2Chief, state.showRay3Focal,
    state.showFocalPoints, state.showVirtualExtensions, state.showWhatEyeThinks,
    state.showMeasurements, state.showAnatomicalUnderlay, state.compareUncorrected,
    state.screenZ_m, state.inputWarning, state.lowPowerMode, state.multiViewLayout,
  ].join('|');

  if (bKey !== lastBenchKey) {
    lastBenchKey = bKey;
    renderTelemetryAndVirtualStory(state, snapshot);
    if (state.screenshotMode) {
      opticalBench.render(state, snapshot);
      if (isQuad) quadRayBench.render(state, snapshot);
    } else {
      dirtyBenchCanvas = true;
      dirtyQuadRayCanvas = true;
      scheduler.wake();
    }
  }

  // 05. Retina Microscopic Journey & CIE Spectral Curves
  document.querySelectorAll<HTMLButtonElement>('[data-retina-zoom]').forEach((b) => {
    const active = b.dataset.retinaZoom === state.retinaZoomStage;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-selected', String(active));
  });
  rzGlobeWall.hidden = state.retinaZoomStage !== 'globe_wall';
  rzFundus.hidden = state.retinaZoomStage !== 'fundus';
  rzTissue.hidden = state.retinaZoomStage !== 'tissue';
  rzReceptors.hidden = state.retinaZoomStage !== 'receptors';

  document.querySelectorAll<HTMLButtonElement>('[data-retina-region]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.retinaRegion === state.retinaRegion);
  });
  chkRelativeResponse.checked = state.showRelativeResponse;
  retinaRegionNote.textContent =
    state.retinaRegion === 'peripheral'
      ? 'Functional simulation · Peripheral retina combines dense scotopic rods with L, M, and S cones.'
      : state.retinaRegion === 'foveola'
        ? 'Functional simulation · Central foveola packs slim L and M cones with zero rods and displaced inner layers.'
        : 'Functional simulation · Nasal optic disc exits ganglion axons with zero rods and zero cones (blind spot).';

  lblWavelength.textContent = `${state.wavelength_nm.toFixed(0)} nm`;
  rngWavelength.value = String(state.wavelength_nm);
  lblEnergy.textContent = state.radiantEnergy.toFixed(2);
  rngEnergy.value = String(state.radiantEnergy);

  const specKey = `${state.wavelength_nm}:${state.radiantEnergy}:${state.pupil_m}:${state.adaptationTimeMin.toFixed(2)}:${state.adaptationDirection}:${state.retinaRegion}:${state.showRelativeResponse}:${state.retinaZoomStage}`;
  if (specKey !== lastSpectralKey) {
    lastSpectralKey = specKey;
    const r = snapshot.receptor;
    const rows: { label: string; val: number | null; color: string; extra: string }[] = [
      { label: 'L cone', val: r.L.response, color: '#A65470', extra: r.L.isSaturated ? 'sat.' : '' },
      { label: 'M cone', val: r.M.response, color: '#1F6B66', extra: r.M.isSaturated ? 'sat.' : '' },
      { label: 'S cone', val: r.S.response, color: '#6B4C9A', extra: r.sample.sAvailable ? '' : '> 615 nm N/A' },
      { label: 'Rod (V′)', val: r.rodProxy.response, color: '#42586E', extra: r.rodProxy.isSaturated ? 'bleached' : '' },
    ];
    if (!receptorBars.dataset.mounted) {
      receptorBars.dataset.mounted = '1';
      receptorBars.innerHTML = rows
        .map(
          (row, idx) => `
          <div class="rec-row">
            <span>${row.label}</span>
            <div class="rec-track"><div class="rec-fill" data-rec-fill="${idx}" style="width:0%; background:${row.color};"></div></div>
            <span class="num" data-rec-txt="${idx}"></span>
          </div>
        `,
        )
        .join('');
    }
    rows.forEach((row, idx) => {
      const pct = row.val !== null ? Math.round(row.val * 100) : 0;
      const txt = row.val !== null ? `${pct}% ${row.extra}` : 'N/A';
      const fillEl = receptorBars.querySelector<HTMLElement>(`[data-rec-fill="${idx}"]`);
      const txtEl = receptorBars.querySelector<HTMLElement>(`[data-rec-txt="${idx}"]`);
      if (fillEl) fillEl.style.width = `${pct}%`;
      if (txtEl && txtEl.textContent !== txt) txtEl.textContent = txt;
    });

    updateSpectralCurvesDom(spectralSvgHost, state.wavelength_nm, r);
    if (state.screenshotMode) {
      if (state.retinaZoomStage === 'receptors') receptorMosaic.render(state, snapshot);
    } else {
      dirtyMosaicCanvas = true;
      scheduler.wake();
    }
  }

  const adaptKey = `${state.adaptationTimeMin.toFixed(2)}:${state.adaptationDirection}`;
  if (adaptKey !== lastAdaptKey) {
    lastAdaptKey = adaptKey;
    updateAdaptationCurveDom(adaptationSvgHost, state.adaptationTimeMin, state.adaptationDirection);
  }
  document.querySelectorAll<HTMLButtonElement>('[data-adapt-dir]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.adaptDir === state.adaptationDirection);
  });
  btnAdaptPlay.textContent = state.adaptationPlaying ? 'Pause' : 'Play';
  lblAdaptMin.textContent = `${state.adaptationTimeMin.toFixed(1)} min`;
  rngAdaptMin.value = String(state.adaptationTimeMin);

  // 06. Perception & CVD
  document.querySelectorAll<HTMLButtonElement>('[data-hemifield]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.hemifield === state.activeHemifield);
  });
  const pathKey = `${state.activeHemifield}:${state.traceProgress.toFixed(3)}:${state.reducedMotion}`;
  if (pathKey !== lastPathwayKey) {
    lastPathwayKey = pathKey;
    pathwaySvgHost.innerHTML = renderPathwaySvg({
      activeHemifield: state.activeHemifield,
      traceProgress: state.traceProgress,
      reducedMotion: state.reducedMotion,
    });
    const stInfo = getTraceStageInfo(state.traceProgress);
    lblTraceSec.textContent = `${stInfo.seconds.toFixed(1)} s / 20.0 s`;
    rngTrace.value = String(state.traceProgress);
    traceStageNote.textContent = `${stInfo.title}: ${stInfo.detail}`;
  }
  btnTracePlay.textContent = state.tracePlaying ? 'Pause trace' : 'Play 20 s trace';

  document.querySelectorAll<HTMLButtonElement>('[data-cvd-type]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.cvdType === state.cvdType);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-regime]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.regime === state.illuminationRegime);
  });
  lblCvdSev.textContent = `${Math.round(state.cvdSeverity * 100)}%`;
  rngCvdSev.value = String(state.cvdSeverity);

  const cvdLabel =
    state.cvdType === 'normal'
      ? 'Trichromatic daylight reference'
      : `Machado 2009 ${state.cvdType} (${Math.round(state.cvdSeverity * 100)}%)`;
  const regLabel =
    state.illuminationRegime === 'photopic'
      ? 'Photopic daylight.'
      : state.illuminationRegime === 'mesopic'
        ? 'Illustrative twilight RGB approximation.'
        : 'Illustrative scotopic rod-dominant RGB approximation.';
  cvdDisclosure.textContent = `${cvdLabel} · ${regLabel}`;

  const scKey = [
    state.targetDistance_m, state.lensInserted, state.trialPower_D, state.vertexDistance_m,
    state.eyePreset, JSON.stringify(state.eyeInput), state.accommodationMode, state.manualA_D,
    state.pupil_m, state.compareBeforeAfter, state.cataractScatter, state.cvdType,
    state.cvdSeverity, state.illuminationRegime, state.lowPowerMode, state.multiViewLayout,
  ].join('|');
  if (scKey !== lastSceneKey) {
    lastSceneKey = scKey;
    if (state.screenshotMode) {
      renderScenePreviews(state, snapshot, true, true);
    } else {
      dirtyCorrectScenes = true;
      dirtyCvdScene = true;
      scheduler.wake();
    }
  }
}

store.subscribe(syncUI);
syncUI(store.getState(), store.getSnapshot());
handleScroll();

// ============================================================================
// Wire All User Interactions (Instant live updates — zero separate Apply required!)
// ============================================================================

// Header & Mobile Navigation
btnPresentationMode.addEventListener('click', () => {
  const cur = store.getState();
  const nextPres = !cur.presentationMode;
  store.dispatch({
    type: 'SET_PATCH',
    patch: {
      presentationMode: nextPres,
      studentDepth: nextPres ? 'presentation' : 'student',
    },
  });
});

btnGlobalReset.addEventListener('click', () => {
  benchScene.resetSplit();
  store.dispatch({ type: 'RESET_ALL' });
});

btnMobileMenu.addEventListener('click', () => {
  const nextOpen = mobileNavDrawer.hidden;
  mobileNavDrawer.hidden = !nextOpen;
  btnMobileMenu.setAttribute('aria-expanded', String(nextOpen));
});

mobileNavDrawer.addEventListener('click', (ev) => {
  if ((ev.target as HTMLElement | null)?.closest('[data-mobile-link]')) {
    mobileNavDrawer.hidden = true;
    btnMobileMenu.setAttribute('aria-expanded', 'false');
  }
});

for (const menu of document.querySelectorAll<HTMLDetailsElement>('.stops, .ray-options')) {
  document.addEventListener('click', event => {
    const el = event.target as Element;
    if (!menu.contains(el) || el.closest('.checkpoint-pill')) menu.open = false;
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      menu.open = false;
      menu.querySelector('summary')?.focus();
    }
  });
}

// 01. Hero Virtual Illumination
rngHeroIllum.addEventListener('input', () => {
  const illum = Number(rngHeroIllum.value);
  const pupMm = 6.8 - illum * 4.6;
  store.dispatch({
    type: 'SET_PATCH',
    patch: { heroIllumination: illum, pupil_m: pupMm / 1000 },
  });
});

// 02. Dissect View, Checkpoints, Transport & Slider
document.querySelectorAll<HTMLButtonElement>('[data-dissect-view]').forEach((b) => {
  b.addEventListener('click', () => {
    store.dispatch({
      type: 'SET_PATCH',
      patch: { dissectViewMode: b.dataset.dissectView as DissectViewMode, explosionPlayDir: 0 },
    });
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-dissect-step]').forEach((b) => {
  b.addEventListener('click', () => {
    const target = Number(b.dataset.dissectStep);
    store.dispatch({
      type: 'SET_PATCH',
      patch: {
        dissectViewMode: 'layered',
        selectedPart: null,
        explodedSeparation: target,
        explosionPlayDir: 0,
      },
    });
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-dissect-jump]').forEach((b) => {
  b.addEventListener('click', () => {
    const stage = b.dataset.dissectJump as RetinaZoomStage;
    store.dispatch({ type: 'SET_PATCH', patch: { retinaZoomStage: stage } });
    document.getElementById('retina')?.scrollIntoView({ behavior: store.getState().reducedMotion ? 'auto' : 'smooth' });
  });
});

document.getElementById('btn-dissect-assemble')?.addEventListener('click', () => {
  store.dispatch({
    type: 'SET_PATCH',
    patch: { dissectViewMode: 'layered', selectedPart: null, explodedSeparation: 0, explosionPlayDir: 0 },
  });
});

document.getElementById('btn-dissect-explode')?.addEventListener('click', () => {
  store.dispatch({
    type: 'SET_PATCH',
    patch: { dissectViewMode: 'layered', selectedPart: null, explodedSeparation: 1, explosionPlayDir: 0 },
  });
});

document.getElementById('btn-dissect-play')?.addEventListener('click', () => {
  const s = store.getState();
  if (s.explosionPlayDir === 1) {
    // Pause at exact current position!
    store.dispatch({ type: 'SET_PATCH', patch: { explosionPlayDir: 0 } });
  } else {
    const startP = s.explodedSeparation >= 0.995 ? 0 : s.explodedSeparation;
    store.dispatch({
      type: 'SET_PATCH',
      patch: { dissectViewMode: 'layered', selectedPart: null, explodedSeparation: startP, explosionPlayDir: 1 },
    });
    scheduler.wake();
  }
});

document.getElementById('btn-dissect-reverse')?.addEventListener('click', () => {
  const s = store.getState();
  if (s.explosionPlayDir === -1) {
    store.dispatch({ type: 'SET_PATCH', patch: { explosionPlayDir: 0 } });
  } else {
    const startP = s.explodedSeparation <= 0.005 ? 1 : s.explodedSeparation;
    store.dispatch({
      type: 'SET_PATCH',
      patch: { dissectViewMode: 'layered', selectedPart: null, explodedSeparation: startP, explosionPlayDir: -1 },
    });
    scheduler.wake();
  }
});

rngDissectSep.addEventListener('input', () => {
  store.dispatch({
    type: 'SET_PATCH',
    patch: {
      dissectViewMode: 'layered',
      selectedPart: null,
      explodedSeparation: Number(rngDissectSep.value),
      explosionPlayDir: 0,
    },
  });
});

chkSchematicLens.addEventListener('change', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { lensSchematicallySeparated: chkSchematicLens.checked } });
});

structureQuickStrip.addEventListener('click', (ev) => {
  const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-quick-part]');
  if (!btn) return;
  const part = btn.dataset.quickPart as AnatomyPartId;
  const cur = store.getState().selectedPart;
  store.dispatch({ type: 'SELECT_ANATOMY_PART', part: cur === part ? null : part });
});

// 03. Focus (Ray Diagram Studio, Animated Construction & Progressive Physics)
document.querySelectorAll<HTMLButtonElement>('[data-student-depth]').forEach((b) => {
  b.addEventListener('click', () => {
    const depth = b.dataset.studentDepth as StudentDepth;
    store.dispatch({
      type: 'SET_PATCH',
      patch: { studentDepth: depth, presentationMode: depth === 'presentation' },
    });
  });
});

btnStudioUndo.addEventListener('click', () => store.dispatch({ type: 'UNDO' }));
btnStudioReset.addEventListener('click', () => store.dispatch({ type: 'RESET_ALL' }));

document.querySelectorAll<HTMLButtonElement>('[data-studio-mode]').forEach((b) => {
  b.addEventListener('click', () => {
    const mode = b.dataset.studioMode as StudioMode;
    store.dispatch({
      type: 'SET_PATCH',
      patch: { studioMode: mode, isolatedScreenTest: mode === 'screen_bench' },
    });
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-quick-eye]').forEach((b) => {
  b.addEventListener('click', () => {
    const preset = b.dataset.quickEye!;
    store.dispatch({ type: 'SET_EYE_PRESET', preset });
    if (preset === 'emmetrope') {
      store.dispatch({ type: 'SET_PATCH', patch: { lensInserted: false, targetDistance_m: 0.4 } });
    } else if (preset === 'myope2D') {
      store.dispatch({ type: 'SET_PATCH', patch: { targetDistance_m: 'infinity', trialPower_D: -2.0, lensInserted: true } });
    } else {
      store.dispatch({ type: 'SET_PATCH', patch: { targetDistance_m: 0.25, trialPower_D: 2.0, lensInserted: true } });
    }
  });
});

// Ray construction player
btnRayPrev.addEventListener('click', () => {
  const cur = store.getState().rayStep;
  store.dispatch({ type: 'SET_PATCH', patch: { rayPlaying: false, rayStep: Math.max(1, cur - 1) } });
});
btnRayNext.addEventListener('click', () => {
  const cur = store.getState().rayStep;
  store.dispatch({ type: 'SET_PATCH', patch: { rayPlaying: false, rayStep: Math.min(10, cur + 1) } });
});
btnRayInstant.addEventListener('click', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { rayPlaying: false, rayStep: 10 } });
});
btnRayPlay.addEventListener('click', () => {
  const s = store.getState();
  if (s.rayPlaying) {
    store.dispatch({ type: 'SET_PATCH', patch: { rayPlaying: false } });
  } else {
    rayStepAccumS = 0;
    const startStep = s.rayStep >= 10 ? 1 : s.rayStep;
    store.dispatch({ type: 'SET_PATCH', patch: { rayStep: startStep, rayPlaying: true } });
    scheduler.wake();
  }
});
chkRaySlow.addEventListener('change', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { raySlowMotion: chkRaySlow.checked } });
});

chkRay1.addEventListener('change', () => store.dispatch({ type: 'SET_PATCH', patch: { showRay1Parallel: chkRay1.checked } }));
chkRay2.addEventListener('change', () => store.dispatch({ type: 'SET_PATCH', patch: { showRay2Chief: chkRay2.checked } }));
chkRay3.addEventListener('change', () => store.dispatch({ type: 'SET_PATCH', patch: { showRay3Focal: chkRay3.checked } }));
chkFocalPts.addEventListener('change', () => store.dispatch({ type: 'SET_PATCH', patch: { showFocalPoints: chkFocalPts.checked } }));
chkVirtExt.addEventListener('change', () => store.dispatch({ type: 'SET_PATCH', patch: { showVirtualExtensions: chkVirtExt.checked } }));
chkWhatEyeThinks.addEventListener('change', () => store.dispatch({ type: 'SET_PATCH', patch: { showWhatEyeThinks: chkWhatEyeThinks.checked } }));
chkUncorrGhost.addEventListener('change', () => store.dispatch({ type: 'SET_PATCH', patch: { compareUncorrected: chkUncorrGhost.checked } }));
chkAnatUnderlay.addEventListener('change', () => store.dispatch({ type: 'SET_PATCH', patch: { showAnatomicalUnderlay: chkAnatUnderlay.checked } }));
chkMeasurements.addEventListener('change', () => store.dispatch({ type: 'SET_PATCH', patch: { showMeasurements: chkMeasurements.checked } }));

// Instrument Deck Controls
rngTargetDist.addEventListener('input', () => {
  const val = Number(rngTargetDist.value);
  store.dispatch({
    type: 'SET_PATCH',
    patch: { targetDistance_m: val, primaryTarget: val > 1.2 ? 'far' : 'near' },
  });
});
document.getElementById('btn-target-inf')?.addEventListener('click', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { targetDistance_m: 'infinity', primaryTarget: 'far' }, recordUndo: true });
});
document.getElementById('btn-target-100')?.addEventListener('click', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { targetDistance_m: 1.0, primaryTarget: 'near' }, recordUndo: true });
});
document.getElementById('btn-target-50')?.addEventListener('click', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { targetDistance_m: 0.5, primaryTarget: 'near' }, recordUndo: true });
});
document.getElementById('btn-target-25')?.addEventListener('click', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { targetDistance_m: 0.25, primaryTarget: 'near' }, recordUndo: true });
});

document.querySelectorAll<HTMLButtonElement>('[data-accomm-mode]').forEach((b) => {
  b.addEventListener('click', () => {
    const mode = b.dataset.accommMode as 'auto' | 'manual';
    const curA = store.getSnapshot().coupled.A_lens_achieved_D ?? store.getState().manualA_D;
    store.dispatch({ type: 'SET_PATCH', patch: { accommodationMode: mode, manualA_D: curA }, recordUndo: true });
  });
});
rngManualA.addEventListener('input', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { accommodationMode: 'manual', manualA_D: Number(rngManualA.value) } });
});

chkLensInserted.addEventListener('change', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { lensInserted: chkLensInserted.checked }, recordUndo: true });
});
rngTrialPower.addEventListener('input', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { lensInserted: true, trialPower_D: Number(rngTrialPower.value) } });
});
document.querySelectorAll<HTMLButtonElement>('[data-power-snap]').forEach((b) => {
  b.addEventListener('click', () => {
    const p = Number(b.dataset.powerSnap);
    store.dispatch({ type: 'SET_PATCH', patch: { lensInserted: true, trialPower_D: p }, recordUndo: true });
  });
});
btnVertexToggle.addEventListener('click', () => {
  const nextE = store.getState().vertexDistance_m > 0.001 ? 0 : 0.012;
  store.dispatch({ type: 'SET_PATCH', patch: { vertexDistance_m: nextE }, recordUndo: true });
});
rngPupil.addEventListener('input', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { pupil_m: Number(rngPupil.value) / 1000 } });
});

// Live synchronous numeric inputs in Expanded Physics (updates immediately on input AND via Match button!)
document.querySelectorAll<HTMLButtonElement>('[data-unit]').forEach((b) => {
  b.addEventListener('click', () => {
    const nextUnit = b.dataset.unit as 'cm' | 'm';
    const prevUnit = store.getState().distanceUnit;
    if (nextUnit !== prevUnit) {
      const factor = nextUnit === 'm' ? 0.01 : 100;
      for (const el of [inpFarPoint, inpNearPoint, inpReadingDist, inpCorrectFar, inpCorrectNear, inpCorrectObj]) {
        const v = Number(el.value);
        if (Number.isFinite(v)) el.value = nextUnit === 'm' ? (v * factor).toFixed(2) : String(Math.round(v * factor));
      }
      store.dispatch({ type: 'SET_PATCH', patch: { distanceUnit: nextUnit } });
    }
  });
});

const solveFarNow = () => {
  const raw = Number(inpFarPoint.value);
  const F_m = store.getState().distanceUnit === 'cm' ? raw / 100 : raw;
  store.dispatch({ type: 'SOLVE_DISTANCE_FROM_FAR_POINT', F_m, R_m: 'infinity' });
};
btnSolveDistance.addEventListener('click', solveFarNow);
inpFarPoint.addEventListener('input', () => {
  const raw = Number(inpFarPoint.value);
  if (Number.isFinite(raw) && raw >= 8) solveFarNow();
});

document.querySelectorAll<HTMLButtonElement>('[data-near-basis]').forEach((b) => {
  b.addEventListener('click', () => {
    store.dispatch({
      type: 'SET_PATCH',
      patch: { nearPointBasis: b.dataset.nearBasis as 'uncorrected' | 'distance_corrected' },
    });
  });
});
inpDistPowerAdd.addEventListener('input', () => {
  const val = Number(inpDistPowerAdd.value);
  if (Number.isFinite(val)) store.dispatch({ type: 'SET_PATCH', patch: { distancePowerForAdd_D: val } });
});

const solveNearNow = () => {
  const u = store.getState().distanceUnit;
  const N_m = u === 'cm' ? Number(inpNearPoint.value) / 100 : Number(inpNearPoint.value);
  const R_m = u === 'cm' ? Number(inpReadingDist.value) / 100 : Number(inpReadingDist.value);
  store.dispatch({ type: 'SOLVE_READING_FROM_NEAR_POINT', N_m, R_m });
};
btnSolveReading.addEventListener('click', solveNearNow);
inpNearPoint.addEventListener('input', () => {
  if (Number(inpNearPoint.value) >= 12) solveNearNow();
});
inpReadingDist.addEventListener('input', () => {
  if (Number(inpReadingDist.value) >= 15) solveNearNow();
});
selEyePreset.addEventListener('change', () => {
  store.dispatch({ type: 'SET_EYE_PRESET', preset: selEyePreset.value });
});

// Delegated Class XII Refraction Accordion controls
const handleRefractClick = (ev: Event) => {
  const t = ev.target as HTMLElement | null;
  if (!t) return;
  const snell = t.closest<HTMLElement>('[data-snell-preset]');
  if (snell) {
    const id = snell.dataset.snellPreset;
    if (id === 'air-cornea') store.dispatch({ type: 'SET_PATCH', patch: { snellN1: 1.0, snellN2: 1.376, snellAngle_deg: 35 } });
    if (id === 'water-cornea') store.dispatch({ type: 'SET_PATCH', patch: { snellN1: 1.333, snellN2: 1.376, snellAngle_deg: 35 } });
    if (id === 'glass-air') store.dispatch({ type: 'SET_PATCH', patch: { snellN1: 1.52, snellN2: 1.0, snellAngle_deg: 50 } });
    return;
  }
  const med = t.closest<HTMLElement>('[data-cornea-medium]');
  if (med) {
    store.dispatch({ type: 'SET_PATCH', patch: { corneaMedium: med.dataset.corneaMedium as 'air' | 'water' | 'airMask' } });
  }
};
refractionBenchHost.addEventListener('click', handleRefractClick);
refractionBenchHost.addEventListener('input', (ev) => {
  const el = ev.target as HTMLInputElement | null;
  if (!el || !el.dataset.bind) return;
  const key = el.dataset.bind as keyof OculisState;
  let val = Number(el.value);
  if ((key === 'lensmakerR1_m' || key === 'lensmakerR2_m') && Math.abs(val) < 0.04) {
    val = val >= 0 ? 0.05 : -0.05;
  }
  store.dispatch({ type: 'SET_PATCH', patch: { [key]: val } as Partial<OculisState> });
});

// 04. Correct (Synchronised 4-View & Scenarios)
document.querySelectorAll<HTMLButtonElement>('[data-multiview]').forEach((b) => {
  b.addEventListener('click', () => {
    store.dispatch({ type: 'SET_PATCH', patch: { multiViewLayout: b.dataset.multiview as MultiViewLayout } });
    dirtyCorrectScenes = true;
    dirtyQuadRayCanvas = true;
    scheduler.wake();
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-scenario]').forEach((b) => {
  b.addEventListener('click', () => {
    store.dispatch({ type: 'APPLY_SCENARIO', scenario: b.dataset.scenario as CorrectionScenario });
  });
});

chkCorrectLens.addEventListener('change', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { lensInserted: chkCorrectLens.checked }, recordUndo: true });
});
chkSplitBeforeAfter.addEventListener('change', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { compareBeforeAfter: chkSplitBeforeAfter.checked } });
});
chkCataractScatter.addEventListener('change', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { cataractScatter: chkCataractScatter.checked } });
});

// Direct prescription & object bar in #correct (Section 09)
inpCorrectFar.addEventListener('input', () => {
  const raw = Number(inpCorrectFar.value);
  const u = store.getState().distanceUnit;
  const F_m = u === 'cm' ? raw / 100 : raw;
  if (Number.isFinite(F_m) && F_m >= 0.08) {
    store.dispatch({ type: 'SOLVE_DISTANCE_FROM_FAR_POINT', F_m, R_m: store.getState().targetDistance_m });
  }
});
inpCorrectNear.addEventListener('input', () => {
  const raw = Number(inpCorrectNear.value);
  const u = store.getState().distanceUnit;
  const N_m = u === 'cm' ? raw / 100 : raw;
  const curR = store.getState().targetDistance_m;
  const R_m = curR === 'infinity' ? 0.25 : curR;
  if (Number.isFinite(N_m) && N_m >= 0.12) {
    store.dispatch({ type: 'SOLVE_READING_FROM_NEAR_POINT', N_m, R_m });
  }
});
inpCorrectObj.addEventListener('input', () => {
  const raw = Number(inpCorrectObj.value);
  const u = store.getState().distanceUnit;
  const R_m = u === 'cm' ? raw / 100 : raw;
  if (Number.isFinite(R_m) && R_m >= 0.15) {
    store.dispatch({
      type: 'SET_PATCH',
      patch: { targetDistance_m: R_m, primaryTarget: R_m <= 0.8 ? 'near' : 'far' },
    });
  }
});
btnCorrectInf.addEventListener('click', () => {
  store.dispatch({
    type: 'SET_PATCH',
    patch: { targetDistance_m: 'infinity', primaryTarget: 'far' },
    recordUndo: true,
  });
});
rngCorrectPower.addEventListener('input', () => {
  store.dispatch({
    type: 'SET_PATCH',
    patch: { trialPower_D: Number(rngCorrectPower.value), lensInserted: true },
  });
});
benchSceneCanvas.addEventListener('click', (ev) => {
  const rect = benchSceneCanvas.getBoundingClientRect();
  const nx = (ev.clientX - rect.left) / Math.max(1, rect.width);
  const ny = (ev.clientY - rect.top) / Math.max(1, rect.height);
  const hit = benchScene.hitTest(nx, ny);
  store.dispatch({
    type: 'SET_PATCH',
    patch: { primaryTarget: hit, targetDistance_m: hit === 'near' ? 0.25 : 'infinity' },
    recordUndo: true,
  });
});

// 05. Retina Microscopic Journey, Fundus Pins, Wavelength & Adaptation
document.querySelectorAll<HTMLButtonElement>('[data-retina-zoom]').forEach((b) => {
  b.addEventListener('click', () => {
    store.dispatch({
      type: 'SET_PATCH',
      patch: { retinaZoomStage: b.dataset.retinaZoom as RetinaZoomStage },
    });
    dirtyMosaicCanvas = true;
    scheduler.wake();
  });
});

fundusPins.addEventListener('click', (ev) => {
  const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-fundus-pin]');
  if (!btn) return;
  const lm = FUNDUS_LANDMARKS.find((item) => item.id === btn.dataset.fundusPin);
  if (!lm) return;
  fundusPins.querySelectorAll('.fundus-pin').forEach((p) => p.classList.toggle('is-active', p === btn));
  fundusLandmarkDesc.textContent = `Anatomical illustration · ${lm.label}: ${lm.note}`;
});

document.querySelectorAll<HTMLButtonElement>('[data-retina-region]').forEach((b) => {
  b.addEventListener('click', () => {
    store.dispatch({
      type: 'SET_PATCH',
      patch: { retinaRegion: b.dataset.retinaRegion as RetinaRegion },
    });
  });
});
chkRelativeResponse.addEventListener('change', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { showRelativeResponse: chkRelativeResponse.checked } });
});
rngWavelength.addEventListener('input', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { wavelength_nm: Number(rngWavelength.value) } });
});
rngEnergy.addEventListener('input', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { radiantEnergy: Number(rngEnergy.value) } });
});

document.querySelectorAll<HTMLButtonElement>('[data-adapt-dir]').forEach((b) => {
  b.addEventListener('click', () => {
    store.dispatch({
      type: 'SET_PATCH',
      patch: {
        adaptationDirection: b.dataset.adaptDir as 'bright_to_dark' | 'dark_to_bright',
        adaptationTimeMin: 0,
        adaptationPlaying: false,
      },
    });
  });
});
btnAdaptPlay.addEventListener('click', () => {
  const s = store.getState();
  const startT = s.adaptationTimeMin >= 39.5 ? 0 : s.adaptationTimeMin;
  store.dispatch({
    type: 'SET_PATCH',
    patch: { adaptationTimeMin: startT, adaptationPlaying: !s.adaptationPlaying },
  });
  scheduler.wake();
});
rngAdaptMin.addEventListener('input', () => {
  store.dispatch({
    type: 'SET_PATCH',
    patch: { adaptationTimeMin: Number(rngAdaptMin.value), adaptationPlaying: false },
  });
});

// 06. Perception & CVD
document.querySelectorAll<HTMLButtonElement>('[data-hemifield]').forEach((b) => {
  b.addEventListener('click', () => {
    store.dispatch({
      type: 'SET_PATCH',
      patch: { activeHemifield: b.dataset.hemifield as 'both' | 'left' | 'right' },
    });
  });
});
btnTracePlay.addEventListener('click', () => {
  const s = store.getState();
  const startP = s.traceProgress >= 0.99 ? 0 : s.traceProgress;
  store.dispatch({ type: 'SET_PATCH', patch: { traceProgress: startP, tracePlaying: !s.tracePlaying } });
  scheduler.wake();
});
btnTraceReset.addEventListener('click', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { traceProgress: 0, tracePlaying: false } });
});
rngTrace.addEventListener('input', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { traceProgress: Number(rngTrace.value), tracePlaying: false } });
});

document.querySelectorAll<HTMLButtonElement>('[data-cvd-type]').forEach((b) => {
  b.addEventListener('click', () => {
    store.dispatch({ type: 'SET_PATCH', patch: { cvdType: b.dataset.cvdType as CvdType } });
  });
});
rngCvdSev.addEventListener('input', () => {
  store.dispatch({ type: 'SET_PATCH', patch: { cvdSeverity: Number(rngCvdSev.value) } });
});
document.querySelectorAll<HTMLButtonElement>('[data-regime]').forEach((b) => {
  b.addEventListener('click', () => {
    store.dispatch({ type: 'SET_PATCH', patch: { illuminationRegime: b.dataset.regime as IlluminationRegime } });
  });
});

// Credits Dialog
document.getElementById('btn-open-credits')?.addEventListener('click', () => dialogCredits.showModal());
document.querySelectorAll<HTMLButtonElement>('[data-close-dialog]').forEach((btn) => {
  btn.addEventListener('click', () => {
    (document.getElementById(btn.dataset.closeDialog!) as HTMLDialogElement | null)?.close();
  });
});

window.addEventListener('resize', () => {
  heroPetals.handleResize();
  dissectStage.handleResize();
  dirtyBenchCanvas = true;
  dirtyQuadRayCanvas = true;
  dirtyCorrectScenes = true;
  dirtyCvdScene = true;
  dirtyMosaicCanvas = true;
  scheduler.wake();
  eyeStage3D?.handleResize();
});

// ============================================================================
// Deterministic QA & Telemetry Hooks (`?screenshot=1`, `?p=`, `window.__OCULIS_DEBUG__`)
// ============================================================================

declare global {
  interface Window {
    __OCULIS_DEBUG__?: {
      getState: () => OculisState;
      getSnapshot: () => DerivedOpticalSnapshot;
      dispatch: typeof store.dispatch;
      getRendererStats: () => ReturnType<EyeStage3D['getRendererStats']>;
      scrollToSection: (id: string) => void;
    };
  }
}

window.__OCULIS_DEBUG__ = {
  getState: () => store.getState(),
  getSnapshot: () => store.getSnapshot(),
  dispatch: (action) => store.dispatch(action),
  getRendererStats: () =>
    eyeStage3D
      ? eyeStage3D.getRendererStats()
      : { webglAvailable: true, rendererString: 'lazy-unmounted', drawCalls: 0, triangles: 0, geometries: 0, textures: 0 },
  scrollToSection: (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'instant' as ScrollBehavior });
    handleScroll();
  },
};

const initS = store.getState();
if (initS.guidedProgress > 0) {
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  window.scrollTo(0, Math.round(maxScroll * initS.guidedProgress));
  handleScroll();
}

async function markReady(): Promise<void> {
  try {
    if (document.fonts?.ready) await document.fonts.ready;
  } catch {
    // ignore
  }
  opticalBench.render(store.getState(), store.getSnapshot());
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  document.body.dataset.ready = '1';
  if (store.getState().screenshotMode) {
    document.body.id = 'screenshot-ready';
  }
}

if (heroGlobeImg.complete && heroGlobeImg.naturalWidth > 0) {
  void markReady();
} else {
  const done = () => void markReady();
  heroGlobeImg.addEventListener('load', done, { once: true });
  heroGlobeImg.addEventListener('error', done, { once: true });
  setTimeout(done, 2500);
}
