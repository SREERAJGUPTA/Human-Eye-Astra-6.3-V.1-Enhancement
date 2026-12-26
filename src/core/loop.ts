/**
 * Single sleeping requestAnimationFrame scheduler and raw performance recorder (`src/core/loop.ts`).
 *
 * Rules from `Oculis-Blueprint.md` §07–§08 & `PHYSICS.md` §Measure delivery:
 * - Exactly ONE requestAnimationFrame owner across the entire application.
 * - Sleeps at 0% CPU when settled idle, when `document.hidden`, or when no visible task is active.
 * - Preserves ALL raw foreground callback deltas (including stalls > 120 ms) in a dedicated
 *   audit recorder exposed via `window.__OCULIS_PERF__`, completely separate from smoothed UI state.
 * - Tracks app render submissions separately from callbacks.
 * - Supports adaptive quality degradation/recovery with hysteresis (never oscillating).
 */

import type { QualityTier } from './state.js';

export interface LoopTask {
  readonly id: string;
  isActive(): boolean;
  /** Returns true if this task submitted a visual render/draw pass on this tick. */
  tick(dt_s: number, now_ms: number): boolean;
}

export interface PerfSegment {
  readonly type: 'visibility_hidden' | 'idle_sleep' | 'wake';
  readonly timestamp_ms: number;
}

export interface PerfTrialReport {
  readonly label: string;
  readonly startedAt_ms: number;
  readonly endedAt_ms: number;
  readonly elapsed_ms: number;
  readonly callbackCount: number;
  readonly renderSubmissions: number;
  readonly rawIntervals_ms: number[];
  readonly segments: PerfSegment[];
  readonly elapsedCallbackFps: number;
  readonly median_ms: number;
  readonly p95_ms: number;
  readonly p99_ms: number;
  readonly pctOver25ms: number;
  readonly pctOver50ms: number;
  readonly maxStall_ms: number;
}

export interface OculisPerfApi {
  startTrial(label: string): void;
  stopTrial(): PerfTrialReport | null;
  getIdleCallbackCount(): number;
  resetIdleCounter(): void;
  getQualityTier(): QualityTier;
  isRunning(): boolean;
}

declare global {
  interface Window {
    __OCULIS_PERF__?: OculisPerfApi;
  }
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

class SleepingScheduler {
  private tasks = new Map<string, LoopTask>();
  private rafId: number | null = null;
  private lastTickMs: number | null = null;
  private running = false;

  // Raw foreground audit recording (never clamped or smoothed!)
  private recording = false;
  private trialLabel = '';
  private trialStartMs = 0;
  private rawIntervals: number[] = [];
  private trialSegments: PerfSegment[] = [];
  private trialRenderSubmissions = 0;
  private trialLastCbMs: number | null = null;

  // Idle verification counter
  private idleCallbacks = 0;

  // Quality hysteresis state
  private qualityTier: QualityTier = 'high';
  private slowWindowStreak = 0;
  private fastWindowStreak = 0;
  private windowCount = 0;
  private windowSlowFrames = 0;
  private onQualityChange: ((tier: QualityTier) => void) | null = null;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        const now = performance.now();
        if (document.hidden) {
          if (this.recording) {
            this.trialSegments.push({ type: 'visibility_hidden', timestamp_ms: now });
          }
          this.stopInternal();
        } else {
          if (this.recording) {
            this.trialSegments.push({ type: 'wake', timestamp_ms: now });
            this.trialLastCbMs = null;
          }
          this.wake();
        }
      });
    }

    if (typeof window !== 'undefined') {
      window.__OCULIS_PERF__ = {
        startTrial: (label) => this.startTrial(label),
        stopTrial: () => this.stopTrial(),
        getIdleCallbackCount: () => this.idleCallbacks,
        resetIdleCounter: () => {
          this.idleCallbacks = 0;
        },
        getQualityTier: () => this.qualityTier,
        isRunning: () => this.running,
      };
    }
  }

  setQualityChangeHandler(fn: (tier: QualityTier) => void): void {
    this.onQualityChange = fn;
  }

  getDprCap(): number {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const cap =
      this.qualityTier === 'high' ? 1.75 : this.qualityTier === 'balanced' ? 1.35 : 1.0;
    return Math.min(dpr, cap);
  }

  register(task: LoopTask): () => void {
    this.tasks.set(task.id, task);
    this.wake();
    return () => {
      this.tasks.delete(task.id);
    };
  }

  wake(): void {
    if (typeof document !== 'undefined' && document.hidden) return;
    if (this.running) return;
    if (!this.hasActiveTask()) return;
    this.running = true;
    this.lastTickMs = null;
    if (this.recording) {
      this.trialSegments.push({ type: 'wake', timestamp_ms: performance.now() });
      this.trialLastCbMs = null;
    }
    this.rafId = requestAnimationFrame(this.frame);
  }

  startTrial(label: string): void {
    this.recording = true;
    this.trialLabel = label;
    this.trialStartMs = performance.now();
    this.rawIntervals = [];
    this.trialSegments = [];
    this.trialRenderSubmissions = 0;
    this.trialLastCbMs = null;
  }

  stopTrial(): PerfTrialReport | null {
    if (!this.recording) return null;
    this.recording = false;
    const endedAt_ms = performance.now();
    const elapsed_ms = Math.max(1, endedAt_ms - this.trialStartMs);
    const sorted = [...this.rawIntervals].sort((a, b) => a - b);
    const n = sorted.length;
    const over25 = sorted.filter((v) => v > 25).length;
    const over50 = sorted.filter((v) => v > 50).length;

    return {
      label: this.trialLabel,
      startedAt_ms: this.trialStartMs,
      endedAt_ms,
      elapsed_ms,
      callbackCount: n + (n > 0 ? 1 : 0),
      renderSubmissions: this.trialRenderSubmissions,
      rawIntervals_ms: [...this.rawIntervals],
      segments: [...this.trialSegments],
      elapsedCallbackFps: n > 0 ? (n / elapsed_ms) * 1000 : 0,
      median_ms: percentile(sorted, 50),
      p95_ms: percentile(sorted, 95),
      p99_ms: percentile(sorted, 99),
      pctOver25ms: n > 0 ? (100 * over25) / n : 0,
      pctOver50ms: n > 0 ? (100 * over50) / n : 0,
      maxStall_ms: n > 0 ? sorted[n - 1] : 0,
    };
  }

  private hasActiveTask(): boolean {
    for (const task of this.tasks.values()) {
      if (task.isActive()) return true;
    }
    return false;
  }

  private stopInternal(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.running = false;
    this.lastTickMs = null;
  }

  private frame = (now_ms: number): void => {
    this.rafId = null;
    this.idleCallbacks++;

    // Record raw unsmoothed interval BEFORE clamping integration dt!
    if (this.recording) {
      if (this.trialLastCbMs !== null) {
        this.rawIntervals.push(now_ms - this.trialLastCbMs);
      }
      this.trialLastCbMs = now_ms;
    }

    const rawDtMs = this.lastTickMs === null ? 16.67 : now_ms - this.lastTickMs;
    this.lastTickMs = now_ms;
    // Clamp only simulation integration dt (never the audit rawIntervals!)
    const dt_s = Math.min(0.05, Math.max(0.001, rawDtMs / 1000));

    let anyActive = false;
    let submitted = false;
    for (const task of this.tasks.values()) {
      if (task.isActive()) {
        anyActive = true;
        if (task.tick(dt_s, now_ms)) {
          submitted = true;
        }
      }
    }

    if (submitted && this.recording) {
      this.trialRenderSubmissions++;
    }

    // Hysteresis quality controller (60-frame evaluation windows; 3 slow windows to degrade, 8 fast to upgrade)
    if (submitted && rawDtMs < 200) {
      this.windowCount++;
      if (rawDtMs > 24) this.windowSlowFrames++;
      if (this.windowCount >= 60) {
        const slowFrac = this.windowSlowFrames / this.windowCount;
        if (slowFrac > 0.15) {
          this.slowWindowStreak++;
          this.fastWindowStreak = 0;
          if (this.slowWindowStreak >= 3) {
            this.stepQuality(-1);
            this.slowWindowStreak = 0;
          }
        } else if (slowFrac < 0.02) {
          this.fastWindowStreak++;
          this.slowWindowStreak = 0;
          if (this.fastWindowStreak >= 8) {
            this.stepQuality(+1);
            this.fastWindowStreak = 0;
          }
        } else {
          this.slowWindowStreak = 0;
          this.fastWindowStreak = 0;
        }
        this.windowCount = 0;
        this.windowSlowFrames = 0;
      }
    }

    if (anyActive && !(typeof document !== 'undefined' && document.hidden)) {
      this.rafId = requestAnimationFrame(this.frame);
    } else {
      if (this.recording) {
        this.trialSegments.push({ type: 'idle_sleep', timestamp_ms: now_ms });
      }
      this.stopInternal();
    }
  };

  private stepQuality(delta: -1 | 1): void {
    const order: QualityTier[] = ['low', 'balanced', 'high'];
    const cur = order.indexOf(this.qualityTier);
    const nextIdx = Math.max(0, Math.min(order.length - 1, cur + delta));
    if (nextIdx !== cur) {
      this.qualityTier = order[nextIdx];
      this.onQualityChange?.(this.qualityTier);
    }
  }
}

export const scheduler = new SleepingScheduler();
