/**
 * Pure TypeScript type contracts for the Oculis Atelier V3 optical kernel.
 *
 * Units across the entire science kernel are strictly SI:
 * - lengths / coordinates: metres (`m`)
 * - optical powers / vergences: dioptres (`D = m^-1`)
 * - angles: radians (`rad`)
 *
 * Zero DOM, renderer, or network dependencies.
 */

export type DistanceInput = number | 'infinity';
export type AccommodationMode = 'auto' | 'manual';
export type NearPointBasis = 'uncorrected' | 'distance_corrected';
export type LensType = 'diverging' | 'converging' | 'plano';
export type OutputClass =
  | 'diverging_virtual'
  | 'parallel'
  | 'converging_real_prospective';
export type CrossingRelation =
  | 'none'
  | 'crosses_before_cornea'
  | 'at_cornea_singularity'
  | 'intercepted_by_eye';
export type VitreousClass =
  | 'converging'
  | 'collimated'
  | 'diverging'
  | 'undetermined';
export type ClearStatus =
  | 'sharp_with_reserve'
  | 'sharp_at_near_limit'
  | 'sharp_at_far_limit'
  | 'blurred_too_close'
  | 'blurred_too_far'
  | 'blurred_manual_defocus'
  | 'singular_at_cornea'
  | 'undetermined';

export type ValidationErrorCode =
  | 'NON_POSITIVE_DISTANCE'
  | 'DISTANCE_NOT_GREATER_THAN_VERTEX'
  | 'INCOMPATIBLE_FAR_POINT_AND_E'
  | 'HYPEROPIA_HAS_NO_REAL_FAR_POINT'
  | 'NEGATIVE_ACCOMMODATION_AMPLITUDE'
  | 'VIRTUAL_OBJECT_OUTSIDE_REAL_PROBLEM'
  | 'INVALID_PUPIL_DIAMETER'
  | 'INVALID_VERTEX_DISTANCE'
  | 'MISSING_DISTANCE_POWER_FOR_CORRECTED_NEAR_POINT'
  | 'NON_FINITE_INPUT';

export type ValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | {
      readonly ok: false;
      readonly code: ValidationErrorCode;
      readonly message: string;
    };

/** Labelled two-plane schematic eye teaching fixture (not a clinical norm). */
export interface SchematicEyeParams {
  /** Equivalent corneal power in dioptres (D). */
  readonly C_D: number;
  /** Equivalent relaxed crystalline lens power in dioptres (D). */
  readonly L_D: number;
  /** Separation between corneal and lens planes in metres (m). */
  readonly h_m: number;
  /** Internal aqueous/vitreous refractive index (dimensionless). */
  readonly n: number;
}

export interface SpectacleForwardInput {
  /** Target distance magnitude measured in air from the corneal plane (`m` or `'infinity'`). */
  readonly R_m: DistanceInput;
  /** Signed thin spectacle lens power (`D`). */
  readonly P_D: number;
  /** Vertex distance from corneal plane to spectacle plane (`m`, default `0`). */
  readonly e_m?: number;
}

export interface SpectacleResult {
  /** Signed object coordinate relative to spectacle lens (`u = -(R - e)`), or `null` at infinity. */
  readonly u_m: number | null;
  /** Exact reciprocal `1/u` in dioptres (`0` at infinity). */
  readonly invU_D: number;
  /** Outgoing spectacle vergence in air (`B = P + 1/u`, D). */
  readonly B_D: number;
  /** Applied spectacle lens power (`D`). */
  readonly P_D: number;
  /** Vertex distance (`m`). */
  readonly e_m: number;
  /** True when `|P_D| <= EPS` (unchanged bundle; UI must not draw a phantom second object). */
  readonly isZeroPower: boolean;
  /** True when `|P_D| > 10 D` (outside default slider exploration range; exact value still returned). */
  readonly isPowerOutsideExploreRange: boolean;
  /** Optical class of the outgoing spectacle bundle. */
  readonly outputClass: OutputClass;
  /** Relationship between prospective real focus `v > 0` and corneal plane at `z = 0`. */
  readonly crossingRelation: CrossingRelation;
  /** Signed image coordinate relative to spectacle lens (`v = 1/B`, `m`), or `null` for parallel output. */
  readonly v_m: number | null;
  /** Positive apparent distance from the corneal plane (`e - v`) for a virtual image, else `null`. */
  readonly apparentDistanceFromEye_m: number | null;
  /** Finite transverse magnification `m = v/u`, or `null` for infinity object or parallel output. */
  readonly magnification: number | null;
  /** Signed focal length `f = 1/P` (`m`), or `null` when `P = 0`. */
  readonly f_m: number | null;
  readonly lensType: LensType;
}

export interface DistanceCorrectionInput {
  /** Real myopic far point distance magnitude from the corneal plane (`m`, `> e_m`). */
  readonly F_m: number;
  /** Target distance magnitude (`m` or `'infinity'`, default `'infinity'`). */
  readonly R_m?: DistanceInput;
  /** Spectacle vertex distance (`m`, default `0`). */
  readonly e_m?: number;
}

export interface DistanceCorrectionResult {
  readonly P_D: number;
  readonly isCorrectionNeeded: boolean;
  readonly isBoundaryLimit: boolean;
  readonly spectacle: SpectacleResult;
}

export interface NearCorrectionInput {
  /** Receded near point distance magnitude measured from the corneal plane (`m`, `> e_m`). */
  readonly N_m: number;
  /** Actual reading distance magnitude measured from the corneal plane (`m`, `> e_m`). */
  readonly R_m: number;
  /** Spectacle vertex distance (`m`, default `0`). */
  readonly e_m?: number;
  /** Whether `N_m` was measured uncorrected (default) or through distance correction. */
  readonly nearPointBasis?: NearPointBasis;
  /** Distance lens power at the same spectacle plane `e_m` (required for `distance_corrected` basis; optional for computing `ADD` in `uncorrected` basis). */
  readonly P_dist_D?: number;
}

export interface NearCorrectionResult {
  readonly P_near_D: number;
  /** Incremental near addition `P_near_D - P_dist_D` at plane `e_m`, or `null` if distance power not supplied. */
  readonly add_D: number | null;
  readonly nearPointBasis: NearPointBasis;
  readonly isPlusRequired: boolean;
  /** True when the solution sits exactly at the eye's zero-reserve near boundary (`v = -(N - e)`). */
  readonly isBoundaryLimit: boolean;
  readonly spectacle: SpectacleResult;
}

export interface InverseObjectInput {
  /** Signed spectacle power (`D`). */
  readonly P_D: number;
  /** Desired positive virtual image distance measured from the corneal plane (`m`, `> e_m`). */
  readonly T_virtual_m: number;
  /** Spectacle vertex distance (`m`, default `0`). */
  readonly e_m?: number;
}

export interface InverseObjectResult {
  readonly R_m: DistanceInput;
  readonly u_m: number | null;
  readonly invU_D: number;
  readonly v_m: number;
  readonly e_m: number;
}

/**
 * Eye specification supporting partial-data honesty:
 * - Supply `E_D` directly (negative myopia, 0 emmetropia, positive hyperopia), OR
 * - Supply `F_m` alone (infers `E_D = -1 / F_m`, leaves near limit undetermined unless `N_uncorr_m` or `A_lens_max_D` is also given), OR
 * - Supply `N_uncorr_m` alone (leaves `E_D` and internal eye state explicitly `'undetermined'`).
 */
export interface EyeInput {
  /** Signed corneal-plane correction required for relaxed infinity focus (`D`). */
  readonly E_D?: number;
  /** Real finite myopic far point from corneal plane (`m`). Incompatible with `E_D >= 0`. */
  readonly F_m?: number;
  /** Uncorrected near point from corneal plane (`m`). Requires `E_D + 1/N_uncorr_m >= 0` when `E_D` is known. */
  readonly N_uncorr_m?: number;
  /** Maximum added crystalline lens-plane accommodation power (`D`, `>= 0`). */
  readonly A_lens_max_D?: number;
  /** Maximum external (corneal-plane) accommodation amplitude (`D`, `>= 0`). Converted to lens plane if `A_lens_max_D` omitted. */
  readonly A_ext_max_D?: number;
}

export interface ClearIntervalInput {
  readonly P_D: number;
  readonly e_m?: number;
  readonly E_D: number;
  readonly A_lens_max_D: number;
  readonly params?: SchematicEyeParams;
}

export interface ClearIntervalResult {
  readonly Q_min_D: number;
  readonly Q_max_D: number;
  readonly A_ext_max_D: number;
  /** Closest real object distance in clear range (`m`), or `null` if no finite near limit exists. */
  readonly R_near_m: number | null;
  /** Farthest finite real object distance in clear range (`m`), or `null` when infinity is clear or no real distance is clear. */
  readonly R_far_m: number | null;
  readonly infinityClear: boolean;
  /** True if at least one real object distance (finite or infinity) lies within the clear range. */
  readonly hasClearRealRange: boolean;
}

export interface CoupledEyeInput {
  readonly R_m: DistanceInput;
  readonly P_D?: number;
  readonly e_m?: number;
  readonly eye?: EyeInput;
  readonly mode?: AccommodationMode;
  /** Fixed lens-plane added accommodation used when `mode === 'manual'` (`D`, default `0`). */
  readonly manualA_D?: number;
  /** Effective pupil diameter at the lens plane (`m`, default `0.004`). */
  readonly pupil_m?: number;
  readonly params?: SchematicEyeParams;
}

export interface CoupledEyeResult {
  readonly spectacle: SpectacleResult;
  readonly internalState: 'determined' | 'undetermined';
  readonly nearLimitState: 'determined' | 'undetermined';
  readonly undeterminedReason: string | null;
  readonly isSingularAtCornea: boolean;
  /** Signed corneal-plane refractive error `E` (`D`), or `null` if undetermined. */
  readonly E_D: number | null;
  /** Real myopic far point `F = -1/E` (`m`) only when `E < 0`; `'infinity'` when `E = 0`; `null` for hyperopia (`E > 0`) or undetermined. */
  readonly realFarPoint_m: DistanceInput | null;
  /** Incident vergence at the corneal plane (`Q = B / (1 - eB)`, `D`), or `null` at singularity. */
  readonly Q_D: number | null;
  /** Lens-to-retina axial distance `b(E)` (`m`), or `null` if undetermined. */
  readonly b_m: number | null;
  /** Cornea-to-lens transferred vergence `W(E)` for relaxed distance calibration (`D`), or `null` if undetermined. */
  readonly W_E_D: number | null;
  /** Cornea-to-lens transferred vergence `W(Q)` for current incident bundle (`D`), or `null` if undetermined/singular. */
  readonly W_Q_D: number | null;
  /** External corneal-plane accommodation demand (`E - Q`, `D`), or `null` if undetermined/singular. */
  readonly extDemand_D: number | null;
  /** Internal lens-plane accommodation required (`W(E) - W(Q)`, `D`), or `null` if undetermined/singular. */
  readonly A_lens_req_D: number | null;
  /** Maximum internal lens-plane capacity (`D`), or `null` if undetermined. */
  readonly A_lens_max_D: number | null;
  /** Achieved internal lens-plane accommodation (`D`), or `null` if undetermined/singular. */
  readonly A_lens_achieved_D: number | null;
  /** Remaining internal lens-plane accommodation reserve (`A_lens_max_D - A_lens_achieved_D`, `D`), or `null` if undetermined/singular. */
  readonly reserve_lens_D: number | null;
  /** True when target is sharply focused AND operating right at maximum accommodation (zero reserve). */
  readonly isAtNearLimit: boolean;
  /** Post-lens internal vitreous vergence (`W(Q) + L + A_ach`, `D`), or `null` if undetermined/singular. */
  readonly V_D: number | null;
  readonly vitreousClass: VitreousClass;
  /** Axial focus offset relative to retina (`n/V - b`, `m`; negative = in front, positive = behind), or `null` if `V <= 0`/singular/undetermined. */
  readonly focusOffset_m: number | null;
  /** On-axis geometric blur footprint diameter at retina (`m`), or `null` if undetermined. Always finite even at corneal singularity via direct ray tracing. */
  readonly blurDiameter_m: number | null;
  /** Effective pupil diameter used (`m`). */
  readonly pupil_m: number;
  /** Effective pupil aperture area `pi * (p/2)^2` (`m^2`). */
  readonly apertureArea_m2: number;
  readonly clearStatus: ClearStatus;
  readonly clearInterval: ClearIntervalResult | null;
}

export interface TwoLayerSceneInput {
  /** Which scene layer drives automatic accommodation (`'near'` crane or `'far'` tower). */
  readonly primaryTarget: 'near' | 'far';
  readonly R_near_m: number;
  readonly R_far_m: DistanceInput;
  readonly eye: EyeInput;
  readonly P_D?: number;
  readonly e_m?: number;
  readonly mode?: AccommodationMode;
  readonly manualA_D?: number;
  readonly pupil_m?: number;
  readonly params?: SchematicEyeParams;
}

export interface TwoLayerSceneResult {
  readonly primaryTarget: 'near' | 'far';
  /** Single shared lens-plane accommodation achieved for both layers (`D`). */
  readonly achievedA_D: number;
  readonly nearLayer: CoupledEyeResult;
  readonly farLayer: CoupledEyeResult;
}

export interface RayVertex {
  readonly z_m: number;
  readonly y_m: number;
}

export interface ConstructionSegment {
  readonly from: RayVertex;
  readonly to: RayVertex;
}

export interface RayTraceInput {
  readonly R_m: DistanceInput;
  readonly P_D?: number;
  readonly e_m?: number;
  readonly E_D: number;
  readonly A_lens_D: number;
  readonly pupil_m?: number;
  /** Transverse object coordinates (`m`) for finite `R_m` (`+x` right, `+y` up). Defaults to on-axis `(0, 0)`. */
  readonly objectPos_m?: { readonly x_m: number; readonly y_m: number };
  /** Incoming field angles (`rad`) for `R_m === 'infinity'` (`alpha = tan(theta)` in paraxial limit). Defaults to `(0, 0)`. */
  readonly fieldAngle_rad?: { readonly alphaX_rad: number; readonly alphaY_rad: number };
  /** Normalized pupil heights in `[-1, +1]` (multiplied by `pupil_m / 2`). Defaults to `[-1, 0, 1]`. */
  readonly pupilSamples?: readonly number[];
  readonly params?: SchematicEyeParams;
}

export interface RayBundleResult {
  /** Physical rays travelling strictly left to right and terminating at the retinal plane (`z = h + b`). */
  readonly physicalRays: ReadonlyArray<ReadonlyArray<RayVertex>>;
  /** Horizontal (X-Z) meridian physical rays for two-axis inversion checks. */
  readonly physicalRaysX: ReadonlyArray<ReadonlyArray<RayVertex>>;
  /** Dashed object-side extensions backwards from the spectacle plane to a virtual image (`B < 0` and `!isZeroPower`). */
  readonly virtualBackProjections: ReadonlyArray<ConstructionSegment>;
  /** Dotted extrapolations behind the intercepting retina to a projected posterior focus (`focusOffset_m > 0`). */
  readonly behindRetinaExtrapolations: ReadonlyArray<ConstructionSegment>;
  /** Prospective real focus coordinate of the isolated spectacle alone (`B > 0`), else `null`. */
  readonly isolatedSpectacleFocus_m: RayVertex | null;
  /** Virtual image coordinate (`B < 0` and `!isZeroPower`), else `null`. */
  readonly virtualImage_m: RayVertex | null;
  /** Physical crossing point inside the vitreous (`h < z < h + b`) when focus is in front of retina, else `null`. */
  readonly internalFocus_m: RayVertex | null;
  /** Physical crossing point between spectacle and cornea (`-e < z < 0`) when `0 < v < e`, else `null`. */
  readonly preCornealCrossing_m: RayVertex | null;
  /** Marginal ray spread `|y_top_ret - y_bot_ret|` at the retina (`m`). */
  readonly retinalFootprint_m: number;
  /** Horizontal marginal ray spread `|x_top_ret - x_bot_ret|` at the retina (`m`). */
  readonly retinalFootprintX_m: number;
  /** Chief-ray retinal coordinates (`m`) under anterior-to-posterior viewing (`+x` right, `+y` up). */
  readonly chiefRetina_m: { readonly x_m: number; readonly y_m: number };
  /** Transverse magnification `y_ret / y_obj` when off-axis finite object is given, else `null`. */
  readonly transverseMagnification: number | null;
  /** Exact retinal plane coordinate `z = h + b(E)` (`m`). */
  readonly retinaZ_m: number;
}

export interface IsolatedScreenTestInput {
  readonly R_m: DistanceInput;
  readonly P_D: number;
  readonly e_m?: number;
  /** Lens aperture diameter for the isolated spectacle screen test (`m`, default `0.020`). */
  readonly lensAperture_m?: number;
  /** Screen axial position `z_m > -e_m` on the transmission side (`m`, default `1.0`). */
  readonly screenZ_m?: number;
}

export interface IsolatedScreenTestResult {
  readonly spectacle: SpectacleResult;
  readonly screenZ_m: number;
  readonly canCatchSharpImageOnScreen: boolean;
  readonly sharpScreenZ_m: number | null;
  /** Geometric beam footprint diameter on the screen at `screenZ_m` (`m`). */
  readonly screenSpotDiameter_m: number;
  readonly physicalRays: ReadonlyArray<ReadonlyArray<RayVertex>>;
  readonly virtualBackProjections: ReadonlyArray<ConstructionSegment>;
}
