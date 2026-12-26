/**
 * Canonical Application State & Typed Action Dispatcher (`src/core/state.ts`)
 *
 * Powers the Sakura Atelier Light redesign while preserving 100% of the pure SI
 * optical & spectral kernel (`src/science/`):
 * - Single shared `explodedSeparation` [0..1] across scroll, pointer drag, slider, play/reverse, and inspection restore.
 * - Direct-manipulation Ray Diagram Studio state (draggable asymmetric object distance & height,
 *   draggable spectacle lens insertion/power/vertex distance, draggable focal points, draggable receiving screen,
 *   10-step animated ray construction, and "Show what the eye thinks it is looking at").
 * - Synchronised 4-view optical state (real-world object, ray diagram, 180-deg inverted retinal image, perceived courtyard/crane scene).
 * - Progressive disclosure (`student` | `physics` | `derivation` | `presentation`) and 4-stage Retina Zoom journey.
 */

import {
  DEFAULT_READING_DISTANCE_M,
  EYE_PRESETS,
  PUPIL_BOUNDS_M,
  evaluateCoupledEye,
  evaluateReceptorResponse,
  evaluateTwoLayerScene,
  solveDistanceCorrection,
  solveNearCorrection,
  traceParaxialBundle,
  type AccommodationMode,
  type AdaptationDirection,
  type CoupledEyeResult,
  type CvdType,
  type DistanceInput,
  type EyeInput,
  type IlluminationRegime,
  type NearPointBasis,
  type RayBundleResult,
  type ReceptorResponseResult,
  type TwoLayerSceneResult,
} from '../science/index.js';

export type LabMode = 'distance' | 'reading' | 'free' | 'refraction' | 'extensions';
export type StudentDepth = 'student' | 'physics' | 'derivation' | 'presentation';
export type DepthMode = 'concept' | 'graph' | 'derivation';
export type DistanceUnit = 'cm' | 'm';
export type QualityTier = 'high' | 'balanced' | 'low';
export type AnatomyPartId =
  | 'cornea'
  | 'iris'
  | 'ciliary'
  | 'lens'
  | 'retina'
  | 'choroid'
  | 'sclera'
  | 'opticNerve';
export type Stage3DMode = 'globe' | 'section' | 'exploded' | 'retina';
export type DissectViewMode = 'layered' | 'section' | 'stage3d';
export type StudioMode = 'eye_coupled' | 'thin_lens' | 'screen_bench';
export type CorrectionScenario = 'myopia' | 'hypermetropia' | 'presbyopia' | 'compare_near' | 'custom';
export type MultiViewLayout = 'diagram_lead' | 'scene_lead' | 'classroom_quad';
export type RetinaRegion = 'peripheral' | 'foveola' | 'disc';
export type RetinaZoomStage = 'globe_wall' | 'fundus' | 'tissue' | 'receptors';

export interface OculisState {
  // Global UX, accessibility & presentation modes
  readonly guidedProgress: number;
  readonly studentDepth: StudentDepth;
  readonly presentationMode: boolean;
  readonly teacherMode: boolean;
  readonly reducedMotion: boolean;
  readonly lowPowerMode: boolean;
  readonly qualityTier: QualityTier;
  readonly screenshotMode: boolean;

  // 01. Opening Hero virtual illumination (simulated pupil reflex)
  readonly heroIllumination: number; // 0 (starlight) .. 1 (morning sun)

  // 02. Signature Photorealistic Dissection & Component Inspection
  readonly dissectViewMode: DissectViewMode;
  readonly stage3DMode: Stage3DMode;
  readonly explodedSeparation: number; // 0..1 shared across scroll, drag, slider, play/reverse
  readonly explosionPlayDir: -1 | 0 | 1;
  readonly lensSchematicallySeparated: boolean;
  readonly selectedPart: AnatomyPartId | null;
  readonly savedSeparationBeforeInspect: number | null;
  readonly inspectCorneaMedium: 'air' | 'water' | 'airMask';
  readonly inspectCiliaryState: 'relaxed' | 'contracted';

  // 03. Interactive Ray Diagram Studio & Synchronised 4-View Correction Lab
  readonly studioMode: StudioMode;
  readonly correctionScenario: CorrectionScenario;
  readonly multiViewLayout: MultiViewLayout;
  readonly labMode: LabMode;
  readonly depthMode: DepthMode;
  readonly distanceUnit: DistanceUnit;

  // Direct-manipulation optical object & lens parameters
  readonly targetDistance_m: DistanceInput;
  readonly objectHeight_m: number; // 0.02 .. 0.14 m
  readonly objectOffsetY_m: number; // -0.05 .. +0.05 m
  readonly lensInserted: boolean;
  readonly trialPower_D: number;
  readonly vertexDistance_m: number; // 0.000 .. 0.022 m
  readonly thinLensFocal_m: number; // dedicated thin-lens focal explorer

  // Prescription solver inputs
  readonly farPointInput_m: number | null;
  readonly nearPointInput_m: number | null;
  readonly nearPointBasis: NearPointBasis;
  readonly distancePowerForAdd_D: number | null;

  // Eye physiology
  readonly eyePreset: string;
  readonly eyeInput: EyeInput | undefined;
  readonly accommodationMode: AccommodationMode;
  readonly manualA_D: number;
  readonly pupil_m: number;
  readonly irisLocked: boolean;

  // Dual-layer courtyard + crane & Before/After comparison
  readonly primaryTarget: 'near' | 'far';
  readonly compareBeforeAfter: boolean; // split or toggle uncorrected vs corrected
  readonly showWhatEyeThinks: boolean; // explicit virtual-object discovery reveal
  readonly showWhyAligned: boolean;
  readonly cataractScatter: boolean;

  // 10-step animated Ray Construction ("Watch Physics Happen", §22)
  readonly rayStep: number; // 1..10 (10 = complete construction)
  readonly rayPlaying: boolean;
  readonly raySlowMotion: boolean;
  readonly showRay1Parallel: boolean;
  readonly showRay2Chief: boolean;
  readonly showRay3Focal: boolean;
  readonly showFocalPoints: boolean;
  readonly showVirtualExtensions: boolean;
  readonly showMeasurements: boolean;
  readonly showAnatomicalUnderlay: boolean;
  readonly compareUncorrected: boolean;
  readonly isolatedScreenTest: boolean;
  readonly screenZ_m: number;

  // 04. Retina Microscopic Journey, Spectral Sensitivity & Adaptation
  readonly retinaZoomStage: RetinaZoomStage;
  readonly fundusCutActive: boolean;
  readonly retinaRegion: RetinaRegion;
  readonly showRelativeResponse: boolean; // defaults false (explanatory false colour opt-in)
  readonly wavelength_nm: number;
  readonly radiantEnergy: number;
  readonly illuminationRegime: IlluminationRegime;
  readonly adaptationTimeMin: number;
  readonly adaptationDirection: AdaptationDirection;
  readonly adaptationPlaying: boolean;

  // 05. Visual Pathway & Machado 2009 CVD
  readonly activeHemifield: 'both' | 'left' | 'right';
  readonly traceProgress: number;
  readonly tracePlaying: boolean;
  readonly cvdType: CvdType;
  readonly cvdSeverity: number;

  // Class XII Refraction Bench & Wave Diffraction Extensions
  readonly snellN1: number;
  readonly snellN2: number;
  readonly snellAngle_deg: number;
  readonly corneaMedium: 'air' | 'water' | 'airMask';
  readonly lensmakerN: number;
  readonly lensmakerR1_m: number;
  readonly lensmakerR2_m: number;
  readonly comboP1_D: number;
  readonly comboP2_D: number;
  readonly comboSep_m: number;
  readonly showDiffractionWave: boolean;

  // Non-blocking validation warning (preserves last valid optical snapshot)
  readonly inputWarning: string | null;
}

export interface DerivedOpticalSnapshot {
  readonly effectivePower_D: number;
  readonly coupled: CoupledEyeResult;
  readonly uncorrectedComparison: CoupledEyeResult;
  readonly twoLayer: TwoLayerSceneResult | null;
  readonly twoLayerUncorrected: TwoLayerSceneResult | null;
  readonly rays: RayBundleResult | null;
  readonly uncorrectedRays: RayBundleResult | null;
  readonly receptor: ReceptorResponseResult;
}

export type OculisAction =
  | { type: 'SET_PATCH'; patch: Partial<OculisState>; recordUndo?: boolean }
  | { type: 'SET_EYE_PRESET'; preset: string }
  | { type: 'APPLY_SCENARIO'; scenario: CorrectionScenario }
  | { type: 'SELECT_ANATOMY_PART'; part: AnatomyPartId | null }
  | { type: 'SOLVE_DISTANCE_FROM_FAR_POINT'; F_m: number; R_m?: DistanceInput }
  | { type: 'SOLVE_READING_FROM_NEAR_POINT'; N_m: number; R_m: number }
  | { type: 'SET_CUSTOM_EYE'; eye: EyeInput }
  | { type: 'UNDO' }
  | { type: 'RESET_ALL' };

export function createInitialState(): OculisState {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const urlReduced = params?.get('reducedMotion') === '1';
  const urlScreenshot = params?.get('screenshot') === '1';
  const urlLowPower = params?.get('lowPower') === '1';
  const urlP = params?.get('p');
  const parsedP = urlP !== null ? Math.max(0, Math.min(1, Number(urlP) || 0)) : 0;

  return {
    guidedProgress: parsedP,
    studentDepth: 'student',
    presentationMode: false,
    teacherMode: false,
    reducedMotion: Boolean(prefersReduced || urlReduced),
    lowPowerMode: Boolean(urlLowPower),
    qualityTier: 'high',
    screenshotMode: Boolean(urlScreenshot),

    heroIllumination: 0.58,

    dissectViewMode: 'layered',
    stage3DMode: 'globe',
    explodedSeparation: 0,
    explosionPlayDir: 0,
    lensSchematicallySeparated: false,
    selectedPart: null,
    savedSeparationBeforeInspect: null,
    inspectCorneaMedium: 'air',
    inspectCiliaryState: 'relaxed',

    studioMode: 'eye_coupled',
    correctionScenario: 'myopia',
    multiViewLayout: 'scene_lead',
    labMode: 'distance',
    depthMode: 'concept',
    distanceUnit: 'cm',

    targetDistance_m: 'infinity',
    objectHeight_m: 0.06,
    objectOffsetY_m: 0,
    lensInserted: true,
    trialPower_D: -2.0,
    vertexDistance_m: 0,
    thinLensFocal_m: 0.35,

    farPointInput_m: 0.5,
    nearPointInput_m: 0.5,
    nearPointBasis: 'uncorrected',
    distancePowerForAdd_D: -2.0,

    eyePreset: 'myope2D',
    eyeInput: { ...EYE_PRESETS.myope2D },
    accommodationMode: 'auto',
    manualA_D: 0,
    pupil_m: PUPIL_BOUNDS_M.default_m,
    irisLocked: false,

    primaryTarget: 'far',
    compareBeforeAfter: true,
    showWhatEyeThinks: true,
    showWhyAligned: false,
    cataractScatter: false,

    rayStep: 10,
    rayPlaying: false,
    raySlowMotion: false,
    showRay1Parallel: true,
    showRay2Chief: true,
    showRay3Focal: true,
    showFocalPoints: true,
    showVirtualExtensions: true,
    showMeasurements: true,
    showAnatomicalUnderlay: true,
    compareUncorrected: true,
    isolatedScreenTest: false,
    screenZ_m: 0.75,

    retinaZoomStage: 'fundus',
    fundusCutActive: false,
    retinaRegion: 'peripheral',
    showRelativeResponse: false,
    wavelength_nm: 520,
    radiantEnergy: 1.0,
    illuminationRegime: 'photopic',
    adaptationTimeMin: 0,
    adaptationDirection: 'bright_to_dark',
    adaptationPlaying: false,

    activeHemifield: 'both',
    traceProgress: 0,
    tracePlaying: false,
    cvdType: 'normal',
    cvdSeverity: 1.0,

    snellN1: 1.0,
    snellN2: 1.376,
    snellAngle_deg: 35,
    corneaMedium: 'air',
    lensmakerN: 1.5,
    lensmakerR1_m: 0.2,
    lensmakerR2_m: -0.2,
    comboP1_D: 4.0,
    comboP2_D: 2.0,
    comboSep_m: 0.0,
    showDiffractionWave: false,

    inputWarning: null,
  };
}

type Listener = (state: OculisState, snapshot: DerivedOpticalSnapshot) => void;

class OculisStore {
  private state: OculisState;
  private lastValidSnapshot: DerivedOpticalSnapshot;
  private undoStack: OculisState[] = [];
  private listeners = new Set<Listener>();

  constructor() {
    this.state = createInitialState();
    this.lastValidSnapshot = this.computeSnapshot(this.state);
  }

  getState(): OculisState {
    return this.state;
  }

  getSnapshot(): DerivedOpticalSnapshot {
    return this.lastValidSnapshot;
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  dispatch(action: OculisAction): void {
    const prev = this.state;
    let next: OculisState = prev;

    switch (action.type) {
      case 'RESET_ALL': {
        this.undoStack = [];
        next = {
          ...createInitialState(),
          reducedMotion: prev.reducedMotion,
          lowPowerMode: prev.lowPowerMode,
          qualityTier: prev.qualityTier,
          screenshotMode: prev.screenshotMode,
        };
        break;
      }
      case 'UNDO': {
        const popped = this.undoStack.pop();
        if (!popped) return;
        next = popped;
        break;
      }
      case 'SET_PATCH': {
        if (action.recordUndo) {
          this.pushUndo(prev);
        }
        next = {
          ...prev,
          ...action.patch,
          inputWarning: 'inputWarning' in action.patch ? (action.patch.inputWarning ?? null) : null,
        };
        break;
      }
      case 'SELECT_ANATOMY_PART': {
        if (action.part === null) {
          // Restore exact prior separation when returning from focused component inspection (Section 20)
          next = {
            ...prev,
            selectedPart: null,
            explodedSeparation: prev.savedSeparationBeforeInspect ?? prev.explodedSeparation,
            savedSeparationBeforeInspect: null,
            explosionPlayDir: 0,
          };
        } else {
          const savedSep =
            prev.selectedPart === null ? prev.explodedSeparation : prev.savedSeparationBeforeInspect;
          next = {
            ...prev,
            selectedPart: action.part,
            savedSeparationBeforeInspect: savedSep,
            explodedSeparation: Math.max(0.62, prev.explodedSeparation),
            explosionPlayDir: 0,
          };
        }
        break;
      }
      case 'APPLY_SCENARIO': {
        this.pushUndo(prev);
        if (action.scenario === 'myopia') {
          next = {
            ...prev,
            correctionScenario: 'myopia',
            studioMode: 'eye_coupled',
            isolatedScreenTest: false,
            labMode: 'distance',
            eyePreset: 'myope2D',
            eyeInput: { ...EYE_PRESETS.myope2D },
            farPointInput_m: 0.5,
            targetDistance_m: 'infinity',
            primaryTarget: 'far',
            lensInserted: true,
            trialPower_D: -2.0,
            vertexDistance_m: 0,
            accommodationMode: 'auto',
            showWhatEyeThinks: true,
            compareUncorrected: true,
            compareBeforeAfter: true,
            inputWarning: null,
          };
        } else if (action.scenario === 'hypermetropia') {
          next = {
            ...prev,
            correctionScenario: 'hypermetropia',
            studioMode: 'eye_coupled',
            isolatedScreenTest: false,
            labMode: 'reading',
            eyePreset: 'discovery5Hyperope',
            eyeInput: { ...EYE_PRESETS.discovery5Hyperope },
            nearPointInput_m: 0.5,
            nearPointBasis: 'uncorrected',
            targetDistance_m: 0.25,
            primaryTarget: 'near',
            lensInserted: true,
            trialPower_D: 2.0,
            vertexDistance_m: 0,
            accommodationMode: 'auto',
            showWhatEyeThinks: true,
            compareUncorrected: true,
            compareBeforeAfter: true,
            inputWarning: null,
          };
        } else if (action.scenario === 'presbyopia') {
          next = {
            ...prev,
            correctionScenario: 'presbyopia',
            studioMode: 'eye_coupled',
            isolatedScreenTest: false,
            labMode: 'reading',
            eyePreset: 'nearPoint50cm',
            eyeInput: { ...EYE_PRESETS.nearPoint50cm },
            nearPointInput_m: 0.5,
            nearPointBasis: 'uncorrected',
            targetDistance_m: 0.25,
            primaryTarget: 'near',
            lensInserted: true,
            trialPower_D: 2.0,
            vertexDistance_m: 0,
            accommodationMode: 'auto',
            showWhatEyeThinks: true,
            compareUncorrected: true,
            compareBeforeAfter: true,
            inputWarning: null,
          };
        } else if (action.scenario === 'compare_near') {
          next = {
            ...prev,
            correctionScenario: 'compare_near',
            studioMode: 'eye_coupled',
            isolatedScreenTest: false,
            labMode: 'reading',
            eyePreset: 'discovery5Hyperope',
            eyeInput: { ...EYE_PRESETS.discovery5Hyperope },
            nearPointInput_m: 0.5,
            targetDistance_m: 0.25,
            primaryTarget: 'near',
            lensInserted: true,
            trialPower_D: 2.0,
            vertexDistance_m: 0,
            accommodationMode: 'auto',
            showWhatEyeThinks: true,
            compareUncorrected: true,
            compareBeforeAfter: true,
            inputWarning: null,
          };
        } else {
          next = {
            ...prev,
            correctionScenario: 'custom',
            studioMode: 'eye_coupled',
            isolatedScreenTest: false,
            labMode: 'free',
            eyePreset: 'emmetrope',
            eyeInput: { ...EYE_PRESETS.emmetrope },
            targetDistance_m: 0.4,
            primaryTarget: 'near',
            lensInserted: false,
            trialPower_D: 0,
            accommodationMode: 'auto',
            inputWarning: null,
          };
        }
        break;
      }
      case 'SET_EYE_PRESET': {
        this.pushUndo(prev);
        if (action.preset === 'isolated') {
          next = {
            ...prev,
            eyePreset: 'isolated',
            eyeInput: undefined,
            inputWarning: null,
          };
        } else if (EYE_PRESETS[action.preset]) {
          const presetEye = { ...EYE_PRESETS[action.preset] };
          next = {
            ...prev,
            eyePreset: action.preset,
            eyeInput: presetEye,
            farPointInput_m:
              presetEye.E_D !== undefined && presetEye.E_D < 0 ? -1 / presetEye.E_D : null,
            nearPointInput_m: presetEye.N_uncorr_m ?? prev.nearPointInput_m,
            inputWarning: null,
          };
        }
        break;
      }
      case 'SOLVE_DISTANCE_FROM_FAR_POINT': {
        this.pushUndo(prev);
        const R_m = action.R_m ?? 'infinity';
        const solved = solveDistanceCorrection({
          F_m: action.F_m,
          R_m,
          e_m: prev.vertexDistance_m,
        });
        if (!solved.ok) {
          this.state = { ...prev, inputWarning: solved.message };
          this.notify();
          return;
        }
        next = {
          ...prev,
          labMode: 'distance',
          farPointInput_m: action.F_m,
          targetDistance_m: R_m,
          primaryTarget: R_m === 'infinity' || R_m > 1.0 ? 'far' : 'near',
          lensInserted: true,
          trialPower_D: solved.value.P_D,
          eyePreset: 'custom',
          eyeInput: { F_m: action.F_m, A_lens_max_D: prev.eyeInput?.A_lens_max_D ?? 8.0 },
          inputWarning: null,
        };
        break;
      }
      case 'SOLVE_READING_FROM_NEAR_POINT': {
        this.pushUndo(prev);
        const solved = solveNearCorrection({
          N_m: action.N_m,
          R_m: action.R_m,
          e_m: prev.vertexDistance_m,
          nearPointBasis: prev.nearPointBasis,
          P_dist_D: prev.distancePowerForAdd_D ?? undefined,
        });
        if (!solved.ok) {
          this.state = { ...prev, inputWarning: solved.message };
          this.notify();
          return;
        }
        const nextEye: EyeInput =
          prev.eyeInput?.E_D !== undefined
            ? { E_D: prev.eyeInput.E_D, N_uncorr_m: action.N_m }
            : { N_uncorr_m: action.N_m };
        next = {
          ...prev,
          labMode: 'reading',
          nearPointInput_m: action.N_m,
          targetDistance_m: action.R_m,
          primaryTarget: 'near',
          lensInserted: true,
          trialPower_D: solved.value.P_near_D,
          eyePreset: 'custom',
          eyeInput: nextEye,
          inputWarning: null,
        };
        break;
      }
      case 'SET_CUSTOM_EYE': {
        this.pushUndo(prev);
        next = {
          ...prev,
          eyePreset: 'custom',
          eyeInput: action.eye,
          inputWarning: null,
        };
        break;
      }
    }

    const effP = next.lensInserted ? next.trialPower_D : 0;
    const testCoupled = evaluateCoupledEye({
      R_m: next.targetDistance_m,
      P_D: effP,
      e_m: next.vertexDistance_m,
      eye: next.eyeInput,
      mode: next.accommodationMode,
      manualA_D: next.manualA_D,
      pupil_m: next.pupil_m,
    });

    if (!testCoupled.ok) {
      this.state = { ...prev, inputWarning: testCoupled.message };
      this.notify();
      return;
    }

    this.state = next;
    this.lastValidSnapshot = this.computeSnapshot(next);
    this.notify();
  }

  private pushUndo(s: OculisState): void {
    this.undoStack.push(s);
    if (this.undoStack.length > 24) {
      this.undoStack.shift();
    }
  }

  private computeSnapshot(s: OculisState): DerivedOpticalSnapshot {
    const effectivePower_D = s.lensInserted ? s.trialPower_D : 0;

    const coupledRes = evaluateCoupledEye({
      R_m: s.targetDistance_m,
      P_D: effectivePower_D,
      e_m: s.vertexDistance_m,
      eye: s.eyeInput,
      mode: s.accommodationMode,
      manualA_D: s.manualA_D,
      pupil_m: s.pupil_m,
    });
    const coupled = coupledRes.ok ? coupledRes.value : this.lastValidSnapshot.coupled;

    const uncorrRes = evaluateCoupledEye({
      R_m: s.targetDistance_m,
      P_D: 0,
      e_m: s.vertexDistance_m,
      eye: s.eyeInput,
      mode: s.accommodationMode,
      manualA_D: s.manualA_D,
      pupil_m: s.pupil_m,
    });
    const uncorrectedComparison = uncorrRes.ok ? uncorrRes.value : coupled;

    // Synchronised two-layer crane (near, or finite targetDistance_m when <= 0.8 m) + courtyard tower (infinity)
    const twoLayerEye: EyeInput =
      s.eyeInput?.E_D !== undefined
        ? s.eyeInput
        : s.eyeInput?.F_m !== undefined
          ? { E_D: -1 / s.eyeInput.F_m, A_lens_max_D: s.eyeInput.A_lens_max_D ?? 8.0 }
          : EYE_PRESETS.emmetrope;

    const nearDist =
      s.targetDistance_m !== 'infinity' && s.targetDistance_m <= 1.2
        ? Math.max(0.15, s.targetDistance_m)
        : DEFAULT_READING_DISTANCE_M;

    const activePrimary: 'near' | 'far' =
      s.targetDistance_m === 'infinity' || (typeof s.targetDistance_m === 'number' && s.targetDistance_m > 1.5)
        ? 'far'
        : 'near';

    const twoLayerRes = evaluateTwoLayerScene({
      primaryTarget: activePrimary,
      R_near_m: nearDist,
      R_far_m: 'infinity',
      eye: twoLayerEye,
      P_D: effectivePower_D,
      e_m: s.vertexDistance_m,
      mode: s.accommodationMode,
      manualA_D: s.manualA_D,
      pupil_m: s.pupil_m,
    });
    const twoLayer = twoLayerRes.ok ? twoLayerRes.value : null;

    const twoLayerUncorrRes = evaluateTwoLayerScene({
      primaryTarget: activePrimary,
      R_near_m: nearDist,
      R_far_m: 'infinity',
      eye: twoLayerEye,
      P_D: 0,
      e_m: s.vertexDistance_m,
      mode: s.accommodationMode,
      manualA_D: s.manualA_D,
      pupil_m: s.pupil_m,
    });
    const twoLayerUncorrected = twoLayerUncorrRes.ok ? twoLayerUncorrRes.value : twoLayer;

    let rays: RayBundleResult | null = null;
    let uncorrectedRays: RayBundleResult | null = null;
    if (coupled.internalState === 'determined' && coupled.E_D !== null) {
      const A_used = coupled.A_lens_achieved_D ?? s.manualA_D;
      const rr = traceParaxialBundle({
        R_m: s.targetDistance_m,
        P_D: effectivePower_D,
        e_m: s.vertexDistance_m,
        E_D: coupled.E_D,
        A_lens_D: A_used,
        pupil_m: s.pupil_m,
        objectPos_m: { x_m: 0, y_m: s.objectOffsetY_m + s.objectHeight_m },
      });
      if (rr.ok) rays = rr.value;

      const A_uncorr = uncorrectedComparison.A_lens_achieved_D ?? s.manualA_D;
      const ur = traceParaxialBundle({
        R_m: s.targetDistance_m,
        P_D: 0,
        e_m: s.vertexDistance_m,
        E_D: coupled.E_D,
        A_lens_D: A_uncorr,
        pupil_m: s.pupil_m,
        objectPos_m: { x_m: 0, y_m: s.objectOffsetY_m + s.objectHeight_m },
      });
      if (ur.ok) uncorrectedRays = ur.value;
    }

    const receptor = evaluateReceptorResponse({
      wavelength_nm: s.wavelength_nm,
      radiantEnergy: s.radiantEnergy,
      pupil_m: s.pupil_m,
      adaptationTimeMin: s.adaptationTimeMin,
      adaptationDirection: s.adaptationDirection,
    });

    return {
      effectivePower_D,
      coupled,
      uncorrectedComparison,
      twoLayer,
      twoLayerUncorrected,
      rays,
      uncorrectedRays,
      receptor,
    };
  }

  private notify(): void {
    for (const fn of this.listeners) {
      fn(this.state, this.lastValidSnapshot);
    }
  }
}

export const store = new OculisStore();
