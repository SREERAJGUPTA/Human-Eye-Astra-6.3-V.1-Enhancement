import {
  DEFAULT_SCHEMATIC_EYE,
  DEFAULT_VERTEX_M,
  EPS,
  PUPIL_BOUNDS_M,
  apertureArea_m2,
  normalizeZero,
} from './constants.js';
import {
  computeAxialLength_m,
  computeDirectRayBlur_m,
  corneaToLensVergence,
  lensToCorneaVergence,
} from './raytrace.js';
import { solveSpectacleForward } from './spectacle.js';
import type {
  ClearIntervalInput,
  ClearIntervalResult,
  ClearStatus,
  CoupledEyeInput,
  CoupledEyeResult,
  DistanceInput,
  EyeInput,
  SchematicEyeParams,
  ValidationResult,
  VitreousClass,
} from './types.js';

export { computeAxialLength_m, corneaToLensVergence, lensToCorneaVergence };

const NEAR_LIMIT_TOL_D = 1e-6;
const FAR_POINT_CONSISTENCY_TOL_D = 1e-5;

/** Convert an external corneal-plane accommodation amplitude `A_ext_D >= 0` to internal lens-plane power. */
export function externalToLensAmplitude_D(
  E_D: number,
  A_ext_D: number,
  params: SchematicEyeParams = DEFAULT_SCHEMATIC_EYE,
): number {
  return corneaToLensVergence(E_D, params) - corneaToLensVergence(E_D - A_ext_D, params);
}

/** Convert an internal lens-plane accommodation capacity `A_lens_D >= 0` to external corneal-plane amplitude. */
export function lensToExternalAmplitude_D(
  E_D: number,
  A_lens_D: number,
  params: SchematicEyeParams = DEFAULT_SCHEMATIC_EYE,
): number {
  const wE = corneaToLensVergence(E_D, params);
  const Q_min = lensToCorneaVergence(wE - A_lens_D, params);
  return E_D - Q_min;
}

/** Convert an uncorrected near point `N_uncorr_m > 0` and known `E_D` into internal lens-plane capacity. */
export function uncorrectedNearPointToLensCapacity_D(
  E_D: number,
  N_uncorr_m: number,
  params: SchematicEyeParams = DEFAULT_SCHEMATIC_EYE,
): ValidationResult<number> {
  if (!Number.isFinite(E_D) || !Number.isFinite(N_uncorr_m)) {
    return { ok: false, code: 'NON_FINITE_INPUT', message: 'E_D and N_uncorr_m must be finite.' };
  }
  if (N_uncorr_m <= 0) {
    return {
      ok: false,
      code: 'NON_POSITIVE_DISTANCE',
      message: 'Uncorrected near point N_uncorr_m must be strictly positive.',
    };
  }
  const extAmp = E_D + 1 / N_uncorr_m;
  if (extAmp < -EPS) {
    return {
      ok: false,
      code: 'NEGATIVE_ACCOMMODATION_AMPLITUDE',
      message:
        `Incompatible eye parameters: E = ${E_D} D with uncorrected N = ${N_uncorr_m} m implies ` +
        `negative external amplitude (${extAmp.toFixed(4)} D).`,
    };
  }
  const clampedQMin = extAmp <= 0 ? E_D : -1 / N_uncorr_m;
  const capacity = normalizeZero(
    corneaToLensVergence(E_D, params) - corneaToLensVergence(clampedQMin, params),
  );
  return { ok: true, value: Math.max(0, capacity) };
}

interface ResolvedEye {
  readonly internalState: 'determined' | 'undetermined';
  readonly nearLimitState: 'determined' | 'undetermined';
  readonly undeterminedReason: string | null;
  readonly E_D: number | null;
  readonly realFarPoint_m: DistanceInput | null;
  readonly A_lens_max_D: number | null;
}

/**
 * Validates eye inputs and preserves honesty about underdetermined quantities:
 * - Rejects `E > 0` paired with a finite real far point `F_m` (`HYPEROPIA_HAS_NO_REAL_FAR_POINT`).
 * - Rejects `E = 0` paired with finite `F_m`, or `E < 0` disagreeing with `-1/F_m` (`INCOMPATIBLE_FAR_POINT_AND_E`).
 * - Rejects negative accommodation amplitude (`E + 1/N < 0` or `A_lens_max_D < 0`).
 * - Leaves internal eye `'undetermined'` when only a near point `N` is provided without `E` or `F`.
 * - Leaves `nearLimitState: 'undetermined'` when only a far point `F` is provided without `N` or `A_max`.
 */
export function resolveEyeInput(
  eye: EyeInput | undefined,
  params: SchematicEyeParams = DEFAULT_SCHEMATIC_EYE,
): ValidationResult<ResolvedEye> {
  if (!eye) {
    return {
      ok: true,
      value: {
        internalState: 'undetermined',
        nearLimitState: 'undetermined',
        undeterminedReason:
          'No corneal refractive error E or model eye preset supplied; only external spectacle solution is determined.',
        E_D: null,
        realFarPoint_m: null,
        A_lens_max_D: null,
      },
    };
  }

  if (eye.E_D !== undefined && !Number.isFinite(eye.E_D)) {
    return { ok: false, code: 'NON_FINITE_INPUT', message: 'Refractive error E_D must be finite.' };
  }
  if (eye.F_m !== undefined) {
    if (!Number.isFinite(eye.F_m)) {
      return { ok: false, code: 'NON_FINITE_INPUT', message: 'Far point F_m must be finite.' };
    }
    if (eye.F_m <= 0) {
      return {
        ok: false,
        code: 'NON_POSITIVE_DISTANCE',
        message: 'Far point F_m must be strictly positive (> 0 m).',
      };
    }
  }
  if (eye.N_uncorr_m !== undefined) {
    if (!Number.isFinite(eye.N_uncorr_m)) {
      return { ok: false, code: 'NON_FINITE_INPUT', message: 'Near point N_uncorr_m must be finite.' };
    }
    if (eye.N_uncorr_m <= 0) {
      return {
        ok: false,
        code: 'NON_POSITIVE_DISTANCE',
        message: 'Near point N_uncorr_m must be strictly positive (> 0 m).',
      };
    }
  }
  if (eye.A_lens_max_D !== undefined) {
    if (!Number.isFinite(eye.A_lens_max_D)) {
      return {
        ok: false,
        code: 'NON_FINITE_INPUT',
        message: 'Maximum lens accommodation A_lens_max_D must be finite.',
      };
    }
    if (eye.A_lens_max_D < -EPS) {
      return {
        ok: false,
        code: 'NEGATIVE_ACCOMMODATION_AMPLITUDE',
        message: 'Maximum lens accommodation A_lens_max_D cannot be negative.',
      };
    }
  }
  if (eye.A_ext_max_D !== undefined) {
    if (!Number.isFinite(eye.A_ext_max_D)) {
      return {
        ok: false,
        code: 'NON_FINITE_INPUT',
        message: 'Maximum external accommodation A_ext_max_D must be finite.',
      };
    }
    if (eye.A_ext_max_D < -EPS) {
      return {
        ok: false,
        code: 'NEGATIVE_ACCOMMODATION_AMPLITUDE',
        message: 'Maximum external accommodation A_ext_max_D cannot be negative.',
      };
    }
  }

  // Check compatibility between E_D and real myopic far point F_m.
  let E_D: number | null = eye.E_D !== undefined ? normalizeZero(eye.E_D) : null;
  if (eye.F_m !== undefined) {
    if (E_D !== null) {
      if (E_D > EPS) {
        return {
          ok: false,
          code: 'HYPEROPIA_HAS_NO_REAL_FAR_POINT',
          message:
            `Hyperopic eye (E = +${E_D} D) has a virtual far conjugate behind the eye and cannot accept a real finite far point F = ${eye.F_m} m.`,
        };
      }
      if (Math.abs(E_D) <= EPS) {
        return {
          ok: false,
          code: 'INCOMPATIBLE_FAR_POINT_AND_E',
          message:
            `Emmetropic eye (E = 0 D) has its relaxed far point at infinity, conflicting with finite F = ${eye.F_m} m.`,
        };
      }
      const impliedE = -1 / eye.F_m;
      if (Math.abs(E_D - impliedE) > FAR_POINT_CONSISTENCY_TOL_D) {
        return {
          ok: false,
          code: 'INCOMPATIBLE_FAR_POINT_AND_E',
          message:
            `Refractive error E = ${E_D} D conflicts with myopic far point F = ${eye.F_m} m (which implies E = ${impliedE.toFixed(4)} D).`,
        };
      }
    } else {
      E_D = -1 / eye.F_m;
    }
  }

  // Near point alone cannot determine E (cannot distinguish hyperopia from presbyopia).
  if (E_D === null) {
    return {
      ok: true,
      value: {
        internalState: 'undetermined',
        nearLimitState: 'undetermined',
        undeterminedReason:
          'A near point alone cannot diagnose hyperopia versus presbyopia; supply E_D or a model eye preset to simulate internal ocular focus.',
        E_D: null,
        realFarPoint_m: null,
        A_lens_max_D: null,
      },
    };
  }

  const realFarPoint_m: DistanceInput | null =
    E_D < -EPS ? -1 / E_D : Math.abs(E_D) <= EPS ? 'infinity' : null;

  // Determine lens-plane accommodation capacity if supplied directly or via N_uncorr_m.
  let A_lens_max_D: number | null = null;
  if (eye.N_uncorr_m !== undefined) {
    const capRes = uncorrectedNearPointToLensCapacity_D(E_D, eye.N_uncorr_m, params);
    if (!capRes.ok) return capRes;
    A_lens_max_D = capRes.value;
  }
  if (eye.A_lens_max_D !== undefined) {
    A_lens_max_D = Math.max(0, normalizeZero(eye.A_lens_max_D));
  } else if (A_lens_max_D === null && eye.A_ext_max_D !== undefined) {
    A_lens_max_D = Math.max(
      0,
      normalizeZero(externalToLensAmplitude_D(E_D, eye.A_ext_max_D, params)),
    );
  }

  const nearLimitState = A_lens_max_D !== null ? 'determined' : 'undetermined';
  const undeterminedReason =
    nearLimitState === 'undetermined'
      ? 'Far point / E determines the relaxed eye axial length, but maximum accommodation capacity (or near point N) is not specified.'
      : null;

  return {
    ok: true,
    value: {
      internalState: 'determined',
      nearLimitState,
      undeterminedReason,
      E_D,
      realFarPoint_m,
      A_lens_max_D,
    },
  };
}

/**
 * Computes the clear viewing interval `[R_near_m, R_far_m]` (plus `infinityClear`)
 * at fixed vertex spacing `e_m`, spectacle power `P_D`, refractive error `E_D`, and
 * internal lens-plane capacity `A_lens_max_D`.
 *
 * Allowed corneal vergence interval is `[Q_min, E]`. On the continuous branch before any
 * vertex singularity, `Q(R)` is strictly monotone increasing with `R`, and endpoints invert via:
 * `B = Q / (1 + eQ)` and `R = e + 1 / (P - B)` where `P - B > 0`.
 */
export function computeClearInterval(
  input: ClearIntervalInput,
): ValidationResult<ClearIntervalResult> {
  const params = input.params ?? DEFAULT_SCHEMATIC_EYE;
  const e_m = input.e_m ?? DEFAULT_VERTEX_M;

  if (
    !Number.isFinite(input.P_D) ||
    !Number.isFinite(e_m) ||
    !Number.isFinite(input.E_D) ||
    !Number.isFinite(input.A_lens_max_D)
  ) {
    return { ok: false, code: 'NON_FINITE_INPUT', message: 'Clear-interval inputs must be finite.' };
  }
  if (e_m < 0) {
    return {
      ok: false,
      code: 'INVALID_VERTEX_DISTANCE',
      message: 'Vertex distance e_m must be non-negative.',
    };
  }
  if (input.A_lens_max_D < -EPS) {
    return {
      ok: false,
      code: 'NEGATIVE_ACCOMMODATION_AMPLITUDE',
      message: 'Maximum lens accommodation capacity cannot be negative.',
    };
  }

  const Q_max_D = normalizeZero(input.E_D);
  const wE = corneaToLensVergence(Q_max_D, params);
  const Q_min_D = normalizeZero(lensToCorneaVergence(wE - Math.max(0, input.A_lens_max_D), params));
  const A_ext_max_D = normalizeZero(Q_max_D - Q_min_D);

  // Evaluate corneal vergence for optical infinity: B_inf = P_D, Q_inf = P_D / (1 - e*P_D).
  const denomInf = 1 - e_m * input.P_D;
  const infinitySingular = Math.abs(denomInf) <= EPS;
  const Q_inf = infinitySingular ? Number.POSITIVE_INFINITY : input.P_D / denomInf;
  const infinityClear =
    !infinitySingular &&
    Q_inf >= Q_min_D - 1e-9 &&
    Q_inf <= Q_max_D + 1e-9;

  function invertQToRealR(Q_D: number): number | 'infinity' | null {
    const denom1 = 1 + e_m * Q_D;
    if (Math.abs(denom1) <= EPS) return null;
    const B = Q_D / denom1;
    const invD = input.P_D - B;
    if (Math.abs(invD) <= 1e-9) return 'infinity';
    if (invD < 0) return null; // requires virtual object (no physical R > e)
    return e_m + 1 / invD;
  }

  const rawNear = invertQToRealR(Q_min_D);
  const rawFar = infinityClear ? 'infinity' : invertQToRealR(Q_max_D);

  const R_near_m = typeof rawNear === 'number' ? rawNear : null;
  const R_far_m = typeof rawFar === 'number' ? rawFar : null;
  const hasClearRealRange =
    infinityClear || R_near_m !== null || R_far_m !== null;

  return {
    ok: true,
    value: {
      Q_min_D,
      Q_max_D,
      A_ext_max_D,
      R_near_m,
      R_far_m,
      infinityClear,
      hasClearRealRange,
    },
  };
}

/**
 * Full coupled spectacle + two-plane schematic eye evaluator.
 *
 * - Propagates spectacle outgoing vergence `B` to corneal vergence `Q = B / (1 - eB)` ONCE.
 * - Handles partial-data honesty (`internalState: 'undetermined'`), corneal singularity (`v = e`),
 *   collimated/diverging vitreous bundles (`V <= 0`), auto vs manual frozen accommodation,
 *   and distinguishes boundary near-limit operation from operation with reserve.
 */
export function evaluateCoupledEye(
  input: CoupledEyeInput,
): ValidationResult<CoupledEyeResult> {
  const params = input.params ?? DEFAULT_SCHEMATIC_EYE;
  const e_m = input.e_m ?? DEFAULT_VERTEX_M;
  const P_D = input.P_D ?? 0;
  const mode = input.mode ?? 'auto';
  const manualA_D = input.manualA_D ?? 0;
  const pupil_m = input.pupil_m ?? PUPIL_BOUNDS_M.default_m;

  if (!Number.isFinite(pupil_m) || pupil_m <= 0) {
    return {
      ok: false,
      code: 'INVALID_PUPIL_DIAMETER',
      message: 'Pupil diameter pupil_m must be finite and strictly positive.',
    };
  }
  if (!Number.isFinite(manualA_D)) {
    return {
      ok: false,
      code: 'NON_FINITE_INPUT',
      message: 'Manual accommodation manualA_D must be finite.',
    };
  }

  const specRes = solveSpectacleForward({ R_m: input.R_m, P_D, e_m });
  if (!specRes.ok) return specRes;
  const spec = specRes.value;

  const eyeRes = resolveEyeInput(input.eye, params);
  if (!eyeRes.ok) return eyeRes;
  const resolved = eyeRes.value;

  const area = apertureArea_m2(pupil_m);

  // Underdetermined internal eye (e.g. near point N alone, or isolated spectacle bench).
  if (resolved.internalState === 'undetermined' || resolved.E_D === null) {
    return {
      ok: true,
      value: {
        spectacle: spec,
        internalState: 'undetermined',
        nearLimitState: 'undetermined',
        undeterminedReason: resolved.undeterminedReason,
        isSingularAtCornea: spec.crossingRelation === 'at_cornea_singularity',
        E_D: null,
        realFarPoint_m: null,
        Q_D:
          spec.crossingRelation === 'at_cornea_singularity'
            ? null
            : normalizeZero(spec.B_D / (1 - e_m * spec.B_D)),
        b_m: null,
        W_E_D: null,
        W_Q_D: null,
        extDemand_D: null,
        A_lens_req_D: null,
        A_lens_max_D: null,
        A_lens_achieved_D: null,
        reserve_lens_D: null,
        isAtNearLimit: false,
        V_D: null,
        vitreousClass: 'undetermined',
        focusOffset_m: null,
        blurDiameter_m: null,
        pupil_m,
        apertureArea_m2: area,
        clearStatus: 'undetermined',
        clearInterval: null,
      },
    };
  }

  const E_D = resolved.E_D;
  const wE = corneaToLensVergence(E_D, params);
  const b_m = computeAxialLength_m(E_D, params);
  const A_lens_max_D = resolved.A_lens_max_D;

  let clearInterval: ClearIntervalResult | null = null;
  if (A_lens_max_D !== null) {
    const ci = computeClearInterval({ P_D: spec.P_D, e_m, E_D, A_lens_max_D, params });
    if (ci.ok) clearInterval = ci.value;
  }

  // Corneal vergence singularity (1 - eB = 0, i.e. v = e): suppress Q and evaluate via direct ray tracing.
  if (spec.crossingRelation === 'at_cornea_singularity') {
    const A_for_ray = mode === 'manual' ? manualA_D : 0;
    const directBlur = computeDirectRayBlur_m({
      R_m: input.R_m,
      P_D: spec.P_D,
      e_m,
      E_D,
      A_lens_D: A_for_ray,
      pupil_m,
      params,
    });

    return {
      ok: true,
      value: {
        spectacle: spec,
        internalState: 'determined',
        nearLimitState: resolved.nearLimitState,
        undeterminedReason: resolved.undeterminedReason,
        isSingularAtCornea: true,
        E_D,
        realFarPoint_m: resolved.realFarPoint_m,
        Q_D: null,
        b_m,
        W_E_D: normalizeZero(wE),
        W_Q_D: null,
        extDemand_D: null,
        A_lens_req_D: null,
        A_lens_max_D,
        A_lens_achieved_D: null,
        reserve_lens_D: null,
        isAtNearLimit: false,
        V_D: null,
        vitreousClass: 'undetermined',
        focusOffset_m: null,
        blurDiameter_m: directBlur,
        pupil_m,
        apertureArea_m2: area,
        clearStatus: 'singular_at_cornea',
        clearInterval,
      },
    };
  }

  // Normal corneal propagation (use Q once!).
  const Q_D = normalizeZero(spec.B_D / (1 - e_m * spec.B_D));
  const extDemand_D = normalizeZero(E_D - Q_D);
  const wQ = corneaToLensVergence(Q_D, params);
  const A_lens_req_D = normalizeZero(wE - wQ);

  // Determine achieved lens-plane accommodation.
  let A_lens_achieved_D: number;
  if (mode === 'manual') {
    A_lens_achieved_D = normalizeZero(manualA_D);
  } else if (A_lens_max_D !== null) {
    A_lens_achieved_D = normalizeZero(Math.max(0, Math.min(A_lens_max_D, A_lens_req_D)));
  } else {
    // Only far point / E supplied without accommodation capacity: cannot assume unlimited near capacity,
    // so only relaxed distance state (A_req <= 0 -> A = 0) is strictly determined; clamp to 0 if negative.
    A_lens_achieved_D = A_lens_req_D <= EPS ? 0 : normalizeZero(Math.max(0, A_lens_req_D));
  }

  const V_D = normalizeZero(wQ + params.L_D + A_lens_achieved_D);
  const vitreousClass: VitreousClass =
    V_D > EPS ? 'converging' : Math.abs(V_D) <= EPS ? 'collimated' : 'diverging';

  const focusOffset_m =
    V_D > EPS ? normalizeZero(params.n / V_D - b_m) : null;
  const blurDiameter_m = normalizeZero(
    pupil_m * Math.abs(1 - (b_m * V_D) / params.n),
  );

  const reserve_lens_D =
    A_lens_max_D !== null ? normalizeZero(A_lens_max_D - A_lens_achieved_D) : null;

  const isSharp = blurDiameter_m <= 1e-9;
  const isAtNearLimit =
    isSharp &&
    A_lens_max_D !== null &&
    reserve_lens_D !== null &&
    reserve_lens_D <= NEAR_LIMIT_TOL_D &&
    A_lens_req_D >= A_lens_max_D - NEAR_LIMIT_TOL_D;

  let clearStatus: ClearStatus;
  if (mode === 'manual') {
    clearStatus = isSharp
      ? isAtNearLimit
        ? 'sharp_at_near_limit'
        : Math.abs(A_lens_achieved_D) <= NEAR_LIMIT_TOL_D
          ? 'sharp_at_far_limit'
          : 'sharp_with_reserve'
      : 'blurred_manual_defocus';
  } else if (isSharp) {
    if (isAtNearLimit) {
      clearStatus = 'sharp_at_near_limit';
    } else if (Math.abs(A_lens_req_D) <= NEAR_LIMIT_TOL_D) {
      clearStatus = 'sharp_at_far_limit';
    } else {
      clearStatus = 'sharp_with_reserve';
    }
  } else if (A_lens_req_D < -EPS) {
    clearStatus = 'blurred_too_far';
  } else {
    clearStatus = 'blurred_too_close';
  }

  // If near limit was undetermined and target requires positive accommodation in auto mode, flag honestly.
  if (
    resolved.nearLimitState === 'undetermined' &&
    mode === 'auto' &&
    A_lens_req_D > NEAR_LIMIT_TOL_D
  ) {
    return {
      ok: true,
      value: {
        spectacle: spec,
        internalState: 'determined',
        nearLimitState: 'undetermined',
        undeterminedReason:
          'Far point fixes E and relaxed distance focus, but near accommodation capacity is unknown; supply N_uncorr_m or A_lens_max_D to evaluate near clarity.',
        isSingularAtCornea: false,
        E_D,
        realFarPoint_m: resolved.realFarPoint_m,
        Q_D,
        b_m,
        W_E_D: normalizeZero(wE),
        W_Q_D: normalizeZero(wQ),
        extDemand_D,
        A_lens_req_D,
        A_lens_max_D: null,
        A_lens_achieved_D: null,
        reserve_lens_D: null,
        isAtNearLimit: false,
        V_D: null,
        vitreousClass: 'undetermined',
        focusOffset_m: null,
        blurDiameter_m: null,
        pupil_m,
        apertureArea_m2: area,
        clearStatus: 'undetermined',
        clearInterval: null,
      },
    };
  }

  return {
    ok: true,
    value: {
      spectacle: spec,
      internalState: 'determined',
      nearLimitState: resolved.nearLimitState,
      undeterminedReason: resolved.undeterminedReason,
      isSingularAtCornea: false,
      E_D,
      realFarPoint_m: resolved.realFarPoint_m,
      Q_D,
      b_m,
      W_E_D: normalizeZero(wE),
      W_Q_D: normalizeZero(wQ),
      extDemand_D,
      A_lens_req_D,
      A_lens_max_D,
      A_lens_achieved_D,
      reserve_lens_D,
      isAtNearLimit,
      V_D,
      vitreousClass,
      focusOffset_m,
      blurDiameter_m,
      pupil_m,
      apertureArea_m2: area,
      clearStatus,
      clearInterval,
    },
  };
}
