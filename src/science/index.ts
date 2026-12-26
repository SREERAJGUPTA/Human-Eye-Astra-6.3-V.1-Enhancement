/**
 * Oculis Atelier V3 — Pure Optical Science Kernel (`src/science/`)
 *
 * Strict SI units (`m`, `D`, `rad`). Zero DOM, renderer, or network imports.
 */

export * from './types.js';
export * from './constants.js';
export {
  solveSpectacleForward,
  solveDistanceCorrection,
  solveNearCorrection,
  solveInverseObjectDistance,
} from './spectacle.js';
export {
  corneaToLensVergence,
  lensToCorneaVergence,
  computeAxialLength_m,
  externalToLensAmplitude_D,
  lensToExternalAmplitude_D,
  uncorrectedNearPointToLensCapacity_D,
  resolveEyeInput,
  computeClearInterval,
  evaluateCoupledEye,
} from './eye.js';
export { evaluateTwoLayerScene } from './scene.js';
export {
  translateParaxial,
  refractParaxial,
  computeDirectRayBlur_m,
  traceParaxialBundle,
  traceIsolatedSpectacleBundle,
} from './raytrace.js';
export * from './spectral.js';
export * from './refraction.js';
