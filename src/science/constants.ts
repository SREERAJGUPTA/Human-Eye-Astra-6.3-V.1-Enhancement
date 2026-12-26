import type { EyeInput, SchematicEyeParams } from './types.js';

/** Numerical guard for reciprocal limits, zero power, parallel output, and singularities. */
export const EPS = 1e-12;

/**
 * Labelled teaching design fixture calibrated for relaxed emmetropia (`PHYSICS.md`, `Oculis-Blueprint.md` §05).
 * Not a normative clinical patient measurement.
 * Yields `W(0) = 51.24710080 D`, `b(0) = 19.01857849 mm`, and 25 cm lens demand `5.58189484 D`.
 */
export const DEFAULT_SCHEMATIC_EYE: Readonly<SchematicEyeParams> = Object.freeze({
  C_D: 43.0,
  L_D: 19.0,
  h_m: 0.005,
  n: 1.336,
});

/** Nominal teaching pupil range (`m`). Kernel accepts any finite `pupil_m > 0`. */
export const PUPIL_BOUNDS_M = Object.freeze({
  min_m: 0.002,
  max_m: 0.007,
  default_m: 0.004,
});

/** Default textbook spectacle vertex spacing (`0 m`) and clinical extension (`12 mm`). */
export const DEFAULT_VERTEX_M = 0;
export const CLINICAL_VERTEX_M = 0.012;

/** Standard NCERT least distance of distinct vision (`25 cm`). */
export const DEFAULT_READING_DISTANCE_M = 0.25;

/**
 * Slider exploration bounds only (`PHYSICS.md` §Implementation details).
 * The optical kernel never silently clamps or rounds exact values outside this range.
 */
export const TRIAL_POWER_EXPLORE_RANGE_D = Object.freeze({
  min_D: -10.0,
  max_D: 10.0,
  coarseStep_D: 0.25,
  fineStep_D: 0.05,
});

/** Named teaching presets covering emmetropia, myopia, hyperopia, presbyopia, bifocal, and Discovery 5. */
export const EYE_PRESETS: Readonly<Record<string, Readonly<EyeInput>>> = Object.freeze({
  emmetrope: Object.freeze({ E_D: 0, A_lens_max_D: 8.0 }),
  myope2D: Object.freeze({ E_D: -2.0, A_lens_max_D: 8.0 }),
  myope5D: Object.freeze({ E_D: -5.0, A_lens_max_D: 8.0 }),
  hyperope2D: Object.freeze({ E_D: 2.0, A_lens_max_D: 8.0 }),
  presbyope1D: Object.freeze({ E_D: 0, A_lens_max_D: 1.0 }),
  myopicPresbyope: Object.freeze({ E_D: -2.0, A_lens_max_D: 2.0 }),
  nearPoint75cm: Object.freeze({ E_D: 0, N_uncorr_m: 0.75 }),
  nearPoint50cm: Object.freeze({ E_D: 0, N_uncorr_m: 0.5 }),
  bifocalMyope2D: Object.freeze({ E_D: -2.0, N_uncorr_m: 0.25 }),
  discovery5Hyperope: Object.freeze({ E_D: 2.0, A_lens_max_D: 4.0 }),
  discovery5Presbyope: Object.freeze({ E_D: 0, A_lens_max_D: 1.3080752238864903 }),
});

/** Convert centimetres to metres (exact boundary helper). */
export function cmToM(cm: number): number {
  return cm / 100;
}

/** Convert metres to centimetres. */
export function mToCm(m: number): number {
  return m * 100;
}

/** Convert millimetres to metres. */
export function mmToM(mm: number): number {
  return mm / 1000;
}

/** Convert metres to millimetres. */
export function mToMm(m: number): number {
  return m * 1000;
}

/** Circular aperture area `pi * (d/2)^2` in square metres (`m^2`). */
export function apertureArea_m2(pupilDiameter_m: number): number {
  const r = pupilDiameter_m / 2;
  return Math.PI * r * r;
}

/** Guard against `-0` artifacts in signed readouts. */
export function normalizeZero(value: number): number {
  return Math.abs(value) <= EPS ? 0 : value;
}

/** Exact corneal-to-spectacle vertex conversion for relaxed infinity correction: `P = E / (1 + e * E)`. */
export function cornealErrorToSpectaclePower_D(E_D: number, e_m: number): number {
  const denom = 1 + e_m * E_D;
  if (Math.abs(denom) <= EPS) {
    return Number.NaN;
  }
  return E_D / denom;
}
