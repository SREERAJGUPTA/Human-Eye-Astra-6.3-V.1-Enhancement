import {
  DEFAULT_SCHEMATIC_EYE,
  DEFAULT_VERTEX_M,
  EPS,
  PUPIL_BOUNDS_M,
  normalizeZero,
} from './constants.js';
import { solveSpectacleForward } from './spectacle.js';
import type {
  ConstructionSegment,
  DistanceInput,
  IsolatedScreenTestInput,
  IsolatedScreenTestResult,
  RayBundleResult,
  RayTraceInput,
  RayVertex,
  SchematicEyeParams,
  ValidationResult,
} from './types.js';

interface ParaxialState {
  readonly y: number;
  readonly q: number; // reduced slope q = n * theta
}

interface TracedMeridianRay {
  readonly zStart: number;
  readonly yStart: number;
  readonly ySpec: number;
  readonly qSpecIn: number;
  readonly qSpecOut: number;
  readonly yCorn: number;
  readonly qCornOut: number;
  readonly yLens: number;
  readonly qLensOut: number;
  readonly yRet: number;
}

/** Paraxial translation across thickness `t_m` in medium of refractive index `n`. */
export function translateParaxial(
  state: ParaxialState,
  t_m: number,
  n: number,
): ParaxialState {
  return {
    y: state.y + (t_m / n) * state.q,
    q: state.q,
  };
}

/** Paraxial refraction at thin optical element of power `F_D` (dioptres). */
export function refractParaxial(state: ParaxialState, F_D: number): ParaxialState {
  return {
    y: state.y,
    q: state.q - F_D * state.y,
  };
}

/** Cornea-to-lens transfer `W(x) = (C + x) / (1 - h(C + x)/n)`. Returns `NaN` at pole. */
export function corneaToLensVergence(
  x_D: number,
  params: SchematicEyeParams = DEFAULT_SCHEMATIC_EYE,
): number {
  const U = params.C_D + x_D;
  const denom = 1 - (params.h_m * U) / params.n;
  if (Math.abs(denom) <= EPS) {
    return Number.NaN;
  }
  return U / denom;
}

/** Exact inverse `W^-1(w) = w / (1 + h*w/n) - C`. Returns `NaN` at pole. */
export function lensToCorneaVergence(
  w_D: number,
  params: SchematicEyeParams = DEFAULT_SCHEMATIC_EYE,
): number {
  const denom = 1 + (params.h_m * w_D) / params.n;
  if (Math.abs(denom) <= EPS) {
    return Number.NaN;
  }
  return w_D / denom - params.C_D;
}

/** Lens-to-retina axial length `b(E) = n / (W(E) + L)` calibrated for relaxed infinity error `E_D`. */
export function computeAxialLength_m(
  E_D: number,
  params: SchematicEyeParams = DEFAULT_SCHEMATIC_EYE,
): number {
  const wE = corneaToLensVergence(E_D, params);
  const denom = wE + params.L_D;
  if (!Number.isFinite(denom) || Math.abs(denom) <= EPS) {
    return Number.NaN;
  }
  return params.n / denom;
}

function traceFiniteMeridian(
  R_m: number,
  yObj_m: number,
  theta0: number,
  P_D: number,
  e_m: number,
  b_m: number,
  A_lens_D: number,
  params: SchematicEyeParams,
): TracedMeridianRay {
  const s0: ParaxialState = { y: yObj_m, q: theta0 };
  const sSpecIn = translateParaxial(s0, R_m - e_m, 1.0);
  const sSpecOut = refractParaxial(sSpecIn, P_D);
  const sCornIn = translateParaxial(sSpecOut, e_m, 1.0);
  const sCornOut = refractParaxial(sCornIn, params.C_D);
  const sLensIn = translateParaxial(sCornOut, params.h_m, params.n);
  const sLensOut = refractParaxial(sLensIn, params.L_D + A_lens_D);
  const sRet = translateParaxial(sLensOut, b_m, params.n);

  return {
    zStart: -R_m,
    yStart: yObj_m,
    ySpec: sSpecIn.y,
    qSpecIn: sSpecIn.q,
    qSpecOut: sSpecOut.q,
    yCorn: sCornIn.y,
    qCornOut: sCornOut.q,
    yLens: sLensIn.y,
    qLensOut: sLensOut.q,
    yRet: sRet.y,
  };
}

function traceInfinityMeridian(
  ySpec0: number,
  alpha_rad: number,
  P_D: number,
  e_m: number,
  b_m: number,
  A_lens_D: number,
  params: SchematicEyeParams,
): TracedMeridianRay {
  const zStart = -(e_m + 0.08);
  const sSpecIn: ParaxialState = { y: ySpec0, q: alpha_rad };
  const sSpecOut = refractParaxial(sSpecIn, P_D);
  const sCornIn = translateParaxial(sSpecOut, e_m, 1.0);
  const sCornOut = refractParaxial(sCornIn, params.C_D);
  const sLensIn = translateParaxial(sCornOut, params.h_m, params.n);
  const sLensOut = refractParaxial(sLensIn, params.L_D + A_lens_D);
  const sRet = translateParaxial(sLensOut, b_m, params.n);

  return {
    zStart,
    yStart: ySpec0 - alpha_rad * (-e_m - zStart),
    ySpec: sSpecIn.y,
    qSpecIn: sSpecIn.q,
    qSpecOut: sSpecOut.q,
    yCorn: sCornIn.y,
    qCornOut: sCornOut.q,
    yLens: sLensIn.y,
    qLensOut: sLensOut.q,
    yRet: sRet.y,
  };
}

/**
 * Analytically solves the exact initial ray parameter (`theta0` for finite `R_m`, or
 * `ySpec0` for `'infinity'`) that lands at target height `targetYLens_m` at the lens/pupil plane.
 * Uses the exact affine linearity of paraxial ABCD propagation so singularities at `z = 0` (`v = e`)
 * never cause division by zero.
 */
function solveMeridianRayToLensHeight(
  R_m: DistanceInput,
  yObj_m: number,
  alpha_rad: number,
  P_D: number,
  e_m: number,
  b_m: number,
  A_lens_D: number,
  targetYLens_m: number,
  params: SchematicEyeParams,
): TracedMeridianRay | null {
  if (R_m === 'infinity') {
    const r0 = traceInfinityMeridian(0, alpha_rad, P_D, e_m, b_m, A_lens_D, params);
    const r1 = traceInfinityMeridian(1, alpha_rad, P_D, e_m, b_m, A_lens_D, params);
    const dy = r1.yLens - r0.yLens;
    if (Math.abs(dy) <= EPS) return null;
    const ySpec0 = (targetYLens_m - r0.yLens) / dy;
    return traceInfinityMeridian(ySpec0, alpha_rad, P_D, e_m, b_m, A_lens_D, params);
  }

  const r0 = traceFiniteMeridian(R_m, yObj_m, 0, P_D, e_m, b_m, A_lens_D, params);
  const r1 = traceFiniteMeridian(R_m, yObj_m, 1, P_D, e_m, b_m, A_lens_D, params);
  const dy = r1.yLens - r0.yLens;
  if (Math.abs(dy) <= EPS) return null;
  const theta0 = (targetYLens_m - r0.yLens) / dy;
  return traceFiniteMeridian(R_m, yObj_m, theta0, P_D, e_m, b_m, A_lens_D, params);
}

/**
 * Direct on-axis paraxial ray footprint `|y_top_ret - y_bot_ret|` at the retina.
 * Remains exact even when `1 - eB = 0` (`v = e` corneal vergence singularity).
 */
export function computeDirectRayBlur_m(input: {
  readonly R_m: DistanceInput;
  readonly P_D: number;
  readonly e_m: number;
  readonly E_D: number;
  readonly A_lens_D: number;
  readonly pupil_m: number;
  readonly params?: SchematicEyeParams;
}): number | null {
  const params = input.params ?? DEFAULT_SCHEMATIC_EYE;
  const b_m = computeAxialLength_m(input.E_D, params);
  if (!Number.isFinite(b_m) || b_m <= 0) return null;

  const top = solveMeridianRayToLensHeight(
    input.R_m,
    0,
    0,
    input.P_D,
    input.e_m,
    b_m,
    input.A_lens_D,
    +input.pupil_m / 2,
    params,
  );
  const bot = solveMeridianRayToLensHeight(
    input.R_m,
    0,
    0,
    input.P_D,
    input.e_m,
    b_m,
    input.A_lens_D,
    -input.pupil_m / 2,
    params,
  );
  if (!top || !bot) return null;
  return normalizeZero(Math.abs(top.yRet - bot.yRet));
}

/**
 * Traces a complete paraxial ray bundle across both transverse meridians (Y-Z and X-Z),
 * returning strictly separated arrays for:
 * 1. `physicalRays`: actual left-to-right light paths terminating at the retina (`z = h + b`),
 * 2. `virtualBackProjections`: dashed object-side extensions backwards to a virtual image,
 * 3. `behindRetinaExtrapolations`: dotted extrapolations behind an intercepting retina.
 */
export function traceParaxialBundle(
  input: RayTraceInput,
): ValidationResult<RayBundleResult> {
  const params = input.params ?? DEFAULT_SCHEMATIC_EYE;
  const e_m = input.e_m ?? DEFAULT_VERTEX_M;
  const P_D = input.P_D ?? 0;
  const pupil_m = input.pupil_m ?? PUPIL_BOUNDS_M.default_m;

  if (!Number.isFinite(input.E_D) || !Number.isFinite(input.A_lens_D)) {
    return {
      ok: false,
      code: 'NON_FINITE_INPUT',
      message: 'Refractive error E_D and achieved accommodation A_lens_D must be finite.',
    };
  }
  if (!Number.isFinite(pupil_m) || pupil_m <= 0) {
    return {
      ok: false,
      code: 'INVALID_PUPIL_DIAMETER',
      message: 'Pupil diameter pupil_m must be finite and strictly positive.',
    };
  }

  const specRes = solveSpectacleForward({ R_m: input.R_m, P_D, e_m });
  if (!specRes.ok) return specRes;
  const spec = specRes.value;

  const b_m = computeAxialLength_m(input.E_D, params);
  if (!Number.isFinite(b_m) || b_m <= 0) {
    return {
      ok: false,
      code: 'NON_FINITE_INPUT',
      message: 'Invalid schematic eye calibration parameters produced non-finite axial length b.',
    };
  }

  const xObj = input.objectPos_m?.x_m ?? 0;
  const yObj = input.objectPos_m?.y_m ?? 0;
  const alphaX = input.fieldAngle_rad?.alphaX_rad ?? 0;
  const alphaY = input.fieldAngle_rad?.alphaY_rad ?? 0;
  if (
    !Number.isFinite(xObj) ||
    !Number.isFinite(yObj) ||
    !Number.isFinite(alphaX) ||
    !Number.isFinite(alphaY)
  ) {
    return {
      ok: false,
      code: 'NON_FINITE_INPUT',
      message: 'Object coordinates and field angles must be finite.',
    };
  }

  const samples = input.pupilSamples ?? [-1, 0, 1];
  const raysY: TracedMeridianRay[] = [];
  const raysX: TracedMeridianRay[] = [];

  for (const s of samples) {
    const targetH = (s * pupil_m) / 2;
    const ry = solveMeridianRayToLensHeight(
      input.R_m,
      yObj,
      alphaY,
      P_D,
      e_m,
      b_m,
      input.A_lens_D,
      targetH,
      params,
    );
    const rx = solveMeridianRayToLensHeight(
      input.R_m,
      xObj,
      alphaX,
      P_D,
      e_m,
      b_m,
      input.A_lens_D,
      targetH,
      params,
    );
    if (!ry || !rx) {
      return {
        ok: false,
        code: 'NON_FINITE_INPUT',
        message: 'Conjugate singularity at pupil stop plane prevents paraxial bundle solve.',
      };
    }
    raysY.push(ry);
    raysX.push(rx);
  }

  // Exact chief and marginal rays for invariant footprint and focus computations.
  const topY = solveMeridianRayToLensHeight(
    input.R_m,
    yObj,
    alphaY,
    P_D,
    e_m,
    b_m,
    input.A_lens_D,
    +pupil_m / 2,
    params,
  );
  const botY = solveMeridianRayToLensHeight(
    input.R_m,
    yObj,
    alphaY,
    P_D,
    e_m,
    b_m,
    input.A_lens_D,
    -pupil_m / 2,
    params,
  );
  const chiefY = solveMeridianRayToLensHeight(
    input.R_m,
    yObj,
    alphaY,
    P_D,
    e_m,
    b_m,
    input.A_lens_D,
    0,
    params,
  );
  const topX = solveMeridianRayToLensHeight(
    input.R_m,
    xObj,
    alphaX,
    P_D,
    e_m,
    b_m,
    input.A_lens_D,
    +pupil_m / 2,
    params,
  );
  const botX = solveMeridianRayToLensHeight(
    input.R_m,
    xObj,
    alphaX,
    P_D,
    e_m,
    b_m,
    input.A_lens_D,
    -pupil_m / 2,
    params,
  );
  const chiefX = solveMeridianRayToLensHeight(
    input.R_m,
    xObj,
    alphaX,
    P_D,
    e_m,
    b_m,
    input.A_lens_D,
    0,
    params,
  );

  if (!topY || !botY || !chiefY || !topX || !botX || !chiefX) {
    return {
      ok: false,
      code: 'NON_FINITE_INPUT',
      message: 'Failed to solve marginal or chief rays at pupil plane.',
    };
  }

  const retinaZ_m = params.h_m + b_m;
  const retinalFootprint_m = normalizeZero(Math.abs(topY.yRet - botY.yRet));
  const retinalFootprintX_m = normalizeZero(Math.abs(topX.yRet - botX.yRet));

  // Locate post-lens vitreous focus directly from marginal ray convergence (works even at v = e!).
  const dqVit = topY.qLensOut - botY.qLensOut;
  let vitreousFocusZ: number | null = null;
  let vitreousFocusY: number | null = null;
  if (Math.abs(dqVit) > EPS) {
    const distFromLens = -params.n * ((topY.yLens - botY.yLens) / dqVit);
    if (distFromLens > EPS) {
      vitreousFocusZ = params.h_m + distFromLens;
      vitreousFocusY = normalizeZero(
        topY.yLens + (distFromLens / params.n) * topY.qLensOut,
      );
    }
  }

  const hasPreCornealCrossing =
    spec.crossingRelation === 'crosses_before_cornea' && spec.v_m !== null;
  const preCornealCrossing_m: RayVertex | null = hasPreCornealCrossing
    ? {
        z_m: -e_m + spec.v_m!,
        y_m: normalizeZero(chiefY.ySpec + spec.v_m! * chiefY.qSpecOut),
      }
    : null;

  const isolatedSpectacleFocus_m: RayVertex | null =
    !spec.isZeroPower &&
    spec.outputClass === 'converging_real_prospective' &&
    spec.v_m !== null
      ? {
          z_m: -e_m + spec.v_m,
          y_m: normalizeZero(chiefY.ySpec + spec.v_m * chiefY.qSpecOut),
        }
      : null;

  const hasVirtualImage =
    !spec.isZeroPower &&
    spec.outputClass === 'diverging_virtual' &&
    spec.v_m !== null;
  const virtualImage_m: RayVertex | null = hasVirtualImage
    ? {
        z_m: -e_m + spec.v_m!,
        y_m: normalizeZero(chiefY.ySpec + spec.v_m! * chiefY.qSpecOut),
      }
    : null;

  const isFocusInFrontOrOnRetina =
    vitreousFocusZ !== null &&
    vitreousFocusY !== null &&
    vitreousFocusZ > params.h_m + EPS &&
    vitreousFocusZ <= retinaZ_m + EPS;

  const isFocusStrictlyBeforeRetina =
    vitreousFocusZ !== null &&
    vitreousFocusY !== null &&
    vitreousFocusZ > params.h_m + EPS &&
    vitreousFocusZ < retinaZ_m - EPS;

  const isFocusBehindRetina =
    vitreousFocusZ !== null &&
    vitreousFocusY !== null &&
    vitreousFocusZ > retinaZ_m + EPS;

  const internalFocus_m: RayVertex | null = isFocusInFrontOrOnRetina
    ? { z_m: vitreousFocusZ!, y_m: vitreousFocusY! }
    : null;

  function buildPhysicalPolyline(r: TracedMeridianRay): RayVertex[] {
    const pts: RayVertex[] = [{ z_m: r.zStart, y_m: normalizeZero(r.yStart) }];
    if (e_m > EPS || !spec.isZeroPower) {
      pts.push({ z_m: -e_m, y_m: normalizeZero(r.ySpec) });
    }
    if (hasPreCornealCrossing && spec.v_m !== null) {
      pts.push({
        z_m: -e_m + spec.v_m,
        y_m: normalizeZero(r.ySpec + spec.v_m * r.qSpecOut),
      });
    }
    if (e_m > EPS || spec.isZeroPower) {
      pts.push({ z_m: 0, y_m: normalizeZero(r.yCorn) });
    }
    pts.push({ z_m: params.h_m, y_m: normalizeZero(r.yLens) });
    if (isFocusStrictlyBeforeRetina && vitreousFocusZ !== null) {
      const dz = vitreousFocusZ - params.h_m;
      pts.push({
        z_m: vitreousFocusZ,
        y_m: normalizeZero(r.yLens + (dz / params.n) * r.qLensOut),
      });
    }
    pts.push({ z_m: retinaZ_m, y_m: normalizeZero(r.yRet) });
    return pts;
  }

  const physicalRays = raysY.map(buildPhysicalPolyline);
  const physicalRaysX = raysX.map(buildPhysicalPolyline);

  const virtualBackProjections: ConstructionSegment[] = hasVirtualImage
    ? raysY.map((r) => ({
        from: { z_m: -e_m, y_m: normalizeZero(r.ySpec) },
        to: {
          z_m: -e_m + spec.v_m!,
          y_m: normalizeZero(r.ySpec + spec.v_m! * r.qSpecOut),
        },
      }))
    : [];

  const behindRetinaExtrapolations: ConstructionSegment[] = isFocusBehindRetina
    ? raysY.map((r) => ({
        from: { z_m: retinaZ_m, y_m: normalizeZero(r.yRet) },
        to: { z_m: vitreousFocusZ!, y_m: vitreousFocusY! },
      }))
    : [];

  let transverseMagnification: number | null = null;
  if (input.R_m !== 'infinity') {
    if (Math.abs(yObj) > EPS) {
      transverseMagnification = chiefY.yRet / yObj;
    } else if (Math.abs(xObj) > EPS) {
      transverseMagnification = chiefX.yRet / xObj;
    }
  }

  return {
    ok: true,
    value: {
      physicalRays,
      physicalRaysX,
      virtualBackProjections,
      behindRetinaExtrapolations,
      isolatedSpectacleFocus_m,
      virtualImage_m,
      internalFocus_m,
      preCornealCrossing_m,
      retinalFootprint_m,
      retinalFootprintX_m,
      chiefRetina_m: {
        x_m: normalizeZero(chiefX.yRet),
        y_m: normalizeZero(chiefY.yRet),
      },
      transverseMagnification,
      retinaZ_m,
    },
  };
}

/**
 * Isolated spectacle screen test (eye removed, `PHYSICS.md` §Separate the three views).
 * Demonstrates that a diverging virtual image cannot be caught on a physical screen, whereas
 * an over-plus converging spectacle (`B > 0`) forms a real sharp focus on a screen at `z = -e + v`.
 */
export function traceIsolatedSpectacleBundle(
  input: IsolatedScreenTestInput,
): ValidationResult<IsolatedScreenTestResult> {
  const e_m = input.e_m ?? DEFAULT_VERTEX_M;
  const lensAperture_m = input.lensAperture_m ?? 0.02;
  const screenZ_m = input.screenZ_m ?? 1.0;

  if (!Number.isFinite(lensAperture_m) || lensAperture_m <= 0) {
    return {
      ok: false,
      code: 'INVALID_PUPIL_DIAMETER',
      message: 'Lens aperture diameter must be finite and strictly positive.',
    };
  }
  if (!Number.isFinite(screenZ_m) || screenZ_m <= -e_m + EPS) {
    return {
      ok: false,
      code: 'DISTANCE_NOT_GREATER_THAN_VERTEX',
      message: 'Screen position screenZ_m must lie strictly to the right of the spectacle plane (-e_m).',
    };
  }

  const specRes = solveSpectacleForward({ R_m: input.R_m, P_D: input.P_D, e_m });
  if (!specRes.ok) return specRes;
  const spec = specRes.value;

  const dzScreen = screenZ_m - -e_m; // positive distance behind spectacle lens
  const halfH = lensAperture_m / 2;
  const samples = [-1, 0, 1];
  const zStart = input.R_m === 'infinity' ? -(e_m + 0.25) : -input.R_m;

  const physicalRays: RayVertex[][] = [];
  const virtualBackProjections: ConstructionSegment[] = [];
  const screenYs: number[] = [];

  for (const s of samples) {
    const yLens = s * halfH;
    const yStart = input.R_m === 'infinity' ? yLens : 0;
    const qIn = input.R_m === 'infinity' ? 0 : yLens / (input.R_m - e_m);
    const qOut = qIn - spec.P_D * yLens;
    const yScreen = yLens + dzScreen * qOut;
    screenYs.push(yScreen);

    const pts: RayVertex[] = [
      { z_m: zStart, y_m: normalizeZero(yStart) },
      { z_m: -e_m, y_m: normalizeZero(yLens) },
    ];
    if (
      spec.outputClass === 'converging_real_prospective' &&
      spec.v_m !== null &&
      spec.v_m > EPS &&
      spec.v_m < dzScreen - EPS
    ) {
      pts.push({ z_m: -e_m + spec.v_m, y_m: 0 });
    }
    pts.push({ z_m: screenZ_m, y_m: normalizeZero(yScreen) });
    physicalRays.push(pts);

    if (!spec.isZeroPower && spec.outputClass === 'diverging_virtual' && spec.v_m !== null) {
      virtualBackProjections.push({
        from: { z_m: -e_m, y_m: normalizeZero(yLens) },
        to: { z_m: -e_m + spec.v_m, y_m: normalizeZero(yLens + spec.v_m * qOut) },
      });
    }
  }

  const canCatchSharpImageOnScreen =
    !spec.isZeroPower &&
    spec.outputClass === 'converging_real_prospective' &&
    spec.v_m !== null;
  const sharpScreenZ_m = canCatchSharpImageOnScreen ? -e_m + spec.v_m! : null;
  const screenSpotDiameter_m = normalizeZero(
    Math.abs(screenYs[screenYs.length - 1] - screenYs[0]),
  );

  return {
    ok: true,
    value: {
      spectacle: spec,
      screenZ_m,
      canCatchSharpImageOnScreen,
      sharpScreenZ_m,
      screenSpotDiameter_m,
      physicalRays,
      virtualBackProjections,
    },
  };
}
