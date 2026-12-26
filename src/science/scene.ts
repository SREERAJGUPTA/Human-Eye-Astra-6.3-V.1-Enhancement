import { DEFAULT_SCHEMATIC_EYE, DEFAULT_VERTEX_M, PUPIL_BOUNDS_M } from './constants.js';
import { evaluateCoupledEye } from './eye.js';
import type {
  TwoLayerSceneInput,
  TwoLayerSceneResult,
  ValidationResult,
} from './types.js';

/**
 * Evaluates both the near scene layer (origami crane) and far scene layer (courtyard clock tower)
 * under the EXACT SAME achieved ocular physiological state (`achievedA_D`, `pupil_m`, `E_D`, `P_D`, `e_m`).
 *
 * Switching `primaryTarget` updates only the eye's accommodation command; neither target's pixels
 * nor optical parameters are ever altered independently to fake sharpness.
 */
export function evaluateTwoLayerScene(
  input: TwoLayerSceneInput,
): ValidationResult<TwoLayerSceneResult> {
  const params = input.params ?? DEFAULT_SCHEMATIC_EYE;
  const e_m = input.e_m ?? DEFAULT_VERTEX_M;
  const P_D = input.P_D ?? 0;
  const mode = input.mode ?? 'auto';
  const manualA_D = input.manualA_D ?? 0;
  const pupil_m = input.pupil_m ?? PUPIL_BOUNDS_M.default_m;

  const primaryDistance =
    input.primaryTarget === 'near' ? input.R_near_m : input.R_far_m;

  // Step 1: Determine achieved accommodation from the selected primary target (or frozen manual value).
  const primaryEval = evaluateCoupledEye({
    R_m: primaryDistance,
    P_D,
    e_m,
    eye: input.eye,
    mode,
    manualA_D,
    pupil_m,
    params,
  });
  if (!primaryEval.ok) return primaryEval;

  const achievedA_D =
    primaryEval.value.A_lens_achieved_D ?? (mode === 'manual' ? manualA_D : 0);

  // Step 2: Lock BOTH layers to the single shared achieved accommodation `achievedA_D`.
  const nearRes = evaluateCoupledEye({
    R_m: input.R_near_m,
    P_D,
    e_m,
    eye: input.eye,
    mode: 'manual',
    manualA_D: achievedA_D,
    pupil_m,
    params,
  });
  if (!nearRes.ok) return nearRes;

  const farRes = evaluateCoupledEye({
    R_m: input.R_far_m,
    P_D,
    e_m,
    eye: input.eye,
    mode: 'manual',
    manualA_D: achievedA_D,
    pupil_m,
    params,
  });
  if (!farRes.ok) return farRes;

  return {
    ok: true,
    value: {
      primaryTarget: input.primaryTarget,
      achievedA_D,
      nearLayer: nearRes.value,
      farLayer: farRes.value,
    },
  };
}
