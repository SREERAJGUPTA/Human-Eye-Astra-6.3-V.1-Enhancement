/**
 * Restrained Sakura Botanical Drift & Hero Pupil Illumination Overlay (`src/ui/HeroPetalsCanvas.ts`)
 *
 * Strictly obeys Sections 02 & 05:
 * - Confined exclusively to the opening `#explore` hero (zero petals near controls, calculations, or ray diagrams).
 * - Pre-bakes 3 tiny offscreen Sakura petal sprites at startup (zero per-frame heap allocations).
 * - Registers into the single sleeping `scheduler`, pauses immediately via `IntersectionObserver` when
 *   scrolled out of view, and disables motion under `prefers-reduced-motion`.
 */

import { scheduler } from '../core/loop.js';
import { store } from '../core/state.js';

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  scale: number;
  wobblePhase: number;
  spriteIdx: number;
  opacity: number;
}

function createPetalSprite(fillHex: string, veinHex: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.save();
  ctx.translate(24, 26);

  // Classic notched Prunus × yedoensis Sakura petal silhouette
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.bezierCurveTo(-14, 10, -16, -8, -5, -17);
  ctx.lineTo(-1.5, -13);
  ctx.lineTo(1.5, -17);
  ctx.bezierCurveTo(16, -8, 14, 10, 0, 16);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, -18, 0, 16);
  grad.addColorStop(0, fillHex);
  grad.addColorStop(1, '#FFF8FA');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = veinHex;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, 13);
  ctx.quadraticCurveTo(-2, 0, -2, -10);
  ctx.moveTo(0, 13);
  ctx.quadraticCurveTo(2, 1, 3, -9);
  ctx.stroke();

  ctx.restore();
  return c;
}

export class HeroPetalsCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sprites: HTMLCanvasElement[];
  private petals: Petal[] = [];
  private visible = true;
  private width = 1280;
  private height = 800;
  private io: IntersectionObserver | null = null;
  private unregister: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable for HeroPetalsCanvas');
    this.ctx = ctx;

    this.sprites = [
      createPetalSprite('rgba(238, 192, 208, 0.88)', 'rgba(186, 118, 142, 0.25)'),
      createPetalSprite('rgba(246, 214, 225, 0.82)', 'rgba(186, 118, 142, 0.18)'),
      createPetalSprite('rgba(232, 183, 200, 0.78)', 'rgba(166, 84, 112, 0.22)'),
    ];

    this.handleResize();
    this.seedPetals();

    if (typeof IntersectionObserver !== 'undefined') {
      this.io = new IntersectionObserver(
        (entries) => {
          this.visible = Boolean(entries[0]?.isIntersecting);
          if (this.visible) scheduler.wake();
        },
        { threshold: 0.02 },
      );
      this.io.observe(canvas);
    }

    this.unregister = scheduler.register({
      id: 'hero-sakura-petals',
      isActive: () => {
        const s = store.getState();
        return this.visible && !s.reducedMotion && !s.lowPowerMode && !s.screenshotMode;
      },
      tick: (dt_s) => this.tick(dt_s),
    });

    // Draw one quiet static composition immediately for reduced-motion / screenshot arrivals
    this.drawStatic();
  }

  handleResize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.width = Math.max(320, rect.width || window.innerWidth);
    this.height = Math.max(320, rect.height || window.innerHeight);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawStatic();
  }

  private seedPetals(): void {
    // Only 8 gently drifting petals across the upper-left-to-mid atmospheric field
    const seeds = [
      { x: 0.11, y: 0.18, s: 0.62, sp: 0 },
      { x: 0.24, y: 0.12, s: 0.48, sp: 1 },
      { x: 0.36, y: 0.28, s: 0.56, sp: 2 },
      { x: 0.18, y: 0.46, s: 0.44, sp: 1 },
      { x: 0.48, y: 0.16, s: 0.52, sp: 0 },
      { x: 0.62, y: 0.11, s: 0.40, sp: 2 },
      { x: 0.07, y: 0.64, s: 0.50, sp: 0 },
      { x: 0.42, y: 0.58, s: 0.38, sp: 1 },
    ];
    this.petals = seeds.map((sd, i) => ({
      x: sd.x * this.width,
      y: sd.y * this.height,
      vx: 10 + (i % 3) * 4.5,
      vy: 13 + (i % 4) * 3.8,
      rot: i * 0.85,
      vRot: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 3) * 0.1),
      scale: sd.s,
      wobblePhase: i * 1.3,
      spriteIdx: sd.sp,
      opacity: 0.46 + (i % 3) * 0.14,
    }));
  }

  private drawStatic(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    for (const p of this.petals) {
      const sp = this.sprites[p.spriteIdx];
      ctx.save();
      ctx.globalAlpha = p.opacity;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(p.scale, p.scale * (0.78 + 0.22 * Math.cos(p.wobblePhase)));
      ctx.drawImage(sp, -24, -24);
      ctx.restore();
    }
  }

  private tick(dt_s: number): boolean {
    for (const p of this.petals) {
      p.wobblePhase += dt_s * 1.35;
      p.x += (p.vx + Math.sin(p.wobblePhase) * 7.5) * dt_s;
      p.y += p.vy * dt_s;
      p.rot += p.vRot * dt_s;

      if (p.y > this.height + 32 || p.x > this.width + 32) {
        p.x = -24 + Math.random() * (this.width * 0.42);
        p.y = -28;
      }
    }
    this.drawStatic();
    return true;
  }

  dispose(): void {
    this.unregister?.();
    this.io?.disconnect();
  }
}
