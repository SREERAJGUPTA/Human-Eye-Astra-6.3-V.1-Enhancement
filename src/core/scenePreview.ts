/**
 * Coherent Courtyard & Origami Crane Perceptual Scene Renderer (`src/core/scenePreview.ts`)
 *
 * Implements Sections 09, 23, and 24:
 * - Evaluates BOTH the distant museum clock tower and the near vermilion origami crane under ONE shared eye state.
 * - Supports intuitive Before-vs-After split comparison (`splitUncorrected` renders uncorrected eye on left half
 *   and corrected spectacle view on right half with a brushed champagne divider!).
 * - Shows a delicate optical spectacle lens rim entering the view when a corrective lens is active.
 * - Caches Machado 2009 linear-sRGB CVD & twilight buffers offscreen for zero per-frame allocations.
 */

import assetsManifest from '../data/assets.json';
import {
  simulateCvdSrgb,
  type CvdType,
  type IlluminationRegime,
  type TwoLayerSceneResult,
} from '../science/index.js';

export interface ScenePreviewOptions {
  readonly twoLayer: TwoLayerSceneResult | null;
  readonly uncorrectedTwoLayer?: TwoLayerSceneResult | null;
  readonly splitBeforeAfter?: boolean;
  readonly lensActiveBadge?: string | null;
  readonly inverted180?: boolean;
  readonly showMarkers?: boolean;
  readonly cvdType?: CvdType;
  readonly cvdSeverity?: number;
  readonly illuminationRegime?: IlluminationRegime;
  readonly cataractScatter?: boolean;
  readonly lowPower?: boolean;
}

export function retinalBlurToCssPx(blurDiameter_m: number | null): number {
  if (blurDiameter_m === null || blurDiameter_m <= 1e-7) return 0;
  return Math.min(20, blurDiameter_m * 1000 * 30.0);
}

function assetUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.replace(/\/$/, '')}/${relPath}`;
}

export class ScenePreviewRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private courtyardImg = new Image();
  private craneImg = new Image();
  private courtyardLoaded = false;
  private craneLoaded = false;
  private onReady?: () => void;

  private cachedKey = '';
  private baseCourtyard: HTMLCanvasElement | null = null;
  private baseCrane: HTMLCanvasElement | null = null;
  private processedCourtyard: HTMLCanvasElement | null = null;
  private processedCrane: HTMLCanvasElement | null = null;
  private split = .5;
  private splitVisible = false;
  private splitHover = false;
  private dragPointer: number | null = null;
  private dragOffset = 0;
  private startX = 0;
  private ignoreClick = false;
  private lastOptions?: ScenePreviewOptions;
  private pendingFrame = 0;

  constructor(canvas: HTMLCanvasElement, onReady?: () => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable for ScenePreviewRenderer');
    this.ctx = ctx;
    this.onReady = onReady;

    const courtDeriv = Object.values(assetsManifest.assets.courtyard.derivatives);
    const craneDeriv = Object.values(assetsManifest.assets.crane.derivatives);
    const courtSrc = courtDeriv[courtDeriv.length - 1].path;
    const craneSrc = craneDeriv[0].path;

    this.courtyardImg.onload = () => {
      this.courtyardLoaded = true;
      this.baseCourtyard = this.makeScaledBase(this.courtyardImg, 1440);
      this.cachedKey = '';
      this.onReady?.();
    };
    this.craneImg.onload = () => {
      this.craneLoaded = true;
      this.baseCrane = this.makeScaledBase(this.craneImg, 384);
      this.cachedKey = '';
      this.onReady?.();
    };
    this.courtyardImg.src = assetUrl(courtSrc);
    this.craneImg.src = assetUrl(craneSrc);
  }

  private repaintSplit(): void {
    if (this.pendingFrame) return;
    this.pendingFrame = requestAnimationFrame(() => {
      this.pendingFrame = 0;
      if (this.lastOptions) this.render(this.lastOptions);
    });
  }

  resetSplit(): void {
    this.split = .5;
    this.repaintSplit();
  }

  enableSplitControl(): void {
    const canvas = this.canvas;
    const move = (fraction: number) => {
      this.split = Math.min(.92, Math.max(.08, fraction));
      this.repaintSplit();
    };
    const offset = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return event.clientX - rect.left - rect.width * this.split;
    };
    const highlight = (on: boolean) => {
      if (on === this.splitHover) return;
      this.splitHover = on;
      canvas.style.cursor = on ? 'ew-resize' : '';
      this.repaintSplit();
    };
    canvas.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      this.ignoreClick = false;
      if (!this.splitVisible || Math.abs(offset(event)) > 24) return;
      this.dragPointer = event.pointerId;
      this.dragOffset = offset(event);
      this.startX = event.clientX;
      const rect = canvas.getBoundingClientRect();
      this.ignoreClick = Math.abs(event.clientY - rect.top - rect.height * .43) < 24;
      canvas.setPointerCapture(event.pointerId);
      highlight(true);
    });
    canvas.addEventListener('pointermove', event => {
      if (!event.isPrimary || !this.splitVisible) return;
      if (event.pointerId === this.dragPointer) {
        if (Math.abs(event.clientX - this.startX) > 3) this.ignoreClick = true;
        if (!this.ignoreClick) return;
        const rect = canvas.getBoundingClientRect();
        move((event.clientX - rect.left - this.dragOffset) / rect.width);
      } else {
        highlight(Math.abs(offset(event)) <= 24);
      }
    });
    canvas.addEventListener('lostpointercapture', event => {
      if (event.pointerId !== this.dragPointer) return;
      this.dragPointer = null;
      highlight(false);
    });
    canvas.addEventListener('pointerleave', () => {
      if (this.dragPointer === null) highlight(false);
    });
    // A completed divider drag must never retarget the eye to the crane or tower.
    canvas.addEventListener('click', event => {
      if (this.ignoreClick) event.stopImmediatePropagation();
      this.ignoreClick = false;
    }, true);
    canvas.addEventListener('keydown', event => {
      if (!this.splitVisible) return;
      const keys: Record<string, number> = {
        ArrowLeft: this.split - .02, ArrowRight: this.split + .02,
        ArrowDown: this.split - .02, ArrowUp: this.split + .02, Home: .08, End: .92,
      };
      if (Object.hasOwn(keys, event.key)) {
        event.preventDefault();
        move(keys[event.key]);
      }
    });
  }

  private drawDivider(ctx: CanvasRenderingContext2D, w: number, h: number, mid: number, badge: string): void {
    ctx.save();
    ctx.shadowColor = '#192b3b70';
    ctx.shadowBlur = 5;
    ctx.fillStyle = '#FFFCF8';
    ctx.fillRect(mid - 1.5, 0, 3, h);
    ctx.fillStyle = '#C6A77B';
    ctx.fillRect(mid - .5, 0, 1, h);
    ctx.font = '650 12px "Manrope Variable", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [side, text] of ['Unaided', badge].entries()) {
      const width = ctx.measureText(text).width + 26;
      if ((side ? w - mid : mid) < width + 20) continue;
      const x = side ? w - 14 - width : 14;
      ctx.fillStyle = '#fffcf8f2';
      ctx.fillRect(x, 14, width, 29);
      ctx.fillStyle = side ? '#1F6661' : '#192B3B';
      ctx.shadowBlur = 0;
      ctx.fillText(text, x + width / 2, 29);
    }
    // Keep the wing marker visible below the grip, even on narrow screens.
    ctx.translate(mid, h * .43);
    ctx.shadowColor = '#192b3b77';
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 3;
    const r = this.splitHover ? 23 : 20;
    const enamel = ctx.createLinearGradient(0, -r, 0, r);
    enamel.addColorStop(0, '#fff');
    enamel.addColorStop(1, '#F3E7D6');
    ctx.fillStyle = enamel;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#AE8B57';
    ctx.stroke();
    ctx.strokeStyle = '#192B3B';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const sign of [-1, 1]) {
      ctx.moveTo(5 * sign, -4);
      ctx.lineTo(9 * sign, 0);
      ctx.lineTo(5 * sign, 4);
    }
    ctx.stroke();
    ctx.restore();
  }

  private makeScaledBase(img: HTMLImageElement, maxW: number): HTMLCanvasElement {
    const scale = Math.min(1, maxW / Math.max(1, img.naturalWidth));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    off.getContext('2d')!.drawImage(img, 0, 0, w, h);
    return off;
  }

  hitTest(normX: number, normY: number): 'near' | 'far' {
    if (normX >= 0.26 && normX <= 0.58 && normY >= 0.44 && normY <= 0.92) {
      return 'near';
    }
    return 'far';
  }

  private ensureProcessedBuffers(cvdType: CvdType, cvdSeverity: number, regime: IlluminationRegime): void {
    const key = `${cvdType}:${cvdSeverity.toFixed(2)}:${regime}`;
    if (key === this.cachedKey && this.processedCourtyard && this.processedCrane) return;
    this.cachedKey = key;

    const needsPixelPass = cvdType !== 'normal' || regime !== 'photopic';
    if (!needsPixelPass) {
      this.processedCourtyard = null;
      this.processedCrane = null;
      return;
    }

    if (this.courtyardLoaded) {
      this.processedCourtyard = this.processImage(this.courtyardImg, 640, cvdType, cvdSeverity, regime);
    }
    if (this.craneLoaded) {
      this.processedCrane = this.processImage(this.craneImg, 384, cvdType, cvdSeverity, regime);
    }
  }

  private processImage(
    img: HTMLImageElement,
    maxW: number,
    cvdType: CvdType,
    cvdSeverity: number,
    regime: IlluminationRegime,
  ): HTMLCanvasElement {
    const scale = Math.min(1, maxW / img.naturalWidth);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d')!;
    octx.drawImage(img, 0, 0, w, h);
    const imgData = octx.getImageData(0, 0, w, h);
    const d = imgData.data;

    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      let r = d[i] / 255;
      let g = d[i + 1] / 255;
      let b = d[i + 2] / 255;

      if (cvdType !== 'normal') {
        [r, g, b] = simulateCvdSrgb([r, g, b], cvdType, cvdSeverity);
      }

      if (regime === 'mesopic') {
        const scot = 0.08 * r + 0.62 * g + 0.30 * b;
        r = (r * 0.48 + scot * 0.52) * 0.72;
        g = (g * 0.56 + scot * 0.44) * 0.80;
        b = (b * 0.60 + scot * 0.40) * 0.88;
      } else if (regime === 'scotopic') {
        const scot = 0.04 * r + 0.64 * g + 0.32 * b;
        r = scot * 0.56;
        g = scot * 0.64;
        b = scot * 0.70;
      }

      d[i] = Math.round(Math.max(0, Math.min(1, r)) * 255);
      d[i + 1] = Math.round(Math.max(0, Math.min(1, g)) * 255);
      d[i + 2] = Math.round(Math.max(0, Math.min(1, b)) * 255);
    }

    octx.putImageData(imgData, 0, 0);
    return off;
  }

  private drawScenePass(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    dpr: number,
    scene: TwoLayerSceneResult | null,
    showMarkers: boolean,
  ): void {
    const farBlurPx = retinalBlurToCssPx(scene?.farLayer.blurDiameter_m ?? 0) * dpr;
    const nearBlurPx = retinalBlurToCssPx(scene?.nearLayer.blurDiameter_m ?? 0) * dpr;

    if (this.courtyardLoaded) {
      const src = this.processedCourtyard ?? this.baseCourtyard ?? this.courtyardImg;
      const srcW = src instanceof HTMLCanvasElement ? src.width : src.naturalWidth;
      const srcH = src instanceof HTMLCanvasElement ? src.height : src.naturalHeight;
      const scale = Math.max(w / srcW, h / srcH) * 1.06;
      const dw = srcW * scale;
      const dh = srcH * scale;
      const dx = (w - dw) / 2;
      const dy = (h - dh) * 0.42;

      ctx.save();
      if (farBlurPx > 0.25) {
        ctx.filter = `blur(${farBlurPx.toFixed(1)}px)`;
      }
      ctx.drawImage(src, dx, dy, dw, dh);
      ctx.restore();
    }

    if (this.craneLoaded) {
      const src = this.processedCrane ?? this.baseCrane ?? this.craneImg;
      const craneSize = Math.min(w * 0.40, h * 0.58);
      const cx = w * 0.42;
      const cy = h * 0.70;

      ctx.save();
      if (nearBlurPx > 0.25) {
        ctx.filter = `blur(${nearBlurPx.toFixed(1)}px)`;
      }
      ctx.drawImage(src, cx - craneSize / 2, cy - craneSize / 2, craneSize, craneSize);

      if (showMarkers) {
        ctx.filter = 'none';
        const r = Math.max(8, craneSize * 0.05);
        const wingX = cx + craneSize * 0.28;
        const wingY = cy - craneSize * 0.24;
        const beakX = cx - craneSize * 0.34;
        const beakY = cy - craneSize * 0.06;

        ctx.fillStyle = '#FFFCF8';
        ctx.strokeStyle = '#192B3B';
        ctx.lineWidth = Math.max(1.5, dpr);
        ctx.beginPath();
        ctx.arc(wingX, wingY, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#357E79';
        ctx.fillRect(beakX - r * 0.85, beakY - r * 0.85, r * 1.7, r * 1.7);
        ctx.strokeRect(beakX - r * 0.85, beakY - r * 0.85, r * 1.7, r * 1.7);

        ctx.font = `700 ${Math.round(r * 1.18)}px "Manrope Variable", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#192B3B';
        ctx.fillText('1', wingX, wingY + 0.5);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('2', beakX, beakY + 0.5);
      }
      ctx.restore();
    }
  }

  render(opts: ScenePreviewOptions): void {
    this.lastOptions = opts;
    const rect = this.canvas.getBoundingClientRect();
    const splitVisible = Boolean(opts.splitBeforeAfter && opts.uncorrectedTwoLayer && !opts.inverted180);
    if (this.splitVisible !== splitVisible) {
      this.splitVisible = splitVisible;
      if (splitVisible) {
        this.canvas.tabIndex = 0;
        this.canvas.setAttribute('role', 'slider');
        this.canvas.setAttribute('aria-valuemin', '8');
        this.canvas.setAttribute('aria-valuemax', '92');
      } else {
        for (const attr of ['role', 'tabindex', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext']) {
          this.canvas.removeAttribute(attr);
        }
      }
    }
    const dpr = Math.min(window.devicePixelRatio || 1, opts.lowPower ? 1 : 1.5);
    const w = Math.max(240, Math.round((rect.width || 420) * dpr));
    const h = Math.max(150, Math.round((rect.height || 240) * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#F3EFE6';
    ctx.fillRect(0, 0, w, h);

    const cvdType = opts.cvdType ?? 'normal';
    const cvdSeverity = opts.cvdSeverity ?? 1.0;
    const regime = opts.illuminationRegime ?? 'photopic';
    this.ensureProcessedBuffers(cvdType, cvdSeverity, regime);

    if (opts.inverted180) {
      ctx.translate(w, h);
      ctx.rotate(Math.PI);
    }

    const mid = Math.round(w * this.split);
    if (splitVisible && opts.uncorrectedTwoLayer) {
      // Left half: Unaided eye
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, mid, h);
      ctx.clip();
      this.drawScenePass(ctx, w, h, dpr, opts.uncorrectedTwoLayer, Boolean(opts.showMarkers));
      ctx.restore();

      // Right half: With corrective lens
      ctx.save();
      ctx.beginPath();
      ctx.rect(mid, 0, w - mid, h);
      ctx.clip();
      this.drawScenePass(ctx, w, h, dpr, opts.twoLayer, Boolean(opts.showMarkers));
      ctx.restore();

    } else {
      this.drawScenePass(ctx, w, h, dpr, opts.twoLayer, Boolean(opts.showMarkers));

      // Subtle optical spectacle rim frame indicator when a corrective lens is inserted in the optical path
      if (opts.lensActiveBadge && !opts.inverted180) {
        ctx.save();
        ctx.strokeStyle = 'rgba(53, 126, 121, 0.36)';
        ctx.lineWidth = Math.max(2, 2 * dpr);
        ctx.strokeRect(Math.round(6 * dpr), Math.round(6 * dpr), w - Math.round(12 * dpr), h - Math.round(12 * dpr));
        ctx.restore();
      }
    }

    if (opts.cataractScatter) {
      ctx.save();
      ctx.filter = 'none';
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.35, w * 0.04, w * 0.5, h * 0.45, w * 0.72);
      grad.addColorStop(0, 'rgba(252, 246, 234, 0.58)');
      grad.addColorStop(0.5, 'rgba(242, 234, 218, 0.38)');
      grad.addColorStop(1, 'rgba(228, 220, 206, 0.24)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    if (splitVisible) {
      const percent = Math.round(this.split * 100);
      this.canvas.setAttribute('aria-valuenow', String(percent));
      this.canvas.setAttribute('aria-valuetext', percent + '% unaided, ' + (100 - percent) + '% with lens');
      ctx.scale(dpr, dpr);
      this.drawDivider(ctx, w / dpr, h / dpr, mid / dpr, opts.lensActiveBadge || 'With lens');
    }
    ctx.restore();
  }
}
