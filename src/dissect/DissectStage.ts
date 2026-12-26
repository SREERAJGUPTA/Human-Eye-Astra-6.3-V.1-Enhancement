/**
 * Signature Choreographed Photorealistic Anatomical Dissection Stage (`src/dissect/DissectStage.ts`)
 *
 * Implements Sections 06, 07, 19, and 20:
 * - Uses ALL real photorealistic RGBA WebP anatomical cutouts (`05 globe` intact specimen at 0%,
 *   `07 cornea`, `08 irisRing`, `09 ciliaryZonules`, `10 lens` with recovered translucency,
 *   `11 retina` pose-matched 3/4 cup, `12 choroid`, `13 sclera`, `14 opticNerve`) plus `02 section`.
 * - Registers each cutout by its measured visible anatomical bounding box (`visibleBounds.cx, cy, hNorm`)
 *   rather than rectangular image midpoint so parts nest concentrically along ONE shared optical axis!
 * - 4-phase Apple product-launch disassembly choreography:
 *   0% intact globe -> 0..25% anterior cornea/iris/lens emergence -> 25..65% posterior cup separation ->
 *   65..100% full museum gallery explosion with champagne-gold hairline leaders & staggered callouts.
 * - Unifies ALL 11 interaction methods (native scroll, direct pointer/touch drag, horizontal slider,
 *   Assemble, Explode, Play, Reverse, Pause, alpha-aware click, double-click/tap inspection, Return)
 *   on ONE shared `explodedSeparation` with frame-rate-independent critical damping and instant drag tracking.
 */

import assetsManifest from '../data/assets.json';
import { scheduler } from '../core/loop.js';
import {
  store,
  type AnatomyPartId,
  type DerivedOpticalSnapshot,
  type OculisState,
} from '../core/state.js';
import { ANATOMY_MAP } from '../ui/anatomyCopy.js';
import { CORNEA_MEDIUM_PRESETS, solveSingleSphericalSurface } from '../science/index.js';

function assetUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.replace(/\/$/, '')}/${relPath}`;
}

interface PartSpec {
  readonly id: AnatomyPartId;
  readonly assetKey: keyof typeof assetsManifest.assets;
  /** Visual height as fraction of assembled reference globe height (calibrated to anatomical scale). */
  readonly heightScale: number;
  /** Assembled horizontal offset along optical axis (fraction of stage reference radius R). */
  readonly assembledX: number;
  /** Fully exploded horizontal offset along optical axis (fraction of stage width, [-0.44 .. +0.44]). */
  readonly explodedX: number;
  /** Subtle vertical offset at full explosion (0 = pure optical axis). */
  readonly explodedY: number;
  /** Separation phase window [startP, endP] for progressive front-to-back choreography (Section 19). */
  readonly phaseWindow: [number, number];
  /** Front-to-back CSS z-index (cornea anterior on left -> posterior nerve on right; three-quarter view faces front-left!). */
  readonly zIndex: number;
  /** Staggered callout slot ('top' | 'bottom') and tier so leader lines and labels NEVER collide! */
  readonly calloutSide: 'top' | 'bottom';
  readonly shortRole: string;
}

/**
 * Calibrated front-to-back three-quarter optical-axis choreography matching `06 exploded-reference.png`
 * and `EXPLODED.md` anatomical rules:
 * Because the camera views from anterior-left three-quarter angle:
 * - Anterior structures (`cornea` -> `iris` -> `lens` inside `ciliary`) sit in front (`higher zIndex`)
 * - Posterior cups (`retina` internal to `choroid` internal to `sclera` -> `opticNerve`) nest cleanly behind (`lower zIndex`)
 *   while remaining visible inside each outer open cup rim!
 */
const PART_SPECS: readonly PartSpec[] = [
  {
    id: 'cornea',
    assetKey: 'cornea',
    heightScale: 0.54,
    assembledX: -0.34,
    explodedX: -0.43,
    explodedY: 0,
    phaseWindow: [0.04, 0.55],
    zIndex: 28,
    calloutSide: 'bottom',
    shortRole: '+43 D fixed clear dome',
  },
  {
    id: 'iris',
    assetKey: 'irisRing',
    heightScale: 0.53,
    assembledX: -0.27,
    explodedX: -0.316,
    explodedY: 0,
    phaseWindow: [0.08, 0.62],
    zIndex: 26,
    calloutSide: 'top',
    shortRole: 'Variable pupil aperture',
  },
  {
    id: 'lens',
    assetKey: 'lens',
    heightScale: 0.37,
    assembledX: -0.20,
    explodedX: -0.165,
    explodedY: 0,
    phaseWindow: [0.14, 0.72],
    zIndex: 25,
    calloutSide: 'bottom',
    shortRole: 'Flexible focusing optic',
  },
  {
    id: 'ciliary',
    assetKey: 'ciliaryZonules',
    heightScale: 0.63,
    assembledX: -0.19,
    explodedX: -0.155,
    explodedY: 0,
    phaseWindow: [0.14, 0.72],
    zIndex: 24,
    calloutSide: 'top',
    shortRole: 'Muscle ring & zonules',
  },
  {
    id: 'retina',
    assetKey: 'retina',
    heightScale: 0.72,
    assembledX: 0.03,
    explodedX: .013,
    explodedY: 0,
    phaseWindow: [0.24, 0.86],
    zIndex: 22,
    calloutSide: 'bottom',
    shortRole: 'Inner neural receptor cup',
  },
  {
    id: 'choroid',
    assetKey: 'choroid',
    heightScale: 0.81,
    assembledX: 0.05,
    explodedX: .177,
    explodedY: 0,
    phaseWindow: [0.28, 0.92],
    zIndex: 20,
    calloutSide: 'top',
    shortRole: 'Pigmented vascular coat',
  },
  {
    id: 'sclera',
    assetKey: 'sclera',
    heightScale: 0.94,
    assembledX: 0.06,
    explodedX: .355,
    explodedY: 0,
    phaseWindow: [0.30, 0.96],
    zIndex: 18,
    calloutSide: 'bottom',
    shortRole: 'Protective collagen shell',
  },
  {
    id: 'opticNerve',
    assetKey: 'opticNerve',
    heightScale: 0.25,
    assembledX: 0.36,
    explodedX: 0.455,
    explodedY: 0,
    phaseWindow: [0.34, 1.0],
    zIndex: 16,
    calloutSide: 'top',
    shortRole: 'Signals to the brain',
  },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

interface PartDomNode {
  readonly spec: PartSpec;
  readonly wrap: HTMLDivElement;
  readonly img: HTMLImageElement;
  readonly callout: HTMLButtonElement;
  readonly leader: HTMLDivElement;
  alphaMask: Uint8Array | null;
  maskW: number;
  maskH: number;
  baseImgW: number;
  baseImgH: number;
  lastWrapTransform: string;
  lastImgTransform: string;
  lastOpacity: string;
}

export class DissectStage {
  private host: HTMLElement;
  private inspectorHost: HTMLElement;
  private stageViewport!: HTMLDivElement;
  private shadowEl!: HTMLDivElement;
  private intactGlobeWrap!: HTMLDivElement;
  private intactGlobeImg!: HTMLImageElement;
  private sectionWrap!: HTMLDivElement;
  private sectionImg!: HTMLImageElement;
  private partsLayer!: HTMLDivElement;
  private stageBeatLabel!: HTMLElement;

  private nodes: PartDomNode[] = [];
  private currentP = 0;
  private lastSelection: AnatomyPartId | null = null;
  private returnTimer = 0;
  private resizeObserver: ResizeObserver;
  private targetP = 0;
  private cachedVw = 0;
  private cachedVh = 0;
  private isDraggingStage = false;
  private dragStartX = 0;
  private dragStartP = 0;
  private dragMoved = false;
  private visible = true;

  // Interactive mini-experiment local sliders inside Component Inspection (Section 20)
  private inspectIrisLum = 0.55;
  private inspectLensDistM = 1.2;

  private io: IntersectionObserver | null = null;
  private unregister: (() => void) | null = null;

  constructor(host: HTMLElement, inspectorHost: HTMLElement) {
    this.host = host;
    this.inspectorHost = inspectorHost;
    this.buildDom();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.stageViewport);
    this.bindStageInteractions();
    this.bindInspectorInteractions();

    if (typeof IntersectionObserver !== 'undefined') {
      this.io = new IntersectionObserver(
        (entries) => {
          this.visible = Boolean(entries[0]?.isIntersecting);
          if (this.visible) scheduler.wake();
        },
        { threshold: 0.01 },
      );
      this.io.observe(this.host);
    }

    this.unregister = scheduler.register({
      id: 'photoreal-dissect-stage',
      isActive: () => {
        const s = store.getState();
        const needsPlay = s.explosionPlayDir !== 0;
        const needsDamp = Math.abs(this.targetP - this.currentP) > 0.0004;
        return this.visible && (needsPlay || needsDamp);
      },
      tick: (dt_s) => this.tick(dt_s),
    });

    this.syncState(store.getState(), store.getSnapshot(), true);
  }

  private getBestPath(key: keyof typeof assetsManifest.assets, preferLarge = true): string {
    const entry = assetsManifest.assets[key];
    const list = Object.values(entry.derivatives);
    const chosen = preferLarge ? list[list.length - 1] : list[0];
    return assetUrl(chosen.path);
  }

  private buildDom(): void {
    this.host.innerHTML = `
      <div class="dissect-viewport" id="dissect-viewport" tabindex="0" role="region" aria-label="Interactive photorealistic human eye dissection stage. Drag left or right to separate structures, or click any component to inspect.">
        <div class="dissect-axis-line" aria-hidden="true"></div>
        <div class="dissect-contact-shadow" id="dissect-shadow" aria-hidden="true"></div>

        <!-- 0% Intact Photorealistic Globe Specimen -->
        <div class="dissect-intact-wrap" id="dissect-intact-wrap">
          <img id="dissect-intact-img" class="dissect-intact-img" alt="Photorealistic intact right human eye specimen" draggable="false" />
        </div>

        <!-- Coordinated Horizontal Anatomical Section Plate (02 section.png) -->
        <div class="dissect-section-wrap" id="dissect-section-wrap" hidden>
          <img id="dissect-section-img" class="dissect-section-img" alt="Photorealistic horizontal anatomical section of the human eye" draggable="false" />
          <div class="section-hotspots" aria-label="Horizontal section landmarks">
            <button type="button" class="section-pin" style="left:16%; top:56%;" data-part-select="cornea">Cornea</button>
            <button type="button" class="section-pin" style="left:23%; top:34%;" data-part-select="iris">Iris</button>
            <button type="button" class="section-pin" style="left:31%; top:44%;" data-part-select="lens">Crystalline lens</button>
            <button type="button" class="section-pin" style="left:29%; top:21%;" data-part-select="ciliary">Ciliary body &amp; zonules</button>
            <button type="button" class="section-pin" style="left:65%; top:76%;" data-part-select="retina">Retina</button>
            <button type="button" class="section-pin" style="left:72%; top:19%;" data-part-select="choroid">Choroid</button>
            <button type="button" class="section-pin" style="left:55%; top:91%;" data-part-select="sclera">Sclera</button>
            <button type="button" class="section-pin" style="left:85%; top:36%;" data-part-select="opticNerve">Optic nerve</button>
          </div>
        </div>

        <!-- 8 Photorealistic Layered RGBA Cutouts -->
        <div class="dissect-parts-layer" id="dissect-parts-layer"></div>

        <!-- Subtle bottom narrative stage cue -->
        <div class="dissect-stage-caption">
          <span id="dissect-beat-label">Intact human eye · drag horizontally, scroll, or move the separation slider to dissect</span>
        </div>
      </div>
    `;

    this.stageViewport = this.host.querySelector('#dissect-viewport') as HTMLDivElement;
    this.shadowEl = this.host.querySelector('#dissect-shadow') as HTMLDivElement;
    this.intactGlobeWrap = this.host.querySelector('#dissect-intact-wrap') as HTMLDivElement;
    this.intactGlobeImg = this.host.querySelector('#dissect-intact-img') as HTMLImageElement;
    this.sectionWrap = this.host.querySelector('#dissect-section-wrap') as HTMLDivElement;
    this.sectionImg = this.host.querySelector('#dissect-section-img') as HTMLImageElement;
    this.partsLayer = this.host.querySelector('#dissect-parts-layer') as HTMLDivElement;
    this.stageBeatLabel = this.host.querySelector('#dissect-beat-label') as HTMLElement;

    this.intactGlobeImg.src = this.getBestPath('globe', true);
    for (const pin of this.sectionWrap.querySelectorAll<HTMLElement>('.section-pin')) {
      const x = parseFloat(pin.style.left);
      const y = parseFloat(pin.style.top);
      const above = y < 40;
      pin.classList.add(above ? 'pin-above' : 'pin-below');
      pin.style.setProperty('--rise', (above ? y : 100 - y) + '%');
      pin.classList.add(x < 50 ? 'pin-left' : 'pin-right');
      pin.style.setProperty('--reach', (x < 50 ? x : 100 - x) + '%');
      pin.innerHTML = '<span>' + pin.textContent + '</span>';
    }
    this.sectionImg.src = this.getBestPath('section', true);

    for (const spec of PART_SPECS) {
      const copy = ANATOMY_MAP[spec.id];
      const wrap = document.createElement('div');
      wrap.className = `dissect-part dissect-part-${spec.id}`;
      wrap.style.zIndex = String(spec.zIndex);
      wrap.dataset.partId = spec.id;

      const img = document.createElement('img');
      img.className = 'dissect-part-img';
      img.alt = copy.name;
      img.draggable = false;
      img.src = this.getBestPath(spec.assetKey, true);

      const leader = document.createElement('div');
      leader.className = `dissect-leader leader-${spec.calloutSide}`;
      leader.setAttribute('aria-hidden', 'true');

      const callout = document.createElement('button');
      callout.type = 'button';
      callout.className = `dissect-callout callout-${spec.calloutSide}`;
      const label = spec.id === 'ciliary' ? 'Ciliary body' : copy.name;
      callout.setAttribute('aria-label', copy.name);
      callout.dataset.partSelect = spec.id;
      callout.innerHTML = `
        <strong class="callout-title">${label}</strong>
        <span class="callout-role">${spec.shortRole}</span>
      `;

      wrap.append(img, leader, callout);
      this.partsLayer.appendChild(wrap);

      const node: PartDomNode = {
        spec,
        wrap,
        img,
        callout,
        leader,
        alphaMask: null,
        maskW: 128,
        maskH: 128,
        baseImgW: 0,
        baseImgH: 0,
        lastWrapTransform: '',
        lastImgTransform: '',
        lastOpacity: '',
      };
      this.nodes.push(node);

      // Build lightweight 128x128 offscreen alpha hitmap once loaded so clicks pass through transparent pixels!
      img.addEventListener(
        'load',
        () => {
          this.buildAlphaHitmap(node);
          this.layoutAtProgress(this.currentP, store.getState());
        },
        { once: true },
      );
    }
  }

  private buildAlphaHitmap(node: PartDomNode): void {
    try {
      const c = document.createElement('canvas');
      c.width = node.maskW;
      c.height = node.maskH;
      const ctx = c.getContext('2d');
      if (!ctx || node.img.naturalWidth === 0) return;
      ctx.drawImage(node.img, 0, 0, node.maskW, node.maskH);
      const d = ctx.getImageData(0, 0, node.maskW, node.maskH).data;
      const mask = new Uint8Array(node.maskW * node.maskH);
      for (let i = 0; i < mask.length; i++) {
        mask[i] = d[i * 4 + 3];
      }
      node.alphaMask = mask;
    } catch {
      node.alphaMask = null;
    }
  }

  /**
   * Alpha-aware front-to-back hit test across all 8 cutouts (Section 06):
   * Tests cutouts in descending zIndex order and only hits where alpha >= 32!
   */
  private hitTestAlpha(clientX: number, clientY: number): AnatomyPartId | null {
    const selected = store.getState().selectedPart;
    const sorted = this.nodes.filter(n => !selected || n.spec.id === selected).sort((a, b) => b.spec.zIndex - a.spec.zIndex);
    for (const node of sorted) {
      const rect = node.img.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) continue;
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
        continue;
      }
      const u = (clientX - rect.left) / rect.width;
      const v = (clientY - rect.top) / rect.height;
      if (node.alphaMask) {
        const mx = Math.min(node.maskW - 1, Math.max(0, Math.floor(u * node.maskW)));
        const my = Math.min(node.maskH - 1, Math.max(0, Math.floor(v * node.maskH)));
        if (node.alphaMask[my * node.maskW + mx] >= 32) {
          return node.spec.id;
        }
      } else {
        return node.spec.id;
      }
    }
    return null;
  }

  private bindStageInteractions(): void {
    // Direct horizontal dragging across the stage to assemble/disassemble smoothly (1:1 immediate tracking!)
    this.stageViewport.addEventListener('pointerdown', (ev) => {
      const target = ev.target as HTMLElement;
      if (target.closest('button')) return;
      const s = store.getState();
      if (s.dissectViewMode !== 'layered') return;

      this.stageViewport.classList.remove('is-returning');
      this.isDraggingStage = true;
      this.dragMoved = false;
      this.dragStartX = ev.clientX;
      this.dragStartP = this.currentP;
      this.stageViewport.setPointerCapture(ev.pointerId);
      // Pause auto-play immediately from current exact position on touch/grab (Section 19)
      if (s.explosionPlayDir !== 0) {
        store.dispatch({ type: 'SET_PATCH', patch: { explosionPlayDir: 0, explodedSeparation: this.currentP } });
      }
    });

    this.stageViewport.addEventListener('pointermove', (ev) => {
      if (!this.isDraggingStage) return;
      const dx = ev.clientX - this.dragStartX;
      if (Math.abs(dx) > 5) this.dragMoved = true;
      if (!this.dragMoved) return;

      const stageW = Math.max(280, this.stageViewport.clientWidth * 0.58);
      const nextP = Math.max(0, Math.min(1, this.dragStartP + dx / stageW));
      this.currentP = nextP;
      this.targetP = nextP;
      store.dispatch({
        type: 'SET_PATCH',
        patch: { explodedSeparation: nextP, explosionPlayDir: 0 },
      });
      this.layoutAtProgress(nextP, store.getState());
    });

    const endDrag = (ev: PointerEvent) => {
      if (!this.isDraggingStage) return;
      this.isDraggingStage = false;
      if (!this.dragMoved) {
        // Treat stationary tap/click as alpha-aware anatomical selection!
        if (this.currentP < 0.14 && !store.getState().selectedPart) {
          // Clicking intact globe gently opens early separation or selects anterior structure
          const rect = this.intactGlobeImg.getBoundingClientRect();
          if (ev.clientX < rect.left + rect.width * .12 || ev.clientX > rect.left + rect.width * .89
              || Math.abs(ev.clientY - rect.top - rect.height / 2) > rect.height * .315) return;
          const u = (ev.clientX - rect.left) / Math.max(1, rect.width);
          const part: AnatomyPartId = u < 0.17 ? 'cornea' : u < 0.34 ? 'iris' : u > 0.80 ? 'opticNerve' : 'sclera';
          store.dispatch({ type: 'SELECT_ANATOMY_PART', part });
        } else {
          const hit = this.hitTestAlpha(ev.clientX, ev.clientY);
          if (hit) {
            const curSel = store.getState().selectedPart;
            store.dispatch({ type: 'SELECT_ANATOMY_PART', part: curSel === hit ? null : hit });
          } else if (store.getState().selectedPart !== null) {
            store.dispatch({ type: 'SELECT_ANATOMY_PART', part: null });
          }
        }
      }
    };

    this.stageViewport.addEventListener('pointerup', endDrag);
    this.stageViewport.addEventListener('pointercancel', () => {
      this.isDraggingStage = false;
    });

    // Double-click / double-tap opens focused inspection immediately even from 0%
    this.stageViewport.addEventListener('dblclick', (ev) => {
      const hit = this.hitTestAlpha(ev.clientX, ev.clientY);
      if (hit) {
        store.dispatch({ type: 'SELECT_ANATOMY_PART', part: hit });
      }
    });

    // Keyboard arrow control on focused stage
    this.stageViewport.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        const delta = ev.key === 'ArrowRight' ? 0.06 : -0.06;
        const next = Math.max(0, Math.min(1, store.getState().explodedSeparation + delta));
        store.dispatch({ type: 'SET_PATCH', patch: { explodedSeparation: next, explosionPlayDir: 0 } });
      } else if (ev.key === 'Escape' && store.getState().selectedPart !== null) {
        store.dispatch({ type: 'SELECT_ANATOMY_PART', part: null });
      }
    });

    // Callout & section pin clicks
    this.host.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-part-select]');
      if (!btn) return;
      const part = btn.dataset.partSelect as AnatomyPartId;
      const cur = store.getState().selectedPart;
      store.dispatch({ type: 'SELECT_ANATOMY_PART', part: cur === part ? null : part });
    });
  }

  private bindInspectorInteractions(): void {
    this.inspectorHost.addEventListener('click', (ev) => {
      const t = ev.target as HTMLElement | null;
      if (!t) return;
      if (t.closest('[data-close-inspect]')) {
        store.dispatch({ type: 'SELECT_ANATOMY_PART', part: null });
        return;
      }
      const medBtn = t.closest<HTMLElement>('[data-inspect-cornea]');
      if (medBtn) {
        store.dispatch({
          type: 'SET_PATCH',
          patch: { inspectCorneaMedium: medBtn.dataset.inspectCornea as 'air' | 'water' | 'airMask' },
        });
        return;
      }
      const cilBtn = t.closest<HTMLElement>('[data-inspect-ciliary]');
      if (cilBtn) {
        const st = cilBtn.dataset.inspectCiliary as 'relaxed' | 'contracted';
        store.dispatch({
          type: 'SET_PATCH',
          patch: {
            inspectCiliaryState: st,
            accommodationMode: 'manual',
            manualA_D: st === 'contracted' ? 5.6 : 0,
          },
        });
        return;
      }
      const jumpBtn = t.closest<HTMLElement>('[data-inspect-jump]');
      if (jumpBtn) {
        const dest = jumpBtn.dataset.inspectJump!;
        if (dest === 'fundus' || dest === 'tissue' || dest === 'receptors') {
          store.dispatch({
            type: 'SET_PATCH',
            patch: { retinaZoomStage: dest as 'fundus' | 'tissue' | 'receptors' },
          });
          document.getElementById('retina')?.scrollIntoView({ behavior: store.getState().reducedMotion ? 'auto' : 'smooth' });
        } else if (dest === 'blindspot') {
          document.getElementById('disc-blindspot')?.scrollIntoView({ behavior: store.getState().reducedMotion ? 'auto' : 'smooth' });
        } else if (dest === 'studio') {
          document.getElementById('focus')?.scrollIntoView({ behavior: store.getState().reducedMotion ? 'auto' : 'smooth' });
        }
      }
    });

    this.inspectorHost.addEventListener('input', (ev) => {
      const el = ev.target as HTMLInputElement | null;
      if (!el) return;
      if (el.id === 'rng-inspect-iris') {
        this.inspectIrisLum = Number(el.value);
        const pupMm = 6.8 - this.inspectIrisLum * 4.6;
        store.dispatch({ type: 'SET_PATCH', patch: { pupil_m: pupMm / 1000 } });
      } else if (el.id === 'rng-inspect-lens') {
        this.inspectLensDistM = Number(el.value);
        store.dispatch({
          type: 'SET_PATCH',
          patch: { targetDistance_m: this.inspectLensDistM, accommodationMode: 'auto' },
        });
      }
    });
  }

  private tick(dt_s: number): boolean {
    const s = store.getState();
    let changed = false;

    if (s.explosionPlayDir !== 0) {
      // Smooth 4.6-second full museum disassembly sweep, interruptible at any point!
      const step = (dt_s / 4.6) * s.explosionPlayDir;
      const next = Math.max(0, Math.min(1, s.explodedSeparation + step));
      const done = (s.explosionPlayDir > 0 && next >= 1) || (s.explosionPlayDir < 0 && next <= 0);
      store.dispatch({
        type: 'SET_PATCH',
        patch: { explodedSeparation: next, explosionPlayDir: done ? 0 : s.explosionPlayDir },
      });
      this.targetP = next;
      changed = true;
    }

    if (s.reducedMotion || this.isDraggingStage) {
      if (Math.abs(this.currentP - this.targetP) > 1e-5) {
        this.currentP = this.targetP;
        this.layoutAtProgress(this.currentP, s);
        changed = true;
      }
    } else {
      const diff = this.targetP - this.currentP;
      if (Math.abs(diff) > 0.0004) {
        const k = 1 - Math.exp(-dt_s * 12);
        this.currentP += diff * k;
        this.layoutAtProgress(this.currentP, s);
        changed = true;
      } else if (diff !== 0) {
        this.currentP = this.targetP;
        this.layoutAtProgress(this.currentP, s);
        changed = true;
      }
    }

    return changed;
  }

  syncState(state: OculisState, snapshot: DerivedOpticalSnapshot, immediate = false): void {
    if (state.selectedPart !== this.lastSelection) {
      clearTimeout(this.returnTimer);
      const classes = this.stageViewport.classList;
      classes.toggle('is-inspecting', !!state.selectedPart);
      classes.toggle('is-returning', !state.selectedPart);
      if (!state.selectedPart) {
        this.returnTimer = window.setTimeout(() => classes.remove('is-returning'), 500);
      }
      this.lastSelection = state.selectedPart;
    }
    this.targetP = state.explodedSeparation;
    if (immediate || state.reducedMotion || state.screenshotMode) {
      this.currentP = this.targetP;
    }

    const isLayered = state.dissectViewMode === 'layered';
    const isSection = state.dissectViewMode === 'section';
    this.stageViewport.classList.toggle('section-mode', isSection);
    this.intactGlobeWrap.hidden = !isLayered;
    this.partsLayer.hidden = !isLayered;
    this.sectionWrap.hidden = !isSection;
    const captionWrap = this.stageBeatLabel.parentElement;
    if (captionWrap) captionWrap.hidden = !isLayered;

    this.layoutAtProgress(this.currentP, state);
    this.renderInspectorCard(state, snapshot);
    scheduler.wake();
  }

  handleResize(): void {
    this.cachedVw = 0;
    this.cachedVh = 0;
    this.layoutAtProgress(this.currentP, store.getState());
  }

  private ensureViewportCache(): void {
    if (this.cachedVw > 0 && this.cachedVh > 0) return;
    const vw = Math.max(260, this.stageViewport.clientWidth || 960);
    const vh = Math.max(300, this.stageViewport.clientHeight || 560);
    this.cachedVw = vw;
    this.cachedVh = vh;

    const isMobile = vw < 760;
    const baseGlobeH = isMobile ? Math.min(vw * .55, vh * .34) : Math.min(vw * .42, vh * .8);
    // The globe plate has transparent padding above and below the visible 63% band.
    const globeBoxH = Math.min(vw * .98, vh * 1.27);
    this.intactGlobeImg.style.height = `${globeBoxH.toFixed(1)}px`;
    this.intactGlobeImg.style.width = 'auto';

    for (const node of this.nodes) {
      const entry = assetsManifest.assets[node.spec.assetKey];
      const bounds = entry.visibleBounds;
      const baseVisH = baseGlobeH * node.spec.heightScale;
      const imgH = baseVisH / Math.max(0.18, bounds.hNorm);
      const aspect = entry.nativeWidth / Math.max(1, entry.nativeHeight);
      const imgW = imgH * aspect;
      node.baseImgW = imgW;
      node.baseImgH = imgH;
      node.img.style.width = `${imgW.toFixed(1)}px`;
      node.img.style.height = `${imgH.toFixed(1)}px`;
    }
  }

  private layoutAtProgress(p: number, state: OculisState): void {
    if (state.dissectViewMode !== 'layered') return;
    this.ensureViewportCache();

    const vw = this.cachedVw;
    const vh = this.cachedVh;
    const isMobile = vw < 760;

    const baseGlobeH = isMobile ? Math.min(vw * .55, vh * .34) : Math.min(vw * .42, vh * .8);
    const fullHeight = isMobile ? Math.min(vw * .31, vh * .224) : Math.min(vh * .58, vw * .213);
    const camScale = 1 + (fullHeight / baseGlobeH - 1) * smoothstep(0, .95, p);
    const refH = baseGlobeH * camScale;

    // Intact globe crossfades smoothly into registered cutout assembly across p in [0.06 .. 0.24]
    const intactAlpha = state.selectedPart ? 0 : 1 - smoothstep(0.06, 0.24, p);
    this.intactGlobeWrap.style.opacity = intactAlpha.toFixed(3);
    this.intactGlobeWrap.style.visibility = intactAlpha > 0.01 ? 'visible' : 'hidden';
    this.intactGlobeWrap.style.pointerEvents = 'none';
    this.intactGlobeImg.style.transform = `scale(${camScale.toFixed(3)})`;

    // Pure GPU-composited shadow scaling (zero style.width layout reflow!)
    const shadowW = isMobile ? vw * (0.48 + 0.30 * p) : Math.min(vw * 0.88, refH * (1.1 + 1.9 * p));
    const shadowScaleX = Math.max(0.15, shadowW / 600);
    this.shadowEl.style.transform = `translate3d(-50%, 0, 0) scaleX(${shadowScaleX.toFixed(3)})`;
    this.shadowEl.style.opacity = (state.selectedPart ? .35 : .55 * (1 - p)).toFixed(2);

    // Cutouts fade in seamlessly right as intact globe yields (`0.03 .. 0.18`)
    const stackReveal = state.selectedPart ? 1 : smoothstep(0.03, 0.18, p);
    const calloutAlpha = state.selectedPart ? 0 : smoothstep(.75, .94, p);
    this.stageBeatLabel.parentElement!.hidden = p > .63 || !!state.selectedPart;
    this.stageViewport.classList.toggle('vertical-axis', isMobile);
    this.stageViewport.classList.toggle('labels-visible', calloutAlpha > .5);

    // Physiological lens accommodation subtle thickening & pupil scaling
    const achievedA = store.getSnapshot().coupled.A_lens_achieved_D ?? state.manualA_D;
    const accommNorm = Math.max(0, Math.min(1, achievedA / 7.0));

    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      const spec = node.spec;
      const entry = assetsManifest.assets[spec.assetKey];
      const bounds = entry.visibleBounds;

      const localT = smoothstep(spec.phaseWindow[0], spec.phaseWindow[1], p);

      let extraScaleX = 1.0;
      let extraScaleY = 1.0;

      if (spec.id === 'lens') {
        extraScaleX = 1.0 + accommNorm * 0.18;
        extraScaleY = 1.0 - accommNorm * 0.04;
      } else if (spec.id === 'ciliary' && state.inspectCiliaryState === 'contracted') {
        extraScaleX = 0.96;
        extraScaleY = 0.95;
      }

      let posX: number;
      let posY: number;

      if (isMobile) {
        const mobileSpanY = vh * .82;
        const normSlot = i / (this.nodes.length - 1) - 0.5;
        const startY = spec.assembledX * refH * 0.30;
        const endY = normSlot * mobileSpanY;
        const zigX = (i % 2 === 0 ? -1 : 1) * Math.min(50, vw * .104) * localT;
        posX = zigX;
        posY = startY + (endY - startY) * localT;
      } else {
        const startX = spec.assembledX * refH;
        const extraLensShift =
          spec.id === 'lens' && state.lensSchematicallySeparated ? -vw * 0.055 * localT : 0;
        const endX = spec.explodedX * vw * .91 + extraLensShift;
        posX = startX + (endX - startX) * localT;
        posY = spec.explodedY * vh * localT;
      }

      node.wrap.classList.toggle('is-receding', !!state.selectedPart && state.selectedPart !== spec.id);
      let partOpacity = stackReveal;
      let focusScale = 1.0;
      if (state.selectedPart !== null) {
        if (state.selectedPart === spec.id) {
          posX = isMobile ? 0 : -vw * 0.16;
          posY = isMobile ? -vh * .28 : 0;
          const focusedHeight = isMobile ? Math.min(vw * .64, vh * .32) : vh * .65;
          const widthLimit = vw * (isMobile ? .8 : .5) * bounds.hNorm / bounds.wNorm;
          focusScale = Math.min(widthLimit, focusedHeight) / (refH * spec.heightScale);
          partOpacity = 1.0;
          node.wrap.style.zIndex = '45';
        } else {
          partOpacity = .12;
          focusScale = .82;
          node.wrap.style.zIndex = String(spec.zIndex);
        }
      } else {
        node.wrap.style.zIndex = String(spec.zIndex);
      }

      const effScaleX = camScale * focusScale * extraScaleX;
      const effScaleY = camScale * focusScale * extraScaleY;
      const centroidShiftX = (0.5 - bounds.cx) * node.baseImgW * effScaleX;
      const centroidShiftY = (0.5 - bounds.cy) * node.baseImgH * effScaleY;

      const wrapTf = `translate3d(${posX.toFixed(1)}px, ${posY.toFixed(1)}px, 0)`;
      const imgTf = `translate3d(${centroidShiftX.toFixed(1)}px, ${centroidShiftY.toFixed(1)}px, 0) scale(${effScaleX.toFixed(3)}, ${effScaleY.toFixed(3)})`;
      const op = partOpacity.toFixed(3);

      if (wrapTf !== node.lastWrapTransform) {
        node.wrap.style.transform = wrapTf;
        node.lastWrapTransform = wrapTf;
      }
      if (imgTf !== node.lastImgTransform) {
        node.img.style.transform = imgTf;
        node.lastImgTransform = imgTf;
      }
      if (op !== node.lastOpacity) {
        node.wrap.style.opacity = op;
        node.lastOpacity = op;
      }
      node.wrap.style.visibility = partOpacity > 0.01 ? 'visible' : 'hidden';
      node.wrap.style.pointerEvents = partOpacity > 0.25 ? 'auto' : 'none';

      // Anchor each leader just inside the visible edge, independent of WebP padding.
      const showCallout = calloutAlpha > .04;
      if (showCallout) {
        const side = isMobile ? (i % 2 ? 'left' : 'right') : (spec.calloutSide === 'top' ? 'bottom' : 'top');
        const anchor = refH * spec.heightScale * (isMobile
          ? Math.min(.38, .30 * bounds.wNorm / bounds.hNorm)
          : spec.id === 'opticNerve' ? .25 : .41);
        const offset = isMobile ? vw * .127 : vh * .334;
        const nerveOffset = !isMobile && spec.id === 'opticNerve' ? refH * .14 : 0;
        node.leader.style.cssText = side + ':' + anchor + 'px;margin-left:' + nerveOffset + 'px;' +
          (isMobile ? 'width' : 'height') + ':' + Math.max(6, offset - anchor) + 'px';
        node.callout.style.cssText = side + ':' + offset + 'px;margin-left:' + nerveOffset + 'px';
      }
      node.callout.style.opacity = showCallout ? calloutAlpha.toFixed(2) : '0';
      node.callout.style.visibility = showCallout ? 'visible' : 'hidden';
      node.callout.style.pointerEvents = showCallout && calloutAlpha > 0.5 ? 'auto' : 'none';
      node.callout.tabIndex = showCallout && calloutAlpha > 0.5 ? 0 : -1;
      node.leader.style.opacity = showCallout ? (calloutAlpha * 0.85).toFixed(2) : '0';
      node.leader.style.visibility = showCallout ? 'visible' : 'hidden';
    }

    // Update bottom narrative beat label
    this.stageBeatLabel.textContent = p < .08 ? '01  /  Intact eye'
      : p < .30 ? '02  /  Anterior optics' : '03  /  Internal coats';
  }

  private renderInspectorCard(state: OculisState, snapshot: DerivedOpticalSnapshot): void {
    if (!state.selectedPart) {
      this.inspectorHost.hidden = true;
      return;
    }
    this.inspectorHost.hidden = false;
    const info = ANATOMY_MAP[state.selectedPart];

    // Build bespoke interactive mini-experiment for the selected anatomical structure (Section 20!)
    let widgetHtml = '';
    let sliderReadout = '';
    if (info.id === 'cornea') {
      const preset = CORNEA_MEDIUM_PRESETS[state.inspectCorneaMedium];
      const surf = solveSingleSphericalSurface(preset.n1, preset.n2, preset.radius_m);
      widgetHtml = `
        <div class="inspect-experiment">
          <span class="inspect-exp-label">Interactive medium test</span>
          <div class="pill-group" role="group" aria-label="Cornea external medium">
            <button type="button" class="pill-btn ${state.inspectCorneaMedium === 'air' ? 'is-active' : ''}" data-inspect-cornea="air">Air</button>
            <button type="button" class="pill-btn ${state.inspectCorneaMedium === 'water' ? 'is-active' : ''}" data-inspect-cornea="water">Underwater</button>
            <button type="button" class="pill-btn ${state.inspectCorneaMedium === 'airMask' ? 'is-active' : ''}" data-inspect-cornea="airMask">Diving mask</button>
          </div>
          <p class="inspect-exp-readout num">Front-surface power: <strong>${surf.power_D >= 0 ? '+' : ''}${surf.power_D.toFixed(1)} D</strong> (external n = ${preset.n1.toFixed(3)})</p>
        </div>
      `;
    } else if (info.id === 'iris') {
      const pupMm = state.pupil_m * 1000;
      const areaMm2 = Math.PI * (pupMm * 0.5) ** 2;
      sliderReadout = `Pupil ${pupMm.toFixed(1)} mm · ${areaMm2.toFixed(1)} mm²`;
      widgetHtml = `
        <div class="inspect-experiment">
          <label class="ctrl-field">
            <span>Virtual illumination <strong class="num">${sliderReadout}</strong></span>
            <input type="range" id="rng-inspect-iris" min="0" max="1" step="0.02" value="${this.inspectIrisLum.toFixed(2)}" />
          </label>
        </div>
      `;
    } else if (info.id === 'lens') {
      const achA = snapshot.coupled.A_lens_achieved_D ?? 0;
      sliderReadout = `${(this.inspectLensDistM * 100).toFixed(0)} cm · +${achA.toFixed(2)} D added`;
      widgetHtml = `
        <div class="inspect-experiment">
          <label class="ctrl-field">
            <span>Object distance <strong class="num">${sliderReadout}</strong></span>
            <input type="range" id="rng-inspect-lens" min="0.20" max="3.00" step="0.05" value="${this.inspectLensDistM.toFixed(2)}" />
          </label>
        </div>
      `;
    } else if (info.id === 'ciliary') {
      widgetHtml = `
        <div class="inspect-experiment">
          <span class="inspect-exp-label">Helmholtz tension state</span>
          <div class="pill-group" role="group" aria-label="Ciliary muscle tension">
            <button type="button" class="pill-btn ${state.inspectCiliaryState === 'relaxed' ? 'is-active' : ''}" data-inspect-ciliary="relaxed">Relaxed (far · taut zonules)</button>
            <button type="button" class="pill-btn ${state.inspectCiliaryState === 'contracted' ? 'is-active' : ''}" data-inspect-ciliary="contracted">Contracted (near · slack zonules)</button>
          </div>
        </div>
      `;
    } else if (info.id === 'retina') {
      widgetHtml = `
        <div class="inspect-experiment">
          <span class="inspect-exp-label">Zoom into retinal scales</span>
          <div class="pill-group">
            <button type="button" class="pill-btn" data-inspect-jump="fundus">Posterior fundus</button>
            <button type="button" class="pill-btn" data-inspect-jump="tissue">4K tissue layers</button>
            <button type="button" class="pill-btn" data-inspect-jump="receptors">Photoreceptors</button>
          </div>
        </div>
      `;
    } else if (info.id === 'opticNerve') {
      widgetHtml = `
        <div class="inspect-experiment">
          <button type="button" class="btn-outline" data-inspect-jump="blindspot">Perform blind-spot observation</button>
        </div>
      `;
    } else if (info.id === 'sclera') {
      widgetHtml = `
        <div class="inspect-experiment">
          <button type="button" class="btn-outline" data-inspect-jump="studio">Test axial length in Ray Studio</button>
        </div>
      `;
    }

    // Keep the slider mounted throughout a pointer drag or keyboard adjustment.
    if (sliderReadout && this.inspectorHost.querySelector('#rng-inspect-' + info.id)) {
      this.inspectorHost.querySelector('.ctrl-field strong')!.textContent = sliderReadout;
      return;
    }
    this.inspectorHost.innerHTML = `
      <div class="inspect-drawer">
        <div class="plate-label">Structure 0${PART_SPECS.findIndex(p => p.id === info.id) + 1} <i></i> 08</div>
        <div class="inspect-head">
          <h3>${info.name}</h3>
          <button type="button" class="inspect-close" data-close-inspect aria-label="Return to exploded view">×</button>
        </div>
        <p class="inspect-summary">${info.shortSummary}</p>
        <p class="inspect-detail">${info.whatItDoes} ${info.whyShapeMatters}</p>
        <p class="inspect-prompt">${info.interactionPrompt}</p>

        ${widgetHtml}

        <dl class="inspect-metrics">
          ${info.keyMetrics
            .map(
              (m) => `
            <div class="inspect-metric-row">
              <dt>${m.label}</dt>
              <dd class="num">${m.value}</dd>
            </div>
          `,
            )
            .join('')}
        </dl>

        <button type="button" class="btn-ink inspect-return-btn" data-close-inspect>
          Return to exploded view
        </button>
      </div>
    `;
  }

  dispose(): void {
    this.unregister?.();
    this.io?.disconnect();
    this.resizeObserver.disconnect();
    clearTimeout(this.returnTimer);
  }
}
