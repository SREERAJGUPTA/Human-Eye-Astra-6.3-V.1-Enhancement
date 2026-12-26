/**
 * Interactive Ray Diagram Studio (`src/exhibits/OpticalBenchCanvas.ts`)
 *
 * Implements Sections 08, 21, 22, 23, and 24 on a luminous Porcelain White (`#FFFCF8`) optical bench:
 * - Direct pointer & touch manipulation right on the canvas:
 *   1. Draggable asymmetric object horizontally (distance R, snapping to 25 cm, F/N, or infinity dock)
 *      and vertically at its crest (object height & off-axis elevation).
 *   2. Draggable corrective spectacle lens horizontally (vertex distance e = 0..22 mm) and vertically
 *      at its rim handle (signed power P = -10..+10 D, morphing biconcave <-> plano <-> biconvex).
 *   3. Draggable focal points (F / F') in dedicated Thin-Lens Explorer mode (`studioMode === 'thin_lens'`).
 *   4. Draggable receiving screen along +z in Isolated Screen Bench mode (`studioMode === 'screen_bench'`).
 * - 10-step animated Ray Construction ("Watch Physics Happen", Section 22) with individual ray toggles.
 * - Ray Hover / Tap Inspector explaining ray origin, propagation direction, refraction principle, and
 *   physical light travel vs mathematical back-projection.
 * - Explicit "Show what the eye thinks it is looking at" virtual ghost object construction (Section 23).
 * - Optional coordinate-registered photorealistic `02 section` anatomical underlay.
 */

import assetsManifest from '../data/assets.json';
import { evaluateCoupledEye, traceIsolatedSpectacleBundle } from '../science/index.js';
import { store, type DerivedOpticalSnapshot, type OculisState } from '../core/state.js';

function assetUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.replace(/\/$/, '')}/${relPath}`;
}

export interface RayInspectionHit {
  readonly title: string;
  readonly origin: string;
  readonly direction: string;
  readonly principle: string;
  readonly kind: 'Physical light travel' | 'Mathematical virtual back-projection';
}

interface HitSegment {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly info: RayInspectionHit;
}

interface DragHandle {
  readonly kind: 'object_x' | 'object_tip' | 'lens_x' | 'lens_power' | 'focal' | 'screen';
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

// Sakura Light High-Contrast Optical Grammar (Section 22)
const PALETTE = {
  bg: '#FFFCF8',
  rail: '#F4EFE6',
  border: 'rgba(25, 43, 59, 0.12)',
  ink: '#192B3B',
  slate: '#526373',
  muted: '#697886',
  incidentAmber: '#9A651E',
  refractedTeal: '#1F6B66',
  virtualRose: '#A65470',
  uncorrGhost: 'rgba(82, 99, 115, 0.34)',
  retinaRose: '#AD536E',
  retinaSharpTeal: '#246B66',
  champagne: '#B68F56',
  craneVermilion: '#C85236',
};

// Draw the two curved interfaces separately from the reflected studio light.
function drawGlass(ctx: CanvasRenderingContext2D, x: number, y: number, height: number, power: number): void {
  const bend = Math.sign(power) * Math.sqrt(Math.min(1, Math.abs(power) / 10));
  const edge = 10 - bend * 6;
  const waist = 10 + bend * 7;
  const control = 2 * waist - edge;
  const span = Math.max(edge, waist);
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(-edge, -height);
  ctx.quadraticCurveTo(-control, 0, -edge, height);
  ctx.quadraticCurveTo(0, height + 3, edge, height);
  ctx.quadraticCurveTo(control, 0, edge, -height);
  ctx.quadraticCurveTo(0, -height - 3, -edge, -height);
  ctx.closePath();
  const glass = ctx.createLinearGradient(-span, 0, span, 0);
  glass.addColorStop(0, '#4d898cba');
  glass.addColorStop(.18, '#d0efecdb');
  glass.addColorStop(.36, '#ffffffb0');
  glass.addColorStop(.61, '#a5d1d16b');
  glass.addColorStop(.88, '#78b5baba');
  glass.addColorStop(1, '#427479e0');
  ctx.shadowColor = '#37706e38';
  ctx.shadowOffsetX = 3;
  ctx.shadowBlur = 8;
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = PALETTE.refractedTeal;
  ctx.stroke();
  ctx.clip();
  const light = ctx.createLinearGradient(0, -height, 0, height);
  light.addColorStop(0, '#337481a6');
  light.addColorStop(.04, '#ffffffce');
  light.addColorStop(.28, '#fff9f018');
  light.addColorStop(.8, '#48787824');
  light.addColorStop(1, '#295d6899');
  ctx.fillStyle = light;
  ctx.fillRect(-span, -height, span * 2, height * 2);
  ctx.beginPath();
  ctx.moveTo(2 - edge, -height);
  ctx.quadraticCurveTo(2 - control, 0, 2 - edge, height);
  ctx.moveTo(edge - 2, -height);
  ctx.quadraticCurveTo(control - 2, 0, edge - 2, height);
  ctx.strokeStyle = '#ffffffdb';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawBrassHandle(ctx: CanvasRenderingContext2D, handle: DragHandle, active: boolean): void {
  ctx.save();
  ctx.translate(handle.x, handle.y);
  const circle = (radius: number) => {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, 2 * Math.PI);
  };
  if (active) {
    circle(handle.r);
    ctx.fillStyle = '#c6a77b30';
    ctx.strokeStyle = '#b18b56';
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
  }
  const brass = ctx.createLinearGradient(-4, -7, 4, 7);
  brass.addColorStop(0, '#a27c46');
  brass.addColorStop(.28, '#fff1c7');
  brass.addColorStop(.48, '#d6b67e');
  brass.addColorStop(1, '#88602a');
  circle(active ? 8 : 7);
  ctx.shadowColor = '#57371460';
  ctx.shadowOffsetY = 2;
  ctx.shadowBlur = 4;
  ctx.fillStyle = brass;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#fffcf8';
  ctx.stroke();
  circle(2);
  ctx.fillStyle = '#714d20';
  ctx.fill();
  ctx.restore();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  frac: number,
  size: number,
  color: string,
): void {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  if (dist < 18) return;
  const mx = x1 + (x2 - x1) * frac;
  const my = y1 + (y2 - y1) * frac;
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(ang);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(size * 0.65, 0);
  ctx.lineTo(-size * 0.65, -size * 0.46);
  ctx.lineTo(-size * 0.65, size * 0.46);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 < 1e-4) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** Draw asymmetric upright object (origami crane / optical beacon with wingtip 1 and base 2) so inversion is unmistakable. */
function drawAsymmetricBeacon(
  ctx: CanvasRenderingContext2D,
  x: number,
  yBase: number,
  yTip: number,
  opts: { ghost?: boolean; label?: string; showMarkers?: boolean },
): void {
  const h = yBase - yTip; // positive when upright (yTip < yBase)
  const dir = Math.sign(h) || 1;
  const absH = Math.max(12, Math.abs(h));

  ctx.save();
  if (opts.ghost) {
    ctx.globalAlpha = 0.56;
  }

  // Stem
  ctx.strokeStyle = opts.ghost ? PALETTE.virtualRose : PALETTE.ink;
  ctx.lineWidth = opts.ghost ? 1.8 : 2.4;
  if (opts.ghost) ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(x, yBase);
  ctx.lineTo(x, yTip);
  ctx.stroke();
  ctx.setLineDash([]);

  // Asymmetric origami pennant/wing at tip (points upper-right when upright, flips lower-left when 180-deg inverted!)
  const wingW = Math.min(18, absH * 0.34) * dir;
  ctx.fillStyle = opts.ghost ? PALETTE.virtualRose : PALETTE.craneVermilion;
  ctx.beginPath();
  ctx.moveTo(x, yTip);
  ctx.lineTo(x + wingW, yTip + dir * Math.min(13, absH * 0.25));
  ctx.lineTo(x, yTip + dir * Math.min(19, absH * 0.38));
  ctx.closePath();
  ctx.fill();

  // Base pedestal
  ctx.fillStyle = opts.ghost ? PALETTE.virtualRose : PALETTE.slate;
  ctx.beginPath();
  ctx.arc(x, yBase, 3.8, 0, Math.PI * 2);
  ctx.fill();

  if (opts.showMarkers && absH >= 24) {
    ctx.font = '700 10px "Manrope Variable", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = opts.ghost ? PALETTE.virtualRose : PALETTE.craneVermilion;
    ctx.fillText('1', x + wingW * 0.65, yTip - dir * 6);
    ctx.fillStyle = PALETTE.slate;
    ctx.fillText('2', x - 8 * dir, yBase + dir * 11);
  }

  if (opts.label) {
    ctx.font = '600 11px "Manrope Variable", sans-serif';
    ctx.fillStyle = opts.ghost ? PALETTE.virtualRose : PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.fillText(opts.label, x, Math.max(yBase, yTip) + 22);
  }

  ctx.restore();
}

export class OpticalBenchCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sectionImg = new Image();
  private sectionLoaded = false;

  private handles: DragHandle[] = [];
  private segments: HitSegment[] = [];
  private activeDrag: DragHandle['kind'] | null = null;
  private hoveredHandle: DragHandle['kind'] | null = null;
  private powerAtGrab = 0;
  private grabY = 0;
  private hoveredSegment: HitSegment | null = null;
  private onInspectRay?: (hit: RayInspectionHit | null) => void;

  // Cached layout mapping for pointer drag conversion
  private lastW = 860;
  private lastH = 440;
  private xExtLeft = 58;
  private xCorneaExterior = 420;
  private maxDisplayDistM = 1.5;

  constructor(canvas: HTMLCanvasElement, onInspectRay?: (hit: RayInspectionHit | null) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable for OpticalBenchCanvas');
    this.ctx = ctx;
    this.onInspectRay = onInspectRay;

    const secPath = assetsManifest.assets.section.derivatives['800'].path;
    this.sectionImg.onload = () => {
      this.sectionLoaded = true;
      this.render(store.getState(), store.getSnapshot());
    };
    this.sectionImg.src = assetUrl(secPath);

    this.bindDirectManipulation();
  }

  private toCanvasCoords(ev: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ev.clientX - rect.left,
      y: ev.clientY - rect.top,
    };
  }

  private bindDirectManipulation(): void {
    this.canvas.addEventListener('pointerdown', (ev) => {
      const { x, y } = this.toCanvasCoords(ev);
      // Find closest interactive drag handle within generous 20px touch/mouse radius
      let best: DragHandle | null = null;
      let bestDist = 22;
      for (const h of this.handles) {
        const d = Math.hypot(x - h.x, y - h.y);
        if (d <= bestDist && d <= Math.max(h.r, 22)) {
          best = h;
          bestDist = d;
        }
      }

      if (best) {
        this.activeDrag = best.kind;
        this.hoveredHandle = best.kind;
        this.powerAtGrab = store.getState().trialPower_D;
        this.grabY = y;
        this.hoveredSegment = null;
        this.onInspectRay?.(null);
        this.render(store.getState(), store.getSnapshot());
        this.canvas.setPointerCapture(ev.pointerId);
        this.canvas.style.cursor = 'grabbing';
        return;
      }

      // Otherwise tap-inspect nearest ray segment on touch/click
      const seg = this.findNearestSegment(x, y);
      this.hoveredSegment = seg;
      this.onInspectRay?.(seg ? seg.info : null);
      this.render(store.getState(), store.getSnapshot());
    });

    this.canvas.addEventListener('pointermove', (ev) => {
      const { x, y } = this.toCanvasCoords(ev);
      const s = store.getState();

      if (this.activeDrag) {
        this.applyDragAt(this.activeDrag, x, y, s);
        return;
      }

      const handle = this.handles.find(h => Math.hypot(x - h.x, y - h.y) <= h.r);
      if (this.hoveredHandle !== (handle?.kind ?? null)) {
        this.hoveredHandle = handle?.kind ?? null;
        this.hoveredSegment = null;
        this.onInspectRay?.(null);
        this.render(s, store.getSnapshot());
      }
      if (handle) {
        this.canvas.style.cursor = 'grab';
        return;
      }

      const seg = this.findNearestSegment(x, y);
      this.canvas.style.cursor = seg ? 'pointer' : 'default';
      if (seg?.info.title !== this.hoveredSegment?.info.title) {
        this.hoveredSegment = seg;
        this.onInspectRay?.(seg ? seg.info : null);
        this.render(s, store.getSnapshot());
      }
    });

    const release = () => {
      if (!this.activeDrag && !this.hoveredHandle && !this.hoveredSegment) return;
      this.activeDrag = this.hoveredHandle = this.hoveredSegment = null;
      this.onInspectRay?.(null);
      this.canvas.style.cursor = 'default';
      this.render(store.getState(), store.getSnapshot());
    };
    this.canvas.addEventListener('pointerleave', () => {
      if (!this.activeDrag) release();
    });
    this.canvas.addEventListener('lostpointercapture', release);
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);
  }

  private findNearestSegment(x: number, y: number): HitSegment | null {
    let best: HitSegment | null = null;
    let bestD = 10;
    for (const seg of this.segments) {
      const d = distToSegment(x, y, seg.x1, seg.y1, seg.x2, seg.y2);
      if (d < bestD) {
        bestD = d;
        best = seg;
      }
    }
    return best;
  }

  private applyDragAt(kind: DragHandle['kind'], x: number, y: number, s: OculisState): void {
    const cy = this.lastH * 0.49;
    const extSpan = Math.max(120, this.xCorneaExterior - this.xExtLeft);

    if (kind === 'object_x') {
      // Dragging into left infinity zone (x <= xExtLeft + 14) snaps cleanly to infinity!
      if (x <= this.xExtLeft + 14) {
        store.dispatch({ type: 'SET_PATCH', patch: { targetDistance_m: 'infinity', primaryTarget: 'far' } });
        return;
      }
      const frac = Math.max(0.06, Math.min(1, (this.xCorneaExterior - x) / extSpan));
      let distM = Math.max(s.vertexDistance_m + 0.08, Number((frac * this.maxDisplayDistM).toFixed(3)));
      // Subtle precision snap detents at 25 cm, 50 cm, and 100 cm
      for (const snap of [0.25, 0.5, 0.75, 1.0]) {
        if (Math.abs(distM - snap) < 0.022) distM = snap;
      }
      store.dispatch({
        type: 'SET_PATCH',
        patch: {
          targetDistance_m: distM,
          primaryTarget: distM > 1.2 ? 'far' : 'near',
        },
      });
    } else if (kind === 'object_tip') {
      const dyPx = Math.max(-75, Math.min(75, cy - y));
      const nextH = Math.max(0.02, Math.min(0.12, Math.abs(dyPx) / 760));
      const nextOff = dyPx >= 0 ? 0 : -nextH * 1.4;
      store.dispatch({
        type: 'SET_PATCH',
        patch: { objectHeight_m: Number(nextH.toFixed(3)), objectOffsetY_m: Number(nextOff.toFixed(3)) },
      });
    } else if (kind === 'lens_power') {
      // Dragging rim handle vertically adjusts signed lens power (-10 .. +10 D) with 0 D snap detent
      const deltaY = this.grabY - y;
      let p = Math.max(-10, Math.min(10, Math.round((this.powerAtGrab + deltaY / 7.5) * 4) / 4));
      if (Math.abs(p) <= 0.25) p = 0;
      store.dispatch({ type: 'SET_PATCH', patch: { lensInserted: true, trialPower_D: p } });
    } else if (kind === 'lens_x') {
      // Dragging lens horizontally adjusts vertex distance 0..22 mm with 0 and 12 mm snap detents
      const rawPx = Math.max(0, Math.min(34, this.xCorneaExterior - 18 - x));
      let eMm = Math.round((rawPx / 34) * 22);
      if (eMm <= 2) eMm = 0;
      else if (Math.abs(eMm - 12) <= 2) eMm = 12;
      store.dispatch({ type: 'SET_PATCH', patch: { vertexDistance_m: eMm / 1000 } });
    } else if (kind === 'focal') {
      const xLens = this.lastW * 0.46;
      const pxPerM = (this.lastW * 0.36) / 1.0;
      let fM = (x - xLens) / pxPerM;
      if (Math.abs(fM) < 0.10) fM = fM >= 0 ? 0.10 : -0.10;
      fM = Math.max(-1.0, Math.min(1.0, Number(fM.toFixed(3))));
      const pD = Number((1 / fM).toFixed(2));
      store.dispatch({
        type: 'SET_PATCH',
        patch: { thinLensFocal_m: fM, trialPower_D: Math.max(-10, Math.min(10, pD)), lensInserted: true },
      });
    } else if (kind === 'screen') {
      const xSpec = this.lastW * 0.34;
      const zM = Math.max(0.12, Math.min(2.4, ((x - xSpec) / (this.lastW * 0.58)) * 2.4));
      store.dispatch({ type: 'SET_PATCH', patch: { screenZ_m: Number(zM.toFixed(2)) } });
    }
  }

  render(state: OculisState, snapshot: DerivedOpticalSnapshot): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, state.lowPowerMode ? 1 : 2);
    const W = rect.width || 860;
    const H = rect.height || 440;
    const pw = Math.round(W * dpr);
    const ph = Math.round(H * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }

    this.lastW = W;
    this.lastH = H;
    this.handles = [];
    this.segments = [];

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, W, H);
    if (state.showMeasurements) {
      // Faint drafting grid with a soft fade at the edges of the paper.
      const grid = ctx.createLinearGradient(0, 0, W, 0);
      grid.addColorStop(0, 'transparent');
      grid.addColorStop(.12, '#a48a601a');
      grid.addColorStop(.88, '#a48a601a');
      grid.addColorStop(1, 'transparent');
      ctx.strokeStyle = grid;
      ctx.lineWidth = .65;
      ctx.beginPath();
      for (let x = .5; x < W; x += 32) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (let y = H * .49 % 32; y < H; y += 32) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
    }

    if (state.studioMode === 'screen_bench' || state.isolatedScreenTest) {
      this.renderScreenBench(ctx, W, H, state);
    } else if (state.studioMode === 'thin_lens') {
      this.renderThinLensExplorer(ctx, W, H, state);
    } else {
      this.renderCoupledStudio(ctx, W, H, state, snapshot);
    }

    for (const handle of this.handles) {
      drawBrassHandle(ctx, handle, (this.activeDrag ?? this.hoveredHandle) === handle.kind);
    }
    ctx.restore();
  }

  private renderCoupledStudio(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    state: OculisState,
    snapshot: DerivedOpticalSnapshot,
  ): void {
    const cy = H * 0.49;
    const coupled = snapshot.coupled;
    const spec = coupled.spectacle;
    const step = state.rayStep; // 1..10

    const xExtLeft = W < 520 ? 26 : 48;
    const vtxVisualShift = (state.vertexDistance_m / 0.022) * 34;
    const xCorneaExt = W * 0.485;
    const xSpec = xCorneaExt - 18 - vtxVisualShift;
    const xBreak = W * 0.515;
    const xCornea = W * 0.558;
    const xLens = W * 0.630;

    this.xExtLeft = xExtLeft;
    this.xCorneaExterior = xCorneaExt;

    const bNorm = coupled.b_m ? coupled.b_m / 0.01901858 : 1.0;
    const baseEyeSpan = Math.min(W * .275, H * .79);
    const xRetina = xLens + baseEyeSpan * bNorm;
    const eyeRy = Math.min(H * .328, Math.max(74, (xRetina - xCornea) * .425));

    // Determine dynamic exterior ruler span [1.2 m .. 3.0 m]
    const finiteObjM = state.targetDistance_m === 'infinity' ? 0 : state.targetDistance_m;
    const virtDistM = spec.v_m !== null && spec.v_m < 0 ? Math.abs(spec.v_m) : 0;
    this.maxDisplayDistM = Math.max(1.2, Math.min(3.0, Math.max(finiteObjM, virtDistM) * 1.25));

    const mapExtDistToX = (distFromCorneaM: number): number => {
      const clamped = Math.max(0, Math.min(this.maxDisplayDistM, distFromCorneaM));
      return xCorneaExt - (clamped / this.maxDisplayDistM) * (xCorneaExt - xExtLeft);
    };

    // 1. Engraved Instrument Optical Axis (Step >= 2) & Precision Ruler (showMeasurements)
    if (step >= 2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(82, 99, 115, 0.45)';
      ctx.lineWidth = 1.15;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(18, cy);
      ctx.lineTo(W - 18, cy);
      ctx.stroke();
      ctx.restore();
    }

    if (state.showMeasurements) {
      const rulerY = H - 28;
      ctx.save();
      ctx.strokeStyle = 'rgba(25, 43, 59, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xExtLeft, rulerY);
      ctx.lineTo(xCorneaExt, rulerY);
      ctx.stroke();

      // Infinity dock marker on far left (cleanly separated from -120 cm tick)
      ctx.fillStyle = state.targetDistance_m === 'infinity' ? PALETTE.refractedTeal : PALETTE.muted;
      ctx.font = '600 11px "Manrope Variable", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('∞', Math.max(9, xExtLeft - 22), rulerY + 14);

      const ticks = W < 520 ? 2 : W < 960 ? 4 : 6;
      const subdivisions = W < 520 ? 10 : 20;
      for (let i = 0; i <= ticks * subdivisions; i++) {
        const major = i % subdivisions === 0;
        const x = Math.round(mapExtDistToX(i * this.maxDisplayDistM / (ticks * subdivisions))) + .5;
        ctx.strokeStyle = major ? '#775422' : '#ac8d5fc4';
        ctx.beginPath();
        ctx.moveTo(x, rulerY);
        ctx.lineTo(x, rulerY - (major ? 14 : i % 5 ? 4 : 8));
        ctx.stroke();
      }
      ctx.font = '500 10.5px "Manrope Variable", sans-serif';
      for (let i = 0; i <= ticks; i++) {
        const d = (i / ticks) * this.maxDisplayDistM;
        const tx = mapExtDistToX(d);
        ctx.fillStyle = PALETTE.slate;
        ctx.textAlign = i === ticks ? 'left' : 'center';
        const lbl =
          i === 0
            ? '0'
            : state.distanceUnit === 'cm'
              ? `-${Math.round(d * 100)} cm`
              : `-${d.toFixed(2)} m`;
        ctx.fillText(lbl, i === ticks ? tx - 4 : tx, rulerY + 15);
      }
      ctx.restore();
    }

    // Scale break (`//`) separating exterior bench scale (cm/m) from magnified eye (mm)
    ctx.save();
    ctx.strokeStyle = 'rgba(82, 99, 115, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(xBreak - 4, cy - eyeRy * 0.72);
    ctx.lineTo(xBreak - 10, cy + eyeRy * 0.72);
    ctx.moveTo(xBreak + 3, cy - eyeRy * 0.72);
    ctx.lineTo(xBreak - 3, cy + eyeRy * 0.72);
    ctx.stroke();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '500 10px "Manrope Variable", sans-serif';
    ctx.textAlign = 'center';
    if (W >= 520) ctx.fillText('Scale break', xBreak - 2, cy + eyeRy * 0.72 + 15);
    ctx.restore();

    // 2. Magnified Biological Eye + Optional Registered Photorealistic `02 section` Underlay (Step >= 3)
    const pupFrac = (state.pupil_m - 0.002) / (0.007 - 0.002);
    const pupHalfPx = 17 + Math.max(0, Math.min(1, pupFrac)) * 25;
    const accommNorm = Math.max(0, Math.min(1, (coupled.A_lens_achieved_D ?? state.manualA_D) / 8.0));

    if (step >= 3) {
      ctx.save();

      // Coordinate-registered photorealistic anatomical section underlay
      if (state.showAnatomicalUnderlay && this.sectionLoaded) {
        ctx.save();
        ctx.globalAlpha = .41;
        const secW = (xRetina - xCornea) * 1.55;
        const secH = eyeRy * 2.28;
        ctx.drawImage(this.sectionImg, xCornea - secW * 0.14, cy - secH * 0.495, secW, secH);
        ctx.restore();
      }

      // Soft warm biological eye interior fill
      const globeCx = (xCornea + xRetina) / 2 + 8;
      const globeRx = (xRetina - xCornea) / 2 + 5;
      ctx.fillStyle = 'rgba(232, 183, 200, 0.10)';
      ctx.strokeStyle = 'rgba(25, 43, 59, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(globeCx, cy, globeRx, eyeRy, 0, -Math.PI * 0.74, Math.PI * 0.74);
      ctx.fill();
      ctx.stroke();

      // Fixed anterior Corneal Dome
      ctx.strokeStyle = PALETTE.refractedTeal;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(xCornea + 12, cy - eyeRy * 0.56);
      ctx.quadraticCurveTo(xCornea - 22, cy, xCornea + 12, cy + eyeRy * 0.56);
      ctx.stroke();

      // Posterior Retinal Arc (muted rose; shifts to crisp teal when focus is sharp!)
      const isSharp = coupled.blurDiameter_m !== null && coupled.blurDiameter_m <= 1e-6;
      ctx.strokeStyle = isSharp ? PALETTE.retinaSharpTeal : PALETTE.retinaRose;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(xRetina - 18, cy - eyeRy * 0.65);
      ctx.quadraticCurveTo(xRetina + 8, cy, xRetina - 18, cy + eyeRy * 0.65);
      ctx.stroke();

      // Accommodating Crystalline Lens
      const lensRx = 9 + accommNorm * 5.8;
      const lensRy = Math.min(eyeRy * 0.56, 52 - accommNorm * 4);
      ctx.fillStyle = 'rgba(53, 126, 121, 0.13)';
      ctx.strokeStyle = 'rgba(25, 43, 59, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(xLens, cy, lensRx, lensRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Iris diaphragm stops
      ctx.strokeStyle = '#7A5B34';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(xLens - 14, cy - eyeRy * 0.62);
      ctx.lineTo(xLens - 14, cy - pupHalfPx);
      ctx.moveTo(xLens - 14, cy + pupHalfPx);
      ctx.lineTo(xLens - 14, cy + eyeRy * 0.62);
      ctx.stroke();

      // Anatomical plane labels
      const narrow = W < 520;
      ctx.fillStyle = PALETTE.slate;
      ctx.font = '600 11px "Manrope Variable", sans-serif';
      ctx.textAlign = 'center';
      for (const [label, x] of [['Cornea', xCornea], ['Lens', xLens], ['Retina', xRetina]] as const) {
        const labelY = cy - eyeRy - (narrow && label === 'Cornea' ? 36 : 15);
        ctx.strokeStyle = '#ba9968';
        ctx.lineWidth = .85;
        ctx.beginPath();
        ctx.moveTo(x, labelY + 5);
        ctx.lineTo(x, cy - eyeRy * .68);
        ctx.stroke();
        ctx.fillText(label, x, labelY);
      }
      ctx.restore();
    }

    // 3. Draggable Corrective Spectacle Lens (Step >= 3 & state.lensInserted)
    if (step >= 3 && state.lensInserted) {
      ctx.save();
      const lH = Math.min(eyeRy * .72, 108);
      drawGlass(ctx, xSpec, cy, lH, state.trialPower_D);
      this.handles.push({ kind: 'lens_power', x: xSpec, y: cy - lH - 6, r: 16 });

      this.handles.push({ kind: 'lens_x', x: xSpec, y: cy + lH + 6, r: 16 });

      // Signed power & vertex readout
      const pTxt = `${state.trialPower_D >= 0 ? '+' : '-'}${Math.abs(state.trialPower_D).toFixed(2)} D`;
      ctx.fillStyle = PALETTE.ink;
      ctx.font = '700 11.5px "Manrope Variable", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pTxt, xSpec, cy - lH - 24);
      if (state.vertexDistance_m > 0.0005 && state.showMeasurements) {
        ctx.fillStyle = PALETTE.slate;
        ctx.font = '500 10px "Manrope Variable", sans-serif';
        ctx.fillText(`e = ${Math.round(state.vertexDistance_m * 1000)} mm`, xSpec, cy + lH + 22);
      }

      // Optional spectacle focal point diamond F' when showFocalPoints is enabled and |P| > 0.4 D
      if (state.showFocalPoints && Math.abs(spec.P_D) >= 0.4 && spec.f_m !== null) {
        const fDistFromCornea = state.vertexDistance_m - spec.f_m;
        if (fDistFromCornea > 0 && fDistFromCornea <= this.maxDisplayDistM) {
          const xf = mapExtDistToX(fDistFromCornea);
          ctx.fillStyle = PALETTE.champagne;
          ctx.beginPath();
          ctx.moveTo(xf, cy - 5);
          ctx.lineTo(xf + 5, cy);
          ctx.lineTo(xf, cy + 5);
          ctx.lineTo(xf - 5, cy);
          ctx.closePath();
          ctx.fill();
          ctx.font = '600 10px "Manrope Variable", sans-serif';
          ctx.fillText('F′', xf, cy - 9);
        }
      }

      ctx.restore();
    }

    // 4. Draggable Asymmetric Real Object (Step >= 1)
    const isInf = state.targetDistance_m === 'infinity';
    const xObj = isInf ? xExtLeft : mapExtDistToX(state.targetDistance_m);
    const objFootY = cy - state.objectOffsetY_m * 620;
    const objTipY = objFootY - state.objectHeight_m * 680;
    const bundleHalfSpec = Math.min(48, pupHalfPx * 1.16);

    if (step >= 1) {
      if (isInf) {
        // Collimated distant object indicator + grab handle to pull closer from infinity!
        ctx.save();
        ctx.fillStyle = PALETTE.ink;
        ctx.font = '600 11.5px "Manrope Variable", sans-serif';
        ctx.fillText(
          W < 600 ? 'Object at ∞' : 'Distant object  ·  ∞',
          xExtLeft,
          cy - bundleHalfSpec - 20,
        );
        this.handles.push({ kind: 'object_x', x: xExtLeft + 4, y: cy, r: 18 });
        ctx.restore();
      } else {
        const dLabel =
          state.distanceUnit === 'cm'
            ? `Object (${(state.targetDistance_m * 100).toFixed(0)} cm)`
            : `Object (${state.targetDistance_m.toFixed(2)} m)`;
        drawAsymmetricBeacon(ctx, xObj, objFootY, objTipY, {
          label: state.showMeasurements ? dLabel : 'Object',
          showMarkers: true,
        });

        this.handles.push({ kind: 'object_x', x: xObj, y: objFootY, r: 18 });
        this.handles.push({ kind: 'object_tip', x: xObj, y: objTipY, r: 18 });
      }
    }

    // 5. Virtual Apparent Image ("Show what the eye thinks it is looking at", Section 23, Step >= 8)
    const hasVirtual =
      state.lensInserted && !spec.isZeroPower && spec.outputClass === 'diverging_virtual' && spec.v_m !== null;
    const virtDistFromCornea = hasVirtual ? state.vertexDistance_m - spec.v_m! : null;
    const xVirt = virtDistFromCornea !== null ? mapExtDistToX(virtDistFromCornea) : null;
    const virtMag = spec.magnification ?? 0.78;
    const virtTipY = isInf ? cy - bundleHalfSpec * 0.85 : cy - (cy - objTipY) * Math.max(0.35, Math.min(1.85, virtMag));

    // 6. Ray Construction & Uncorrected Comparison (Steps 4..10)
    const raySamples: Array<{ s: -1 | 0 | 1; enabled: boolean; stepNeed: number; name: string }> = [
      { s: 1, enabled: state.showRay1Parallel, stepNeed: 4, name: 'Upper marginal ray' },
      { s: 0, enabled: state.showRay2Chief, stepNeed: 6, name: 'Principal chief ray' },
      { s: -1, enabled: state.showRay3Focal, stepNeed: 7, name: 'Lower marginal ray' },
    ];

    const traceSet = (
      focusOffset_m: number | null,
      vitreousClass: string,
      isUncorrGhost: boolean,
    ) => {
      let xEyeFocus: number | null = null;
      if (vitreousClass === 'converging' && focusOffset_m !== null) {
        if (Math.abs(focusOffset_m) <= 1e-6) {
          xEyeFocus = xRetina;
        } else {
          const sign = Math.sign(focusOffset_m);
          const magMm = Math.abs(focusOffset_m) * 1000;
          const shift = sign * Math.min(58, 15 + Math.sqrt(magMm) * 25);
          xEyeFocus = Math.max(xLens + 34, Math.min(W - 20, xRetina + shift));
        }
      }

      // Compute inverted retinal chief landing height from off-axis object elevation!
      const offAxisTilt = isInf ? 0 : (cy - objTipY) * 0.36;
      const yRetinaChief = cy + offAxisTilt; // object tip ABOVE axis (objTipY < cy => cy - objTipY > 0) lands BELOW axis on retina!

      for (const ray of raySamples) {
        if (!ray.enabled || step < ray.stepNeed) continue;
        const s = ray.s;
        const ySpecHit = (isInf ? cy : objTipY * 0.35 + cy * 0.65) - s * bundleHalfSpec;
        const yStart = isInf ? cy - s * bundleHalfSpec : objTipY;

        // Incident ray segment (Object -> Spectacle or Scale break)
        if (!isUncorrGhost) {
          const xFirstStop = state.lensInserted && !spec.isZeroPower ? xSpec : xBreak - 5;
          ctx.save();
          ctx.strokeStyle = PALETTE.incidentAmber;
          ctx.lineWidth = this.hoveredSegment?.info.title === `${ray.name} (incident)` ? 2.8 : 1.75;
          ctx.beginPath();
          ctx.moveTo(xObj, yStart);
          ctx.lineTo(xFirstStop, ySpecHit);
          ctx.stroke();
          drawArrowHead(ctx, xObj, yStart, xFirstStop, ySpecHit, 0.52, 6.2, PALETTE.incidentAmber);
          ctx.restore();

          this.segments.push({
            x1: xObj,
            y1: yStart,
            x2: xFirstStop,
            y2: ySpecHit,
            info: {
              title: `${ray.name} (incident)`,
              origin: isInf ? 'Collimated wavefront from distant target (1/u = 0)' : `Object crest at R = ${(finiteObjM * 100).toFixed(0)} cm`,
              direction: 'Left to right in homogeneous air (straight line)',
              principle: 'Rectilinear propagation prior to optical refraction',
              kind: 'Physical light travel',
            },
          });

          // Refracted exterior segment between spectacle lens and scale break (Step >= 5)
          if (step >= 5 && state.lensInserted && !spec.isZeroPower) {
            let yBreakHit = ySpecHit;
            if (hasVirtual && xVirt !== null) {
              const virtOriginY = s === 0 ? virtTipY : virtTipY;
              const slope = (ySpecHit - (isInf ? cy : virtOriginY)) / Math.max(20, xSpec - xVirt);
              yBreakHit = ySpecHit + slope * (xBreak - 5 - xSpec);
            } else if (spec.outputClass === 'converging_real_prospective') {
              yBreakHit = ySpecHit + s * 11;
            }

            ctx.save();
            ctx.strokeStyle = PALETTE.refractedTeal;
            ctx.lineWidth = this.hoveredSegment?.info.title === `${ray.name} (post-spectacle)` ? 2.8 : 1.8;
            ctx.beginPath();
            ctx.moveTo(xSpec, ySpecHit);
            ctx.lineTo(xBreak - 5, yBreakHit);
            ctx.stroke();
            ctx.restore();

            this.segments.push({
              x1: xSpec,
              y1: ySpecHit,
              x2: xBreak - 5,
              y2: yBreakHit,
              info: {
                title: `${ray.name} (post-spectacle)`,
                origin: `Refracted at ${spec.P_D >= 0 ? '+' : ''}${spec.P_D.toFixed(2)} D ${spec.lensType} spectacle plane`,
                direction: spec.P_D < 0 ? 'Diverging outward as if emitted from virtual far-point image' : 'Reduced divergence matching accessible near point',
                principle: 'Thin-lens vergence addition B = 1/u + P',
                kind: 'Physical light travel',
              },
            });

            // Dashed virtual backward extension (Step >= 8 & showVirtualExtensions)
            if (step >= 8 && state.showVirtualExtensions && hasVirtual && xVirt !== null) {
              const targetVirtY = isInf ? cy : virtTipY;
              ctx.save();
              ctx.strokeStyle = PALETTE.virtualRose;
              ctx.lineWidth = this.hoveredSegment?.info.title === `${ray.name} (virtual extension)` ? 2.5 : 1.4;
              ctx.setLineDash([6, 4]);
              ctx.beginPath();
              ctx.moveTo(xSpec, ySpecHit);
              ctx.lineTo(xVirt, targetVirtY);
              ctx.stroke();
              ctx.restore();

              this.segments.push({
                x1: xSpec,
                y1: ySpecHit,
                x2: xVirt,
                y2: targetVirtY,
                info: {
                  title: `${ray.name} (virtual extension)`,
                  origin: 'Geometric backward sightline projected by the eye',
                  direction: 'Extended leftward to apparent intersection v',
                  principle: 'No photons travel backward here; this locates the virtual apparent object',
                  kind: 'Mathematical virtual back-projection',
                },
              });
            }
          }
        }

        // Intraocular refracted path through Cornea & Accommodating Lens to Retina (Step >= 5)
        if (step >= 5 && coupled.internalState === 'determined') {
          const yCorneaHit = cy - s * (pupHalfPx * 0.94);
          const yLensHit = cy - s * pupHalfPx;
          let yRetinaHit = yRetinaChief;

          if (xEyeFocus !== null) {
            if (xEyeFocus < xRetina) {
              const tPast = (xRetina - xEyeFocus) / Math.max(12, xEyeFocus - xLens);
              yRetinaHit = yRetinaChief + s * pupHalfPx * tPast;
            } else if (xEyeFocus > xRetina) {
              const tRet = (xRetina - xLens) / Math.max(12, xEyeFocus - xLens);
              yRetinaHit = yLensHit + (yRetinaChief - yLensHit) * tRet;
            }
          } else if (vitreousClass === 'diverging') {
            yRetinaHit = yRetinaChief - s * (pupHalfPx * 1.4);
          }

          ctx.save();
          ctx.strokeStyle = isUncorrGhost ? PALETTE.uncorrGhost : PALETTE.refractedTeal;
          ctx.lineWidth = isUncorrGhost ? 1.3 : this.hoveredSegment?.info.title === `${ray.name} (intraocular)` ? 2.8 : 1.85;
          if (isUncorrGhost) ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(xBreak + 5, yCorneaHit);
          ctx.lineTo(xCornea, yCorneaHit);
          ctx.lineTo(xLens, yLensHit);
          ctx.lineTo(xRetina, yRetinaHit);
          ctx.stroke();
          if (!isUncorrGhost && s !== 0) {
            drawArrowHead(ctx, xLens, yLensHit, xRetina, yRetinaHit, 0.56, 5.8, PALETTE.refractedTeal);
          }

          // Dotted behind-retina extrapolation when hyperopic/under-accommodated (`xEyeFocus > xRetina`)
          if (!isUncorrGhost && xEyeFocus !== null && xEyeFocus > xRetina) {
            ctx.strokeStyle = 'rgba(166, 84, 112, 0.55)';
            ctx.lineWidth = 1.25;
            ctx.setLineDash([2, 3]);
            ctx.beginPath();
            ctx.moveTo(xRetina, yRetinaHit);
            ctx.lineTo(xEyeFocus, yRetinaChief);
            ctx.stroke();
          }
          ctx.restore();

          if (!isUncorrGhost) {
            this.segments.push({
              x1: xCornea,
              y1: yCorneaHit,
              x2: xRetina,
              y2: yRetinaHit,
              info: {
                title: `${ray.name} (intraocular)`,
                origin: 'Refracted by fixed +43 D cornea and accommodating crystalline lens',
                direction: 'Converging through vitreous humour (n = 1.336) and terminating at the retina',
                principle: xEyeFocus === xRetina ? 'Conjugate sharp retinal focus achieved' : 'Non-zero retinal defocus creates a geometric blur circle',
                kind: 'Physical light travel',
              },
            });
          }
        }
      }

      // Draw inverted retinal arrow & blur bar at Step >= 9 / 10!
      if (!isUncorrGhost && coupled.internalState === 'determined') {
        if (step >= 9 && !isInf && Math.abs(yRetinaChief - cy) > 8) {
          drawAsymmetricBeacon(ctx, xRetina - 3, cy, yRetinaChief, { showMarkers: true });
        }
        if (step >= 10) {
          const blurMm = (coupled.blurDiameter_m ?? 0) * 1000;
          ctx.save();
          if (blurMm <= 1e-3) {
            ctx.fillStyle = PALETTE.retinaSharpTeal;
            ctx.beginPath();
            ctx.arc(xRetina, yRetinaChief, 4.5, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const halfBlurPx = Math.min(34, Math.max(5, blurMm * 32));
            ctx.strokeStyle = PALETTE.virtualRose;
            ctx.lineWidth = 3.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(xRetina, yRetinaChief - halfBlurPx);
            ctx.lineTo(xRetina, yRetinaChief + halfBlurPx);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    };

    if (state.compareUncorrected && state.lensInserted && !spec.isZeroPower) {
      traceSet(
        snapshot.uncorrectedComparison.focusOffset_m,
        snapshot.uncorrectedComparison.vitreousClass,
        true,
      );
    }
    traceSet(coupled.focusOffset_m, coupled.vitreousClass, false);

    // 7. Render Virtual Apparent Source ("What the eye thinks it is looking at", Step >= 8)
    if (step >= 8 && hasVirtual && xVirt !== null && virtDistFromCornea !== null) {
      ctx.save();
      const vTxt =
        state.distanceUnit === 'cm'
          ? `v = -${Math.round(Math.abs(spec.v_m!) * 100)} cm`
          : `v = -${Math.abs(spec.v_m!).toFixed(2)} m`;

      if (state.showWhatEyeThinks && !isInf) {
        drawAsymmetricBeacon(ctx, xVirt, cy, virtTipY, { ghost: true, showMarkers: false });
      } else {
        ctx.fillStyle = PALETTE.virtualRose;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(xVirt, cy, 5.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const lblX = Math.max(60, Math.min(xSpec - 65, xVirt));
      const lblY = cy + bundleHalfSpec + (W < 520 ? 45 : 32);
      ctx.strokeStyle = 'rgba(166, 84, 112, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xVirt, cy + 7);
      ctx.lineTo(lblX, lblY - 11);
      ctx.stroke();

      ctx.fillStyle = PALETTE.virtualRose;
      ctx.font = '700 11px "Manrope Variable", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        state.showWhatEyeThinks && W > 680 ? 'Apparent object' : 'Virtual image',
        lblX,
        lblY,
      );
      ctx.font = '500 10.5px "Manrope Variable", sans-serif';
      ctx.fillText(vTxt, lblX, lblY + 14);
      ctx.restore();
    }

    // 8. Top-left crisp instrument status badge
    ctx.save();
    const blurMm = coupled.blurDiameter_m !== null ? coupled.blurDiameter_m * 1000 : null;
    const sharp = blurMm !== null && blurMm <= 0.002;
    ctx.fillStyle = sharp ? PALETTE.retinaSharpTeal : PALETTE.ink;
    ctx.font = '600 12px "Manrope Variable", sans-serif';
    const headline =
      blurMm === null
        ? 'Isolated lens construction (eye unspecified)'
        : sharp
          ? 'Sharp retinal focus (0.000 mm blur)'
          : coupled.focusOffset_m !== null && coupled.focusOffset_m < 0
            ? `Focus in front of retina · ${blurMm.toFixed(3)} mm blur circle`
            : `Focus behind retina · ${blurMm.toFixed(3)} mm blur circle`;
    ctx.fillText(headline, 12, 24, W - 24);
    ctx.restore();
  }

  /** Dedicated Thin-Lens Explorer with Draggable Focal Points F & F' (Section 21). */
  private renderThinLensExplorer(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    state: OculisState,
  ): void {
    const cy = H * 0.5;
    const xLens = W * 0.46;
    const pxPerM = (W * 0.36) / 1.0;
    const f = state.thinLensFocal_m;
    const P = 1 / f;
    const uM = state.targetDistance_m === 'infinity' ? -1.1 : -Math.min(1.1, state.targetDistance_m);
    const xObj = xLens + uM * pxPerM;
    const objH = state.objectHeight_m * 760;

    this.xExtLeft = 36;
    this.xCorneaExterior = xLens;
    this.maxDisplayDistM = 1.15;

    // Principal axis
    ctx.strokeStyle = 'rgba(82, 99, 115, 0.45)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(20, cy);
    ctx.lineTo(W - 20, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Lens
    drawGlass(ctx, xLens, cy, 82, P);

    // Draggable Focal Points F & F'
    const xFPrime = xLens + f * pxPerM;
    const xF = xLens - f * pxPerM;
    for (const pt of [
      { x: xFPrime, lbl: 'F′ (drag)', draggable: true },
      { x: xF, lbl: 'F', draggable: false },
    ]) {
      ctx.fillStyle = PALETTE.champagne;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pt.x, cy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.ink;
      ctx.font = '600 11px "Manrope Variable", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pt.lbl, pt.x, cy + 20);
      if (pt.draggable) {
        this.handles.push({ kind: 'focal', x: pt.x, y: cy, r: 20 });
      }
    }

    // Object
    drawAsymmetricBeacon(ctx, xObj, cy, cy - objH, { label: `u = ${(uM * 100).toFixed(0)} cm`, showMarkers: true });
    this.handles.push({ kind: 'object_x', x: xObj, y: cy, r: 18 });

    // Thin lens image solution 1/v = 1/u + 1/f
    const invV = 1 / uM + P;
    const xRight = W - 24;

    // Principal Ray 1: Parallel -> through F'
    const slope1 = f > 0 ? objH / (f * pxPerM) : objH / (f * pxPerM);
    const yRight1 = cy - objH + slope1 * (xRight - xLens);
    ctx.strokeStyle = PALETTE.incidentAmber;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(xObj, cy - objH);
    ctx.lineTo(xLens, cy - objH);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.refractedTeal;
    ctx.beginPath();
    ctx.moveTo(xLens, cy - objH);
    ctx.lineTo(xRight, yRight1);
    ctx.stroke();

    // Principal Ray 2: Chief ray straight through optical centre
    const slope2 = objH / Math.max(12, xLens - xObj);
    const yRight2 = cy + slope2 * (xRight - xLens);
    ctx.strokeStyle = PALETTE.incidentAmber;
    ctx.beginPath();
    ctx.moveTo(xObj, cy - objH);
    ctx.lineTo(xLens, cy);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.refractedTeal;
    ctx.beginPath();
    ctx.moveTo(xLens, cy);
    ctx.lineTo(xRight, yRight2);
    ctx.stroke();

    if (Math.abs(invV) > 0.05) {
      const vM = 1 / invV;
      const xImg = xLens + vM * pxPerM;
      const mag = vM / uM;
      const imgTipY = cy - objH * mag;

      if (vM < 0) {
        // Dashed virtual back-projections
        ctx.strokeStyle = PALETTE.virtualRose;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(xLens, cy - objH);
        ctx.lineTo(xImg, imgTipY);
        ctx.moveTo(xLens, cy);
        ctx.lineTo(xImg, imgTipY);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (xImg > 20 && xImg < W - 20) {
        drawAsymmetricBeacon(ctx, xImg, cy, imgTipY, {
          ghost: vM < 0,
          label: `${vM < 0 ? 'Virtual' : 'Real'} v = ${(vM * 100).toFixed(0)} cm (m = ${mag.toFixed(2)}×)`,
          showMarkers: true,
        });
      }
    }

    ctx.fillStyle = PALETTE.ink;
    ctx.font = '600 12px "Manrope Variable", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      `Drag F′  ·  f = ${(f * 100).toFixed(1)} cm · P = ${P >= 0 ? '+' : ''}${P.toFixed(2)} D`,
      20,
      24,
    );
  }

  /** Isolated Experimental Bench with Draggable Receiving Screen (Section 21). */
  private renderScreenBench(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    state: OculisState,
  ): void {
    const cy = H * 0.5;
    const xSpec = W * 0.34;
    const maxScreenM = 2.4;
    const mapZ = (zM: number) => xSpec + (zM / maxScreenM) * (W * 0.58);

    const res = traceIsolatedSpectacleBundle({
      R_m: state.targetDistance_m,
      P_D: state.lensInserted ? state.trialPower_D : 0,
      e_m: 0,
      screenZ_m: state.screenZ_m,
    });

    ctx.strokeStyle = 'rgba(82, 99, 115, 0.45)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(20, cy);
    ctx.lineTo(W - 20, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Lens
    const P = state.lensInserted ? state.trialPower_D : 0;
    drawGlass(ctx, xSpec, cy, 74, P);

    const xScreen = mapZ(state.screenZ_m);
    // Draggable frosted receiving screen
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(xScreen, cy - 88);
    ctx.lineTo(xScreen, cy + 88);
    ctx.stroke();

    ctx.fillStyle = PALETTE.champagne;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(xScreen, cy + 94, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    this.handles.push({ kind: 'screen', x: xScreen, y: cy + 94, r: 22 });

    if (res.ok) {
      const d = res.value;
      const yScale = 2400;
      ctx.strokeStyle = PALETTE.refractedTeal;
      ctx.lineWidth = 1.8;
      for (const poly of d.physicalRays) {
        ctx.beginPath();
        poly.forEach((pt, idx) => {
          const px = Math.max(24, mapZ(pt.z_m));
          const py = Math.max(30, Math.min(H - 30, cy - pt.y_m * yScale));
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }

      if (d.virtualBackProjections.length > 0 && state.showVirtualExtensions) {
        ctx.strokeStyle = PALETTE.virtualRose;
        ctx.setLineDash([6, 4]);
        for (const seg of d.virtualBackProjections) {
          ctx.beginPath();
          ctx.moveTo(Math.max(24, mapZ(seg.from.z_m)), cy - seg.from.y_m * yScale);
          ctx.lineTo(Math.max(24, mapZ(seg.to.z_m)), cy - seg.to.y_m * yScale);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      ctx.fillStyle = PALETTE.ink;
      ctx.font = '600 12px "Manrope Variable", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        d.canCatchSharpImageOnScreen
          ? `Real focus  ·  z = +${(d.sharpScreenZ_m! * 100).toFixed(0)} cm · Current spot ${(d.screenSpotDiameter_m * 1000).toFixed(1)} mm`
          : `Virtual image  ·  No sharp focus on the screen`,
        20,
        24,
      );
    }

    ctx.fillStyle = PALETTE.slate;
    ctx.font = '600 11px "Manrope Variable", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Drag screen (z = +${(state.screenZ_m * 100).toFixed(0)} cm)`, Math.min(W - 80, xScreen), cy + 114);
  }
}

/**
 * Class XI Mathematical Bridge Graph (`DepthMode = 'graph'`), styled cleanly for Sakura Atelier Light!
 */
export function renderClassXIGraphSvg(state: OculisState, snapshot: DerivedOpticalSnapshot): string {
  const w = 520;
  const h = 210;
  const padL = 52;
  const padR = 20;
  const padT = 22;
  const padB = 38;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const E = snapshot.coupled.E_D ?? 0;
  const P = snapshot.effectivePower_D;
  const e = state.vertexDistance_m;
  const ci = snapshot.coupled.clearInterval;

  const mapX = (invR: number) => padL + (Math.max(0, Math.min(5, invR)) / 5) * pw;
  const mapY = (dem: number) => padT + ((6 - Math.max(-2, Math.min(6, dem))) / 8) * ph;

  const pts: string[] = [];
  for (let i = 0; i <= 50; i++) {
    const invR = (i / 50) * 5;
    const R_m = invR <= 1e-6 ? ('infinity' as const) : 1 / invR;
    if (R_m !== 'infinity' && R_m <= e + 0.02) continue;
    const res = evaluateCoupledEye({
      R_m,
      P_D: P,
      e_m: e,
      eye: { E_D: E, A_lens_max_D: snapshot.coupled.A_lens_max_D ?? 8 },
    });
    if (res.ok && res.value.extDemand_D !== null) {
      pts.push(`${mapX(invR).toFixed(1)},${mapY(res.value.extDemand_D).toFixed(1)}`);
    }
  }

  const curInvR = state.targetDistance_m === 'infinity' ? 0 : 1 / state.targetDistance_m;
  const curDem = snapshot.coupled.extDemand_D ?? 0;
  const roundedP = Math.round(P * 4) / 4;
  const roundingErr = Math.abs(P - roundedP);
  const yZero = mapY(0);
  const yMaxAmp = mapY(ci ? ci.A_ext_max_D : 4);

  return `
    <svg viewBox="0 0 ${w} ${h}" class="xi-graph-svg" role="img" aria-label="Class XI bridge graph of reciprocal distance versus external dioptre demand">
      <rect x="${padL}" y="${Math.min(yZero, yMaxAmp).toFixed(1)}" width="${pw}" height="${Math.abs(yZero - yMaxAmp).toFixed(1)}" fill="rgba(53,126,121,0.10)"/>
      <line x1="${padL}" y1="${yZero.toFixed(1)}" x2="${w - padR}" y2="${yZero.toFixed(1)}" stroke="rgba(25,43,59,0.22)" stroke-dasharray="3 3"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${h - padB}" stroke="rgba(25,43,59,0.34)"/>
      <line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="rgba(25,43,59,0.34)"/>
      <polyline points="${pts.join(' ')}" fill="none" stroke="#1F6B66" stroke-width="2.3"/>
      <circle cx="${mapX(curInvR).toFixed(1)}" cy="${mapY(curDem).toFixed(1)}" r="5" fill="#A65470" stroke="#FFFFFF" stroke-width="1.6"/>
      ${[0, 1, 2, 3, 4, 5].map((t) => `
        <text x="${mapX(t).toFixed(1)}" y="${h - padB + 15}" text-anchor="middle" fill="#526373" font-size="10">${t === 0 ? '0 (∞)' : `${t}`}</text>
      `).join('')}
      ${[-2, 0, 2, 4, 6].map((d) => `
        <text x="${padL - 8}" y="${(mapY(d) + 3).toFixed(1)}" text-anchor="end" fill="#526373" font-size="10">${d >= 0 ? `+${d}` : d}</text>
      `).join('')}
      <text x="${padL + pw / 2}" y="${h - 6}" text-anchor="middle" fill="#192B3B" font-size="11">Reciprocal distance 1/R (m⁻¹) · equal cm steps produce unequal D steps</text>
      <text x="${padL + 6}" y="${padT + 11}" fill="#1F6B66" font-size="10.5" font-weight="600">Accessible clear band · Exact P = ${P.toFixed(2)} D vs 0.25 D step ${roundedP.toFixed(2)} D (Δ = ${roundingErr.toFixed(3)} D)</text>
    </svg>
  `;
}
