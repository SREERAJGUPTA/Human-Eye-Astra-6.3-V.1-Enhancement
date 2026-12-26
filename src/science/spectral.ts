/**
 * Verified CIE Spectral Sensitivity, Biphasic Adaptation, Purkinje Twilight Race,
 * and Machado et al. (2009) Linear-sRGB Color Vision Deficiency Simulation.
 *
 * Data provenance:
 * - CIE 2006 2-deg LMS cone fundamentals (energy), CIE V(lambda), CIE V'(lambda)
 *   loaded directly from `data/derived/spectral-fixtures.json` (CC BY-SA 4.0).
 *   S-cone values above 615 nm are strictly `null` (never fabricated).
 * - Machado et al. (2009) precomputed linear-sRGB matrices loaded directly from
 *   `data/derived/cvd-machado-fixtures.json`.
 */

import spectralData from '../../data/derived/spectral-fixtures.json' with { type: 'json' };
import cvdData from '../../data/derived/cvd-machado-fixtures.json' with { type: 'json' };
import { PUPIL_BOUNDS_M } from './constants.js';

export type IlluminationRegime = 'photopic' | 'mesopic' | 'scotopic';
export type AdaptationDirection = 'bright_to_dark' | 'dark_to_bright';
export type CvdType = 'normal' | 'protanopia' | 'deuteranopia' | 'tritanopia';

export interface SpectralRow {
  readonly nm: number;
  readonly L: number;
  readonly M: number;
  readonly S: number | null;
  readonly V: number;
  readonly Vprime: number;
}

export interface SpectralSample extends SpectralRow {
  readonly inRange: boolean;
  readonly sAvailable: boolean;
}

export interface AdaptationState {
  readonly timeMin: number;
  readonly direction: AdaptationDirection;
  /** Illustrative cone half-saturation constant H_cone (dimensionless energy units). */
  readonly H_cone: number;
  /** Illustrative rod-proxy half-saturation constant H_rod (dimensionless energy units). */
  readonly H_rod: number;
  /** Relative log10 sensitivity gain from fully light-adapted baseline (0 = bright-adapted). */
  readonly coneLogSensitivity: number;
  readonly rodLogSensitivity: number;
  /** Dominant visual channel at threshold for this adaptation instant. */
  readonly thresholdDominant: 'cones' | 'rods';
}

export interface ReceptorResponseInput {
  readonly wavelength_nm: number;
  /** Relative radiant energy I >= 0 (0 = darkness). */
  readonly radiantEnergy: number;
  /** Effective pupil diameter in metres (reference 0.004 m). Applied once via (p / p_ref)^2. */
  readonly pupil_m?: number;
  readonly adaptationTimeMin?: number;
  readonly adaptationDirection?: AdaptationDirection;
}

export interface ReceptorChannelResult {
  /** Receptor drive Q_i = I * (p / p_ref)^2 * s_i(lambda), or null if spectral data unavailable. */
  readonly drive: number | null;
  /** Illustrative saturating response magnitude R_i = Q_i / (Q_i + H_i) in [0, 1), or null. */
  readonly response: number | null;
  /** Local incremental contrast operating efficiency 4*Q*H / (Q + H)^2 in [0, 1], low when saturated. */
  readonly contrastEfficiency: number | null;
  readonly isSaturated: boolean;
}

export interface ReceptorResponseResult {
  readonly sample: SpectralSample;
  readonly apertureFactor: number;
  readonly adaptation: AdaptationState;
  readonly L: ReceptorChannelResult;
  readonly M: ReceptorChannelResult;
  readonly S: ReceptorChannelResult;
  readonly rodProxy: ReceptorChannelResult;
  readonly photopicLuminance: number;
  readonly scotopicLuminance: number;
}

export interface TwilightRaceResult {
  readonly wlA_nm: number;
  readonly wlB_nm: number;
  /** Energy ratio E_B / E_A required so patch A and patch B match under photopic V(lambda). */
  readonly equalPhotopicEnergyRatio_B_over_A: number;
  /** Relative photopic luminance ratio (always 1.0 by construction). */
  readonly photopicRatio_A_over_B: number;
  /** Relative scotopic luminance ratio (V'(A)/V(A)) / (V'(B)/V(B)) at fixed energy ratio. */
  readonly scotopicRatio_A_over_B: number;
  /** Current effective display brightness ratio blended by regime (explicitly labelled qualitative in mesopic). */
  readonly effectiveRatio_A_over_B: number;
  readonly regime: IlluminationRegime;
  readonly isMesopicQualitativeBlend: boolean;
}

export const SPECTRAL_GRID: readonly SpectralRow[] = spectralData.grid_5nm_400_700;
export const SPECTRAL_MIN_NM = 400;
export const SPECTRAL_MAX_NM = 700;
export const S_CONE_MAX_NM = 615;

/**
 * Sample CIE 2006 2-deg LMS, photopic V(lambda), and scotopic V'(lambda) on [400, 700] nm
 * using CIE's recommended linear interpolation. Strictly returns `S: null` above 615 nm.
 */
export function sampleSpectralSensitivity(wavelength_nm: number): SpectralSample {
  if (!Number.isFinite(wavelength_nm) || wavelength_nm < SPECTRAL_MIN_NM || wavelength_nm > SPECTRAL_MAX_NM) {
    return {
      nm: wavelength_nm,
      L: 0,
      M: 0,
      S: null,
      V: 0,
      Vprime: 0,
      inRange: false,
      sAvailable: false,
    };
  }

  const pos = (wavelength_nm - SPECTRAL_MIN_NM) / 5;
  const idx0 = Math.floor(pos);
  const idx1 = Math.min(SPECTRAL_GRID.length - 1, idx0 + 1);
  const t = pos - idx0;

  const r0 = SPECTRAL_GRID[idx0];
  const r1 = SPECTRAL_GRID[idx1];

  const lerp = (a: number, b: number) => a + (b - a) * t;
  const sAvailable =
    wavelength_nm <= S_CONE_MAX_NM &&
    r0.S !== null &&
    (t === 0 || r1.S !== null);
  const S = sAvailable
    ? t === 0
      ? r0.S!
      : lerp(r0.S!, r1.S!)
    : null;

  return {
    nm: wavelength_nm,
    L: lerp(r0.L, r1.L),
    M: lerp(r0.M, r1.M),
    S,
    V: lerp(r0.V, r1.V),
    Vprime: lerp(r0.Vprime, r1.Vprime),
    inRange: true,
    sAvailable,
  };
}

/**
 * Illustrative biphasic dark / light adaptation model calibrated to human psychophysics (PMC8031473):
 * - Dark adaptation (`bright_to_dark`, t in [0, 40] min):
 *   - Cones recover rapidly (tau = 2.0 min, ~2.0 log10 units, plateau by ~6-8 min).
 *   - Rods recover slowly (tau = 8.8 min, ~4.5 log10 units), overtaking cones at ~9-10 min
 *     (Kohlrausch rod-cone break) and approaching full scotopic recovery by 30-40 min.
 * - Light adaptation (`dark_to_bright`, t in [0, 40] min):
 *   - Rapid upward shift of half-saturation constants H_i back to bright-adapted operating levels
 *     (tau_cone = 0.6 min, tau_rod = 1.2 min).
 */
export function evaluateAdaptation(
  timeMin: number,
  direction: AdaptationDirection = 'bright_to_dark',
): AdaptationState {
  const t = Math.max(0, Math.min(40, Number.isFinite(timeMin) ? timeMin : 0));

  // Baseline log10 half-saturation levels (illustrative relative radiant energy units):
  // Bright-adapted: H_cone = 10^0.6 (~3.98), H_rod = 10^1.4 (~25.1, bleached)
  // Dark-adapted:   H_cone = 10^-1.4 (~0.040, 2.0 log gain), H_rod = 10^-3.2 (~0.00063, 4.6 log gain)
  const coneBrightLog = 0.6;
  const coneDarkLog = -1.4;
  const rodBrightLog = 1.4;
  const rodDarkLog = -3.2;

  let coneLogH: number;
  let rodLogH: number;

  if (direction === 'bright_to_dark') {
    const fCone = 1 - Math.exp(-t / 2.0);
    const fRod = 1 - Math.exp(-t / 8.8);
    coneLogH = coneBrightLog + (coneDarkLog - coneBrightLog) * fCone;
    rodLogH = rodBrightLog + (rodDarkLog - rodBrightLog) * fRod;
  } else {
    const fCone = 1 - Math.exp(-t / 0.6);
    const fRod = 1 - Math.exp(-t / 1.2);
    coneLogH = coneDarkLog + (coneBrightLog - coneDarkLog) * fCone;
    rodLogH = rodDarkLog + (rodBrightLog - rodDarkLog) * fRod;
  }

  const H_cone = Math.pow(10, coneLogH);
  const H_rod = Math.pow(10, rodLogH);

  return {
    timeMin: t,
    direction,
    H_cone,
    H_rod,
    coneLogSensitivity: coneBrightLog - coneLogH,
    rodLogSensitivity: rodBrightLog - rodLogH,
    thresholdDominant: H_rod < H_cone ? 'rods' : 'cones',
  };
}

function channelResponse(drive: number | null, H: number): ReceptorChannelResult {
  if (drive === null) {
    return { drive: null, response: null, contrastEfficiency: null, isSaturated: false };
  }
  if (drive <= 0) {
    return { drive: 0, response: 0, contrastEfficiency: 0, isSaturated: false };
  }
  const denom = drive + H;
  const response = drive / denom;
  const contrastEfficiency = (4 * drive * H) / (denom * denom);
  return {
    drive,
    response,
    contrastEfficiency,
    isSaturated: response > 0.92,
  };
}

/**
 * Evaluate narrowband photoreceptor drive Q_i and illustrative saturating response R_i.
 * Zero radiant input strictly yields zero drive and zero response.
 */
export function evaluateReceptorResponse(input: ReceptorResponseInput): ReceptorResponseResult {
  const sample = sampleSpectralSensitivity(input.wavelength_nm);
  const energy = Math.max(0, Number.isFinite(input.radiantEnergy) ? input.radiantEnergy : 0);
  const pupil_m = input.pupil_m ?? PUPIL_BOUNDS_M.default_m;
  const apertureFactor = Math.pow(pupil_m / PUPIL_BOUNDS_M.default_m, 2);
  const adaptation = evaluateAdaptation(
    input.adaptationTimeMin ?? 0,
    input.adaptationDirection ?? 'bright_to_dark',
  );

  const effectiveEnergy = energy * apertureFactor;
  const qL = effectiveEnergy * sample.L;
  const qM = effectiveEnergy * sample.M;
  const qS = sample.S === null ? null : effectiveEnergy * sample.S;
  const qRod = effectiveEnergy * sample.Vprime;

  return {
    sample,
    apertureFactor,
    adaptation,
    L: channelResponse(qL, adaptation.H_cone),
    M: channelResponse(qM, adaptation.H_cone),
    S: channelResponse(qS, adaptation.H_cone),
    rodProxy: channelResponse(qRod, adaptation.H_rod),
    photopicLuminance: effectiveEnergy * sample.V,
    scotopicLuminance: effectiveEnergy * sample.Vprime,
  };
}

/**
 * Purkinje Twilight Race (`Oculis-Blueprint.md` Discovery 4):
 * Equalizes two narrowband wavelengths (default 510 nm vs 630 nm) by photopic V(lambda),
 * holds their radiant energy ratio fixed, and evaluates relative brightness under illumination drop.
 */
export function computeTwilightRace(
  wlA_nm = 510,
  wlB_nm = 630,
  /** 1.0 = full photopic daylight, 0.5 = mesopic twilight, 0.0 = full scotopic dark-adapted. */
  photopicWeight = 0.0,
): TwilightRaceResult {
  const a = sampleSpectralSensitivity(wlA_nm);
  const b = sampleSpectralSensitivity(wlB_nm);
  const w = Math.max(0, Math.min(1, photopicWeight));

  const energyRatioBOverA = b.V > 0 ? a.V / b.V : 1;
  const scotopicA = 1.0 * a.Vprime;
  const scotopicB = energyRatioBOverA * b.Vprime;
  const scotopicRatioAOverB = scotopicB > 0 ? scotopicA / scotopicB : Infinity;

  const regime: IlluminationRegime =
    w >= 0.85 ? 'photopic' : w <= 0.15 ? 'scotopic' : 'mesopic';

  // Log-linear qualitative teaching blend in mesopic zone, exact 1.0 in photopic and exact CIE ratio in scotopic.
  const effectiveRatioAOverB = Math.pow(scotopicRatioAOverB, 1 - w);

  return {
    wlA_nm,
    wlB_nm,
    equalPhotopicEnergyRatio_B_over_A: energyRatioBOverA,
    photopicRatio_A_over_B: 1.0,
    scotopicRatio_A_over_B: scotopicRatioAOverB,
    effectiveRatio_A_over_B: effectiveRatioAOverB,
    regime,
    isMesopicQualitativeBlend: regime === 'mesopic',
  };
}

/**
 * Illustrative display-sRGB swatch approximation for a narrowband wavelength in [400, 700] nm.
 * For visual swatch cueing only; sRGB displays cannot reproduce true monochromatic spectra.
 */
export function wavelengthToApproxSrgb(nm: number): [number, number, number] {
  const w = Math.max(380, Math.min(700, nm));
  let r = 0, g = 0, b = 0;
  if (w < 440) {
    r = -(w - 440) / (440 - 380);
    b = 1;
  } else if (w < 490) {
    g = (w - 440) / (490 - 440);
    b = 1;
  } else if (w < 510) {
    g = 1;
    b = -(w - 510) / (510 - 490);
  } else if (w < 580) {
    r = (w - 510) / (580 - 510);
    g = 1;
  } else if (w < 645) {
    r = 1;
    g = -(w - 645) / (645 - 580);
  } else {
    r = 1;
  }
  const att = w < 420 ? 0.35 + (0.65 * (w - 380)) / 40 : w > 660 ? 0.35 + (0.65 * (700 - w)) / 40 : 1.0;
  return [
    Math.pow(Math.max(0, r * att), 0.8),
    Math.pow(Math.max(0, g * att), 0.8),
    Math.pow(Math.max(0, b * att), 0.8),
  ];
}

// =========================================================================
// MACHADO ET AL. (2009) COLOR VISION DEFICIENCY TRANSFORM (LINEAR sRGB)
// =========================================================================

export type Matrix3x3 = readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
];

const IDENTITY_3X3: Matrix3x3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/** Exact IEC 61966-2-1 sRGB [0,1] -> linear RGB [0,1]. */
export function srgbToLinear(c: number): number {
  const cl = Math.max(0, Math.min(1, c));
  return cl <= 0.04045 ? cl / 12.92 : Math.pow((cl + 0.055) / 1.055, 2.4);
}

/** Exact IEC 61966-2-1 linear RGB -> clamped sRGB [0,1]. */
export function linearToSrgb(c: number): number {
  const cl = Math.max(0, Math.min(1, c));
  return cl <= 0.0031308 ? 12.92 * cl : 1.055 * Math.pow(cl, 1 / 2.4) - 0.055;
}

/**
 * Return Machado et al. (2009) 3x3 linear-sRGB simulation matrix (column-vector orientation).
 * Interpolates linearly between adjacent 0.1-step precomputed physiological matrices.
 */
export function getMachadoMatrix(type: CvdType, severity = 1.0): Matrix3x3 {
  const s = Math.max(0, Math.min(1, Number.isFinite(severity) ? severity : 0));
  if (type === 'normal' || s <= 1e-9) return IDENTITY_3X3;

  const tableKey =
    type === 'protanopia' ? 'protan' : type === 'deuteranopia' ? 'deutan' : 'tritan';
  const table = cvdData.matrices[tableKey] as unknown as Record<string, Matrix3x3>;

  const scaled = s * 10;
  const i0 = Math.floor(scaled);
  const i1 = Math.min(10, i0 + 1);
  const frac = scaled - i0;

  const m0 = table[(i0 / 10).toFixed(1)];
  const m1 = table[(i1 / 10).toFixed(1)];
  if (frac <= 1e-9 || i0 === i1) return m0;

  return [
    [
      m0[0][0] + (m1[0][0] - m0[0][0]) * frac,
      m0[0][1] + (m1[0][1] - m0[0][1]) * frac,
      m0[0][2] + (m1[0][2] - m0[0][2]) * frac,
    ],
    [
      m0[1][0] + (m1[1][0] - m0[1][0]) * frac,
      m0[1][1] + (m1[1][1] - m0[1][1]) * frac,
      m0[1][2] + (m1[1][2] - m0[1][2]) * frac,
    ],
    [
      m0[2][0] + (m1[2][0] - m0[2][0]) * frac,
      m0[2][1] + (m1[2][1] - m0[2][1]) * frac,
      m0[2][2] + (m1[2][2] - m0[2][2]) * frac,
    ],
  ];
}

/** Transform an sRGB triplet [0..1] via Machado et al. (2009) in linear sRGB space. */
export function simulateCvdSrgb(
  srgb: readonly [number, number, number],
  type: CvdType,
  severity = 1.0,
): [number, number, number] {
  if (type === 'normal' || severity <= 1e-9) {
    return [srgb[0], srgb[1], srgb[2]];
  }
  const m = getMachadoMatrix(type, severity);
  const rL = srgbToLinear(srgb[0]);
  const gL = srgbToLinear(srgb[1]);
  const bL = srgbToLinear(srgb[2]);
  return [
    linearToSrgb(m[0][0] * rL + m[0][1] * gL + m[0][2] * bL),
    linearToSrgb(m[1][0] * rL + m[1][1] * gL + m[1][2] * bL),
    linearToSrgb(m[2][0] * rL + m[2][1] * gL + m[2][2] * bL),
  ];
}
