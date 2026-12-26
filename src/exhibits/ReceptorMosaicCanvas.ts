/**
 * Functional Photoreceptor Cross-Section & Mosaic Simulation (`src/exhibits/ReceptorMosaicCanvas.ts`)
 *
 * Implements Section 10 ("Retina — A Journey Into the Microscopic World"):
 * - Clean, museum-grade scientific diagram on warm porcelain (#FFFCF8), never "glowing RGB lightbulbs".
 * - Preserves the exact direction of incident light (top/vitreous -> down through inner neurons -> outer segments)
 *   and neural processing (bottom outer segments -> up through bipolar -> ganglion axons).
 * - Compares Peripheral retina (dense rods + L/M/S cones), Central Foveola (packed cones, 0 rods, foveal pit),
 *   and Nasal Optic Disc (exiting axons, 0 rods, 0 cones).
 * - Distinguishes baseline biological tissue colors from opt-in explanatory false-colour response coding.
 */

import { wavelengthToApproxSrgb } from '../science/index.js';
import type { DerivedOpticalSnapshot, OculisState } from '../core/state.js';

interface CellSpec {
  readonly kind: 'rod' | 'L' | 'M' | 'S';
  readonly xNorm: number;
}

const PERIPHERAL_CELLS: readonly CellSpec[] = [
  { kind: 'rod', xNorm: 0.06 }, { kind: 'rod', xNorm: 0.10 }, { kind: 'S', xNorm: 0.15 },
  { kind: 'rod', xNorm: 0.20 }, { kind: 'rod', xNorm: 0.24 }, { kind: 'rod', xNorm: 0.28 },
  { kind: 'L', xNorm: 0.33 }, { kind: 'rod', xNorm: 0.38 }, { kind: 'rod', xNorm: 0.42 },
  { kind: 'M', xNorm: 0.47 }, { kind: 'rod', xNorm: 0.52 }, { kind: 'rod', xNorm: 0.56 },
  { kind: 'rod', xNorm: 0.60 }, { kind: 'L', xNorm: 0.65 }, { kind: 'rod', xNorm: 0.70 },
  { kind: 'rod', xNorm: 0.74 }, { kind: 'M', xNorm: 0.79 }, { kind: 'rod', xNorm: 0.84 },
  { kind: 'rod', xNorm: 0.88 }, { kind: 'S', xNorm: 0.93 },
];

const FOVEOLA_CELLS: readonly CellSpec[] = [
  { kind: 'L', xNorm: 0.07 }, { kind: 'M', xNorm: 0.13 }, { kind: 'L', xNorm: 0.19 },
  { kind: 'L', xNorm: 0.25 }, { kind: 'M', xNorm: 0.31 }, { kind: 'L', xNorm: 0.37 },
  { kind: 'M', xNorm: 0.43 }, { kind: 'L', xNorm: 0.49 }, { kind: 'M', xNorm: 0.55 },
  { kind: 'L', xNorm: 0.61 }, { kind: 'L', xNorm: 0.67 }, { kind: 'M', xNorm: 0.73 },
  { kind: 'L', xNorm: 0.79 }, { kind: 'M', xNorm: 0.85 }, { kind: 'L', xNorm: 0.91 },
];

export class ReceptorMosaicCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable for ReceptorMosaicCanvas');
    this.ctx = ctx;
  }

  render(state: OculisState, snapshot: DerivedOpticalSnapshot): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, state.lowPowerMode ? 1 : 2);
    const W = Math.max(300, rect.width || 560);
    const H = Math.max(240, rect.height || 340);
    const pw = Math.round(W * dpr);
    const ph = Math.round(H * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Warm Porcelain Histological Ground
    ctx.fillStyle = '#FFFCF8';
    ctx.fillRect(0, 0, W, H);

    const r = snapshot.receptor;
    const [sr, sg, sb] = wavelengthToApproxSrgb(state.wavelength_nm);
    const beamRgba = `rgba(${Math.round(sr * 235)}, ${Math.round(sg * 235)}, ${Math.round(sb * 235)}, ${Math.min(0.22, 0.05 + state.radiantEnergy * 0.05).toFixed(2)})`;

    // Incident light wash from top (vitreous humour side)
    if (state.radiantEnergy > 0.01) {
      const grad = ctx.createLinearGradient(0, 0, 0, H * 0.82);
      grad.addColorStop(0, beamRgba);
      grad.addColorStop(1, 'rgba(255,252,248,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H * 0.84);
    }

    // Layer 1 (bottom): Pigmented RPE & Choriocapillaris bed
    const yRpe = H - 46;
    if (state.retinaRegion !== 'disc') {
      ctx.fillStyle = '#5E3D31';
      ctx.fillRect(16, yRpe, W - 32, 18);
      ctx.fillStyle = '#8C4A3E';
      ctx.fillRect(16, yRpe + 18, W - 32, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 10px "Manrope Variable", sans-serif';
      ctx.fillText('Retinal pigment epithelium (absorbs uncaptured photons)', 24, yRpe + 12);
    } else {
      // Optic disc exit gap in RPE/sclera (lamina cribrosa)
      ctx.fillStyle = '#5E3D31';
      ctx.fillRect(16, yRpe, W * 0.24, 18);
      ctx.fillRect(W * 0.76, yRpe, W * 0.24 - 16, 18);
    }

    // Top inner ganglion / nerve fibre layer
    const yGanglion = 54;
    ctx.strokeStyle = 'rgba(154, 101, 30, 0.35)';
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(18, 22 + k * 4);
      if (state.retinaRegion === 'disc') {
        ctx.bezierCurveTo(W * 0.42, 22 + k * 4, W * 0.48, H * 0.55, W * 0.5, H - 16);
      } else {
        ctx.lineTo(W - 18, 22 + k * 4);
      }
      ctx.stroke();
    }

    if (state.retinaRegion === 'disc') {
      // Draw bundle of axons diving posteriorly out through the optic disc with ZERO rods or cones!
      ctx.strokeStyle = '#9A651E';
      ctx.lineWidth = 2;
      for (let i = -5; i <= 5; i++) {
        const startX = i < 0 ? 24 : W - 24;
        const turnX = W * 0.5 + i * 7;
        ctx.beginPath();
        ctx.moveTo(startX, 32 + Math.abs(i) * 4);
        ctx.quadraticCurveTo(turnX, 90, turnX, H - 14);
        ctx.stroke();
      }
      ctx.fillStyle = '#192B3B';
      ctx.font = '700 13px "Manrope Variable", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Nasal optic disc · Zero rods and zero cones', W * 0.5, H * 0.48);
      ctx.fillStyle = '#526373';
      ctx.font = '500 11.5px "Manrope Variable", sans-serif';
      ctx.fillText('Ganglion axons exit here to form the optic nerve (physiological blind spot)', W * 0.5, H * 0.48 + 20);
      ctx.restore();
      return;
    }

    // Inner ganglion & bipolar somas (displaced laterally in central foveola pit!)
    const isFoveola = state.retinaRegion === 'foveola';
    ctx.fillStyle = 'rgba(198, 167, 123, 0.24)';
    ctx.strokeStyle = 'rgba(25, 43, 59, 0.26)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 11; i++) {
      const xn = 0.08 + (i / 10) * 0.84;
      if (isFoveola && xn > 0.26 && xn < 0.74) continue; // foveal pit clears inner neurons aside!
      const cx = xn * W;
      ctx.beginPath();
      ctx.arc(cx, yGanglion, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx + 5, yGanglion + 44, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (isFoveola) {
      ctx.fillStyle = '#526373';
      ctx.font = '600 11px "Manrope Variable", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Foveal pit (inner neurons pushed aside for direct light access)', W * 0.5, yGanglion + 18);
    }

    // Render Photoreceptor Array (Rods & L/M/S Cones) pointing downward into RPE!
    const cells = isFoveola ? FOVEOLA_CELLS : PERIPHERAL_CELLS;
    const yInnerSeg = H - 138;
    const yOuterTop = H - 104;
    const yOuterBot = yRpe - 3;

    const getResp = (kind: CellSpec['kind']): number => {
      if (kind === 'rod') return r.rodProxy.response ?? 0;
      if (kind === 'L') return r.L.response ?? 0;
      if (kind === 'M') return r.M.response ?? 0;
      return r.S.response ?? 0;
    };

    const falseColors: Record<CellSpec['kind'], string> = {
      rod: '#42586E',
      L: '#A65470',
      M: '#1F6B66',
      S: '#6B4C9A',
    };

    for (const cell of cells) {
      const cx = 24 + cell.xNorm * (W - 48);
      const resp = getResp(cell.kind);

      // Cell soma & inner segment (natural warm histological ivory-taupe)
      ctx.fillStyle = '#E7DDD0';
      ctx.strokeStyle = 'rgba(25, 43, 59, 0.35)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(cx, yInnerSeg, cell.kind === 'rod' ? 4.2 : 6.2, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Outer segment (cylindrical rod vs tapered conical cone)
      let outerFill = cell.kind === 'rod' ? '#CFC5B7' : '#DFC8B4';
      if (state.showRelativeResponse) {
        // Restrained explanatory false-colour fill modulated by actual CIE response magnitude (never glowing neon)
        outerFill = falseColors[cell.kind];
      }

      ctx.save();
      ctx.fillStyle = outerFill;
      ctx.globalAlpha = state.showRelativeResponse ? 0.20 + resp * 0.80 : 0.92;
      ctx.beginPath();
      if (cell.kind === 'rod') {
        ctx.roundRect(cx - 3.4, yOuterTop, 6.8, yOuterBot - yOuterTop, 2);
      } else {
        const wTop = isFoveola ? 4.6 : 6.8;
        ctx.moveTo(cx - wTop, yOuterTop);
        ctx.lineTo(cx + wTop, yOuterTop);
        ctx.lineTo(cx + 1.8, yOuterBot);
        ctx.lineTo(cx - 1.8, yOuterBot);
        ctx.closePath();
      }
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = 'rgba(25, 43, 59, 0.36)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Channel letter label on cones & activity bar tick so colour is never the sole cue!
      if (cell.kind !== 'rod') {
        ctx.fillStyle = '#192B3B';
        ctx.font = '700 9.5px "Manrope Variable", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(cell.kind, cx, yInnerSeg + 3);
      }

      // Subtle upward hyperpolarization meter line proportional to response
      if (resp > 0.04) {
        ctx.strokeStyle = state.showRelativeResponse ? falseColors[cell.kind] : 'rgba(31, 107, 102, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, yInnerSeg - 14);
        ctx.lineTo(cx, yInnerSeg - 14 - resp * 26);
        ctx.stroke();
      }
    }

    // Explanatory false-colour status badge when enabled
    ctx.fillStyle = '#526373';
    ctx.font = '600 10.5px "Manrope Variable", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      state.showRelativeResponse
        ? `Explanatory false colour active · λ = ${state.wavelength_nm.toFixed(0)} nm (cells hyperpolarize; they do not emit light)`
        : `Anatomical tint · λ = ${state.wavelength_nm.toFixed(0)} nm (enable false colour above to colour-code L, M, S, and rod response)`,
      20,
      16,
    );

    ctx.restore();
  }
}
