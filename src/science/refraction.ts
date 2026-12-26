/**
 * Class XII Ray Optics Refraction Bench & Separate Optional Wave-Optics Extensions.
 *
 * Implements PHYSICS.md §Class XII (Ray optics) & §Extensions:
 * - Snell's law with local normal and total internal reflection (TIR) guard.
 * - Single spherical refracting surface power F = (n2 - n1) / r (underwater cornea vs flat air mask).
 * - Thin lensmaker's formula P = (n_lens / n_med - 1) * (1/R1 - 1/R2).
 * - Two thin lenses in contact (P1 + P2) and separated by t in air (P1 + P2 - t*P1*P2) with principal planes.
 * - Optional magnifier vs reading lens comparison and separate circular diffraction scale 1.22 * lambda / D.
 */

import { EPS, normalizeZero } from './constants.js';

export interface SnellInput {
  readonly n1: number;
  readonly n2: number;
  readonly incidence_deg: number;
}

export interface SnellResult {
  readonly incidence_deg: number;
  readonly refracted_deg: number | null;
  readonly criticalAngle_deg: number | null;
  readonly isTotalInternalReflection: boolean;
}

export function solveSnellRefraction(input: SnellInput): SnellResult {
  const inc = Math.max(0, Math.min(89.9, Math.abs(input.incidence_deg)));
  const rad1 = (inc * Math.PI) / 180;
  const sin2 = (input.n1 / input.n2) * Math.sin(rad1);
  const criticalAngle_deg =
    input.n1 > input.n2 ? (Math.asin(input.n2 / input.n1) * 180) / Math.PI : null;

  if (sin2 > 1 + EPS) {
    return {
      incidence_deg: inc,
      refracted_deg: null,
      criticalAngle_deg,
      isTotalInternalReflection: true,
    };
  }
  const refracted_deg = (Math.asin(Math.min(1, sin2)) * 180) / Math.PI;
  return {
    incidence_deg: inc,
    refracted_deg: normalizeZero(refracted_deg),
    criticalAngle_deg,
    isTotalInternalReflection: false,
  };
}

export interface SphericalSurfaceResult {
  readonly n1: number;
  readonly n2: number;
  readonly radius_m: number;
  readonly power_D: number;
  readonly focalLengthImage_m: number | null;
}

/** Single spherical surface power `F = (n2 - n1) / r` (metres, dioptres). */
export function solveSingleSphericalSurface(
  n1: number,
  n2: number,
  radius_m: number,
): SphericalSurfaceResult {
  const power_D = normalizeZero((n2 - n1) / radius_m);
  return {
    n1,
    n2,
    radius_m,
    power_D,
    focalLengthImage_m: Math.abs(power_D) <= EPS ? null : n2 / power_D,
  };
}

/** Explicitly simplified corneal front-surface presets (r = 7.8 mm, n_cornea = 1.376). */
export const CORNEA_MEDIUM_PRESETS = Object.freeze({
  air: Object.freeze({ label: 'Air (normal)', n1: 1.0, n2: 1.376, radius_m: 0.0078 }),
  water: Object.freeze({ label: 'Water (bare eye)', n1: 1.333, n2: 1.376, radius_m: 0.0078 }),
  airMask: Object.freeze({
    label: 'Flat air mask underwater (simplified)',
    n1: 1.0,
    n2: 1.376,
    radius_m: 0.0078,
  }),
});

export interface LensmakerInput {
  readonly nLens: number;
  readonly R1_m: number | 'infinity';
  readonly R2_m: number | 'infinity';
  readonly nMedium?: number;
}

export interface LensmakerResult {
  readonly power_D: number;
  readonly focalLength_m: number | null;
}

/** Thin lensmaker's equation `P = (nLens / nMedium - 1) * (1/R1 - 1/R2)`. */
export function solveLensmaker(input: LensmakerInput): LensmakerResult {
  const nMed = input.nMedium ?? 1.0;
  const invR1 = input.R1_m === 'infinity' ? 0 : 1 / input.R1_m;
  const invR2 = input.R2_m === 'infinity' ? 0 : 1 / input.R2_m;
  const power_D = normalizeZero((input.nLens / nMed - 1) * (invR1 - invR2));
  return {
    power_D,
    focalLength_m: Math.abs(power_D) <= EPS ? null : 1 / power_D,
  };
}

export interface TwoLensResult {
  readonly P1_D: number;
  readonly P2_D: number;
  readonly separation_m: number;
  readonly equivalentPower_D: number;
  readonly equivalentFocalLength_m: number | null;
  readonly backFocalLength_m: number | null;
  readonly isInContact: boolean;
}

/** Two thin lenses in air: `P_eq = P1 + P2 - t * P1 * P2`. */
export function solveTwoLensCombination(
  P1_D: number,
  P2_D: number,
  separation_m = 0,
): TwoLensResult {
  const t = Math.max(0, separation_m);
  const equivalentPower_D = normalizeZero(P1_D + P2_D - t * P1_D * P2_D);
  const isAfocal = Math.abs(equivalentPower_D) <= EPS;
  return {
    P1_D,
    P2_D,
    separation_m: t,
    equivalentPower_D,
    equivalentFocalLength_m: isAfocal ? null : 1 / equivalentPower_D,
    backFocalLength_m: isAfocal ? null : (1 - t * P1_D) / equivalentPower_D,
    isInContact: t <= EPS,
  };
}

export interface CircularDiffractionResult {
  readonly wavelength_nm: number;
  readonly aperture_m: number;
  /** First Airy dark ring angular radius `1.22 * lambda / D` in radians. */
  readonly angularRadius_rad: number;
  /** First Airy dark ring angular radius in arcminutes. */
  readonly angularRadius_arcmin: number;
  /** Airy central disc diameter on an emmetropic retina (~2 * b_eff * theta_diff, illustrative). */
  readonly retinalAiryDiameter_um: number;
}

/**
 * Separate wave-optics circular aperture diffraction scale (`1.22 * lambda / D`).
 * Keep strictly distinct from geometric ray-optics defocus blur.
 */
export function computeCircularDiffraction(
  wavelength_nm: number,
  aperture_m: number,
): CircularDiffractionResult {
  const lambda_m = wavelength_nm * 1e-9;
  const angularRadius_rad = (1.22 * lambda_m) / aperture_m;
  const angularRadius_arcmin = (angularRadius_rad * 180 * 60) / Math.PI;
  // Approximate angular-to-retinal scale using reduced focal length ~17 mm in air
  const retinalAiryDiameter_um = 2 * 0.017 * angularRadius_rad * 1e6;
  return {
    wavelength_nm,
    aperture_m,
    angularRadius_rad,
    angularRadius_arcmin,
    retinalAiryDiameter_um,
  };
}

export interface MagnifierComparisonResult {
  readonly P_D: number;
  readonly nearPoint_m: number;
  /** Relaxed eye simple magnifier angular magnification `M = D0 * P`. */
  readonly angularMagnificationRelaxed: number;
  /** Near-accommodated simple magnifier angular magnification `M = 1 + D0 * P`. */
  readonly angularMagnificationNear: number;
}

/** Compare simple magnifier angular magnification for a positive converging lens (`P > 0`). */
export function computeSimpleMagnifier(
  P_D: number,
  nearPoint_m = 0.25,
): MagnifierComparisonResult {
  const angularMagnificationRelaxed = Math.max(0, nearPoint_m * P_D);
  return {
    P_D,
    nearPoint_m,
    angularMagnificationRelaxed,
    angularMagnificationNear: 1 + angularMagnificationRelaxed,
  };
}
