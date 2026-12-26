import {
  DEFAULT_VERTEX_M,
  EPS,
  TRIAL_POWER_EXPLORE_RANGE_D,
  normalizeZero,
} from './constants.js';
import type {
  CrossingRelation,
  DistanceCorrectionInput,
  DistanceCorrectionResult,
  DistanceInput,
  InverseObjectInput,
  InverseObjectResult,
  LensType,
  NearCorrectionInput,
  NearCorrectionResult,
  OutputClass,
  SpectacleForwardInput,
  SpectacleResult,
  ValidationResult,
} from './types.js';

function validateVertex(e_m: number): ValidationResult<number> {
  if (!Number.isFinite(e_m)) {
    return { ok: false, code: 'NON_FINITE_INPUT', message: 'Vertex distance e must be finite.' };
  }
  if (e_m < 0) {
    return {
      ok: false,
      code: 'INVALID_VERTEX_DISTANCE',
      message: 'Vertex distance e must be non-negative (e >= 0 m).',
    };
  }
  return { ok: true, value: e_m };
}

function validateFiniteDistanceAgainstVertex(
  dist_m: number,
  e_m: number,
  label: string,
): ValidationResult<number> {
  if (!Number.isFinite(dist_m)) {
    return {
      ok: false,
      code: 'NON_FINITE_INPUT',
      message: `${label} must be a finite number (use 'infinity' for optical infinity).`,
    };
  }
  if (dist_m <= 0) {
    return {
      ok: false,
      code: 'NON_POSITIVE_DISTANCE',
      message: `${label} must be strictly positive (> 0 m).`,
    };
  }
  if (dist_m <= e_m + EPS) {
    return {
      ok: false,
      code: 'DISTANCE_NOT_GREATER_THAN_VERTEX',
      message: `${label} (${dist_m} m) must exceed spectacle vertex spacing e (${e_m} m).`,
    };
  }
  return { ok: true, value: dist_m };
}

function validateDistanceInput(
  R_m: DistanceInput,
  e_m: number,
  label: string,
): ValidationResult<DistanceInput> {
  if (R_m === 'infinity') {
    return { ok: true, value: 'infinity' };
  }
  return validateFiniteDistanceAgainstVertex(R_m, e_m, label);
}

/**
 * Forward signed thin-lens spectacle evaluation under NCERT New Cartesian sign convention.
 *
 * - Light travels left to right (`u = -(R - e)` for finite `R > e`; `1/u = 0` at `'infinity'`).
 * - Outgoing vergence in air: `B = P + 1/u`.
 * - Classifies zero-power identity, diverging virtual image, parallel output, and converging
 *   prospective real focus (including pre-corneal crossing, corneal singularity `v = e`, and eye interception).
 */
export function solveSpectacleForward(
  input: SpectacleForwardInput,
): ValidationResult<SpectacleResult> {
  const e_m = input.e_m ?? DEFAULT_VERTEX_M;
  const vCheck = validateVertex(e_m);
  if (!vCheck.ok) return vCheck;

  if (!Number.isFinite(input.P_D)) {
    return { ok: false, code: 'NON_FINITE_INPUT', message: 'Lens power P must be finite.' };
  }

  const rCheck = validateDistanceInput(input.R_m, e_m, 'Object distance R');
  if (!rCheck.ok) return rCheck;

  const P_D = normalizeZero(input.P_D);
  const isZeroPower = Math.abs(P_D) <= EPS;
  const lensType: LensType = isZeroPower
    ? 'plano'
    : P_D < 0
      ? 'diverging'
      : 'converging';
  const f_m = isZeroPower ? null : 1 / P_D;
  const isPowerOutsideExploreRange =
    P_D < TRIAL_POWER_EXPLORE_RANGE_D.min_D - EPS ||
    P_D > TRIAL_POWER_EXPLORE_RANGE_D.max_D + EPS;

  const isInf = input.R_m === 'infinity';
  const u_m = isInf ? null : -(input.R_m - e_m);
  const invU_D = isInf ? 0 : -1 / (input.R_m - e_m);
  const B_D = normalizeZero(P_D + invU_D);

  // Zero-power identity: bundle passes unchanged; apparent source coincides with real object.
  if (isZeroPower) {
    if (isInf) {
      return {
        ok: true,
        value: {
          u_m: null,
          invU_D: 0,
          B_D: 0,
          P_D: 0,
          e_m,
          isZeroPower: true,
          isPowerOutsideExploreRange: false,
          outputClass: 'parallel',
          crossingRelation: 'none',
          v_m: null,
          apparentDistanceFromEye_m: null,
          magnification: null,
          f_m: null,
          lensType: 'plano',
        },
      };
    }
    return {
      ok: true,
      value: {
        u_m,
        invU_D,
        B_D: invU_D,
        P_D: 0,
        e_m,
        isZeroPower: true,
        isPowerOutsideExploreRange: false,
        outputClass: 'diverging_virtual',
        crossingRelation: 'none',
        v_m: u_m,
        apparentDistanceFromEye_m: input.R_m,
        magnification: 1,
        f_m: null,
        lensType: 'plano',
      },
    };
  }

  // Parallel output (tagged singular reciprocal boundary B = 0).
  if (Math.abs(B_D) <= EPS) {
    return {
      ok: true,
      value: {
        u_m,
        invU_D,
        B_D: 0,
        P_D,
        e_m,
        isZeroPower: false,
        isPowerOutsideExploreRange,
        outputClass: 'parallel',
        crossingRelation: 'none',
        v_m: null,
        apparentDistanceFromEye_m: null,
        magnification: null,
        f_m,
        lensType,
      },
    };
  }

  const v_m = 1 / B_D;
  const magnification = u_m === null ? null : v_m / u_m;

  // Diverging outgoing bundle -> virtual image on object side (v < 0).
  if (B_D < -EPS) {
    const outputClass: OutputClass = 'diverging_virtual';
    return {
      ok: true,
      value: {
        u_m,
        invU_D,
        B_D,
        P_D,
        e_m,
        isZeroPower: false,
        isPowerOutsideExploreRange,
        outputClass,
        crossingRelation: 'none',
        v_m,
        apparentDistanceFromEye_m: e_m - v_m,
        magnification,
        f_m,
        lensType,
      },
    };
  }

  // Converging outgoing bundle -> prospective real focus of isolated spectacle (v > 0).
  const denomCornea = 1 - e_m * B_D;
  let crossingRelation: CrossingRelation;
  if (Math.abs(denomCornea) <= EPS || Math.abs(v_m - e_m) <= EPS) {
    crossingRelation = 'at_cornea_singularity';
  } else if (v_m < e_m) {
    crossingRelation = 'crosses_before_cornea';
  } else {
    crossingRelation = 'intercepted_by_eye';
  }

  return {
    ok: true,
    value: {
      u_m,
      invU_D,
      B_D,
      P_D,
      e_m,
      isZeroPower: false,
      isPowerOutsideExploreRange,
      outputClass: 'converging_real_prospective',
      crossingRelation,
      v_m,
      apparentDistanceFromEye_m: null,
      magnification,
      f_m,
      lensType,
    },
  };
}

/**
 * Solve diverging spectacle power bringing optical infinity (or a finite target `R_m > F_m`)
 * to a real myopic far point `F_m`.
 *
 * Canonical infinity answer: `P = -1 / (F - e)`.
 */
export function solveDistanceCorrection(
  input: DistanceCorrectionInput,
): ValidationResult<DistanceCorrectionResult> {
  const e_m = input.e_m ?? DEFAULT_VERTEX_M;
  const R_m = input.R_m ?? 'infinity';

  const vCheck = validateVertex(e_m);
  if (!vCheck.ok) return vCheck;

  const fCheck = validateFiniteDistanceAgainstVertex(input.F_m, e_m, 'Far point F');
  if (!fCheck.ok) return fCheck;

  const rCheck = validateDistanceInput(R_m, e_m, 'Target distance R');
  if (!rCheck.ok) return rCheck;

  // If target is already inside or at the clear far point, no diverging lens is needed.
  if (R_m !== 'infinity' && R_m <= input.F_m + EPS) {
    const spec = solveSpectacleForward({ R_m, P_D: 0, e_m });
    if (!spec.ok) return spec;
    return {
      ok: true,
      value: {
        P_D: 0,
        isCorrectionNeeded: false,
        isBoundaryLimit: Math.abs(R_m - input.F_m) <= EPS,
        spectacle: spec.value,
      },
    };
  }

  const invU_D = R_m === 'infinity' ? 0 : -1 / (R_m - e_m);
  const v_m = -(input.F_m - e_m);
  const P_D = normalizeZero(1 / v_m - invU_D);
  const spec = solveSpectacleForward({ R_m, P_D, e_m });
  if (!spec.ok) return spec;

  return {
    ok: true,
    value: {
      P_D,
      isCorrectionNeeded: true,
      isBoundaryLimit: true,
      spectacle: spec.value,
    },
  };
}

/**
 * Solve boundary reading power for reading at `R_m` with receded near point `N_m`.
 *
 * Explicitly distinguishes whether `N_m` was measured:
 * - `'uncorrected'` (default): `P_near = 1/(R - e) - 1/(N - e)` (or `0` when `R >= N`),
 *   and if `P_dist_D` is supplied at the same lens plane `e`, `ADD = P_near - P_dist_D`.
 * - `'distance_corrected'`: `N_m` was measured through `P_dist_D` at plane `e`.
 *   Matching outgoing vergence `B_min = P_dist_D - 1/(N_corr - e)` at plane `e` gives
 *   incremental `ADD = 1/(R - e) - 1/(N_corr - e)` (or `0` if `R >= N_corr`) and
 *   `P_near = P_dist_D + ADD` without subtracting `P_dist_D` twice.
 */
export function solveNearCorrection(
  input: NearCorrectionInput,
): ValidationResult<NearCorrectionResult> {
  const e_m = input.e_m ?? DEFAULT_VERTEX_M;
  const basis = input.nearPointBasis ?? 'uncorrected';

  const vCheck = validateVertex(e_m);
  if (!vCheck.ok) return vCheck;

  const nCheck = validateFiniteDistanceAgainstVertex(input.N_m, e_m, 'Near point N');
  if (!nCheck.ok) return nCheck;

  const rCheck = validateFiniteDistanceAgainstVertex(input.R_m, e_m, 'Reading distance R');
  if (!rCheck.ok) return rCheck;

  if (input.P_dist_D !== undefined && !Number.isFinite(input.P_dist_D)) {
    return {
      ok: false,
      code: 'NON_FINITE_INPUT',
      message: 'Distance power P_dist must be finite when provided.',
    };
  }

  if (basis === 'distance_corrected') {
    if (input.P_dist_D === undefined) {
      return {
        ok: false,
        code: 'MISSING_DISTANCE_POWER_FOR_CORRECTED_NEAR_POINT',
        message:
          'Distance lens power P_dist_D is required when near point N was measured through distance correction.',
      };
    }
    const alreadyClear = input.R_m >= input.N_m - EPS;
    const add_D = alreadyClear
      ? 0
      : normalizeZero(1 / (input.R_m - e_m) - 1 / (input.N_m - e_m));
    const P_near_D = normalizeZero(input.P_dist_D + add_D);
    const spec = solveSpectacleForward({ R_m: input.R_m, P_D: P_near_D, e_m });
    if (!spec.ok) return spec;

    return {
      ok: true,
      value: {
        P_near_D,
        add_D,
        nearPointBasis: basis,
        isPlusRequired: add_D > EPS,
        isBoundaryLimit: !alreadyClear || Math.abs(input.R_m - input.N_m) <= EPS,
        spectacle: spec.value,
      },
    };
  }

  // Uncorrected near point basis (default).
  const alreadyClear = input.R_m >= input.N_m - EPS;
  const P_near_D = alreadyClear
    ? 0
    : normalizeZero(1 / (input.R_m - e_m) - 1 / (input.N_m - e_m));
  const add_D =
    input.P_dist_D !== undefined ? normalizeZero(P_near_D - input.P_dist_D) : null;
  const spec = solveSpectacleForward({ R_m: input.R_m, P_D: P_near_D, e_m });
  if (!spec.ok) return spec;

  return {
    ok: true,
    value: {
      P_near_D,
      add_D,
      nearPointBasis: basis,
      isPlusRequired: P_near_D > EPS,
      isBoundaryLimit: !alreadyClear || Math.abs(input.R_m - input.N_m) <= EPS,
      spectacle: spec.value,
    },
  };
}

/**
 * Inverse problem: given spectacle power `P_D` and desired virtual image distance `T_virtual_m > e_m`
 * from the corneal plane (`v = -(T - e)`), solve `1/u = 1/v - P`.
 *
 * Classifies `1/u > 0` (`u > 0`, virtual object) as `'VIRTUAL_OBJECT_OUTSIDE_REAL_PROBLEM'`
 * rather than returning a non-physical negative object distance.
 */
export function solveInverseObjectDistance(
  input: InverseObjectInput,
): ValidationResult<InverseObjectResult> {
  const e_m = input.e_m ?? DEFAULT_VERTEX_M;
  const vCheck = validateVertex(e_m);
  if (!vCheck.ok) return vCheck;

  if (!Number.isFinite(input.P_D)) {
    return { ok: false, code: 'NON_FINITE_INPUT', message: 'Lens power P must be finite.' };
  }

  const tCheck = validateFiniteDistanceAgainstVertex(
    input.T_virtual_m,
    e_m,
    'Virtual image target distance T',
  );
  if (!tCheck.ok) return tCheck;

  const v_m = -(input.T_virtual_m - e_m);
  const invU_D = normalizeZero(1 / v_m - input.P_D);

  if (Math.abs(invU_D) <= EPS) {
    return {
      ok: true,
      value: {
        R_m: 'infinity',
        u_m: null,
        invU_D: 0,
        v_m,
        e_m,
      },
    };
  }

  if (invU_D > EPS) {
    return {
      ok: false,
      code: 'VIRTUAL_OBJECT_OUTSIDE_REAL_PROBLEM',
      message:
        `No real object produces virtual image at T = ${input.T_virtual_m} m with P = ${input.P_D} D ` +
        `(1/u = +${invU_D.toFixed(4)} D requires a virtual object behind the lens).`,
    };
  }

  const u_m = 1 / invU_D; // strictly negative
  const R_m = e_m - u_m; // strictly > e_m

  return {
    ok: true,
    value: {
      R_m,
      u_m,
      invU_D,
      v_m,
      e_m,
    },
  };
}
