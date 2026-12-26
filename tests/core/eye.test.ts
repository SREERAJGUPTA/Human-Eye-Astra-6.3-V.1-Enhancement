import { describe, expect, it } from 'vitest';
import fixtures from '../../data/derived/optics-fixtures.json' with { type: 'json' };
import {
  DEFAULT_SCHEMATIC_EYE,
  EYE_PRESETS,
  computeAxialLength_m,
  computeClearInterval,
  corneaToLensVergence,
  evaluateCoupledEye,
  evaluateTwoLayerScene,
  lensToCorneaVergence,
  lensToExternalAmplitude_D,
  resolveEyeInput,
} from '../../src/science/index.js';
import type { AccommodationMode, DistanceInput } from '../../src/science/index.js';

const { dioptreAbs, metreAbs } = fixtures.tolerances;

function toDistanceInput(v: number | null): DistanceInput {
  return v === null ? 'infinity' : v;
}

describe('Coupled two-plane eye and scene engine (Checkpoint 2)', () => {
  it('matches design fixture baseline constants and exact W / W^-1 round-trip', () => {
    expect(corneaToLensVergence(0)).toBeCloseTo(fixtures.designFixtureConstants.W0_D, 8);
    expect(computeAxialLength_m(0)).toBeCloseTo(fixtures.designFixtureConstants.b0_m, 9);
    expect(computeAxialLength_m(-2)).toBeCloseTo(fixtures.designFixtureConstants.b_m2D_m, 9);
    expect(computeAxialLength_m(+2)).toBeCloseTo(fixtures.designFixtureConstants.b_p2D_m, 9);

    for (const x of [-10, -4, -2, 0, +2, +6]) {
      expect(lensToCorneaVergence(corneaToLensVergence(x))).toBeCloseTo(x, 10);
    }

    // Accommodation unit distinction: 4 D externally at 25 cm => 5.581895 D at internal lens.
    const a25 = corneaToLensVergence(0) - corneaToLensVergence(-4);
    expect(a25).toBeCloseTo(fixtures.designFixtureConstants.A_lens_25cm_E0_D, 8);
    // 1.000 D internal lens-plane capacity at E = 0 => 0.706259 D external amplitude.
    expect(lensToExternalAmplitude_D(0, 1.0)).toBeCloseTo(0.7062594033, 8);
  });

  it('passes all 28 independently derived coupled benchmarks in optics-fixtures.json', () => {
    for (const bm of fixtures.coupledBenchmarks) {
      const inp = bm.input as {
        R_m: number | null;
        P_D: number;
        e_m: number;
        E_D: number;
        A_lens_max_D?: number;
        mode: AccommodationMode;
        manualA_D?: number;
        pupil_m: number;
      };
      const exp = bm.expected;

      const res = evaluateCoupledEye({
        R_m: toDistanceInput(inp.R_m),
        P_D: inp.P_D,
        e_m: inp.e_m,
        eye: {
          E_D: inp.E_D,
          ...(inp.A_lens_max_D !== undefined ? { A_lens_max_D: inp.A_lens_max_D } : {}),
        },
        mode: inp.mode,
        manualA_D: inp.manualA_D ?? 0,
        pupil_m: inp.pupil_m,
        params: DEFAULT_SCHEMATIC_EYE,
      });

      expect(res.ok, `${bm.id} failed unexpectedly`).toBe(true);
      if (!res.ok) continue;
      const got = res.value;

      expect(got.spectacle.outputClass, `${bm.id} outputClass`).toBe(exp.outputClass);
      expect(got.spectacle.crossingRelation, `${bm.id} crossingRelation`).toBe(
        exp.crossingRelation,
      );
      expect(got.isSingularAtCornea, `${bm.id} isSingularAtCornea`).toBe(exp.isSingularAtCornea);
      expect(got.spectacle.B_D, `${bm.id} B_D`).toBeCloseTo(exp.B_D, 6);

      if (exp.v_m === null) {
        expect(got.spectacle.v_m, `${bm.id} v_m`).toBeNull();
      } else {
        expect(Math.abs((got.spectacle.v_m ?? NaN) - exp.v_m), `${bm.id} v_m`).toBeLessThan(
          metreAbs,
        );
      }

      if (exp.magnification === null) {
        expect(got.spectacle.magnification, `${bm.id} m`).toBeNull();
      } else {
        expect(got.spectacle.magnification, `${bm.id} m`).toBeCloseTo(exp.magnification, 6);
      }

      expect(Math.abs((got.b_m ?? NaN) - exp.b_m), `${bm.id} b_m`).toBeLessThan(metreAbs);

      if (exp.Q_D === null) {
        expect(got.Q_D, `${bm.id} Q_D`).toBeNull();
      } else {
        expect(Math.abs((got.Q_D ?? NaN) - exp.Q_D), `${bm.id} Q_D`).toBeLessThan(dioptreAbs);
      }

      if (exp.A_lens_req_D === null) {
        expect(got.A_lens_req_D, `${bm.id} A_req`).toBeNull();
      } else {
        expect(Math.abs((got.A_lens_req_D ?? NaN) - exp.A_lens_req_D), `${bm.id} A_req`).toBeLessThan(
          dioptreAbs,
        );
      }

      if (exp.A_lens_achieved_D === null) {
        expect(got.A_lens_achieved_D, `${bm.id} A_ach`).toBeNull();
      } else {
        expect(
          Math.abs((got.A_lens_achieved_D ?? NaN) - exp.A_lens_achieved_D),
          `${bm.id} A_ach`,
        ).toBeLessThan(dioptreAbs);
      }

      if (exp.V_D === null) {
        expect(got.V_D, `${bm.id} V_D`).toBeNull();
      } else {
        expect(Math.abs((got.V_D ?? NaN) - exp.V_D), `${bm.id} V_D`).toBeLessThan(dioptreAbs);
      }

      if (exp.focusOffset_m === null) {
        expect(got.focusOffset_m, `${bm.id} focusOffset`).toBeNull();
      } else {
        expect(
          Math.abs((got.focusOffset_m ?? NaN) - exp.focusOffset_m),
          `${bm.id} focusOffset`,
        ).toBeLessThan(metreAbs);
      }

      expect(
        Math.abs((got.blurDiameter_m ?? NaN) - exp.blurDiameter_m),
        `${bm.id} blurDiameter_m`,
      ).toBeLessThan(metreAbs);
    }
  });

  it('passes all 5 clear-range inversion benchmarks (CR-01..CR-05)', () => {
    for (const cr of fixtures.clearRangeBenchmarks) {
      const res = computeClearInterval({
        P_D: cr.P_D,
        e_m: cr.e_m,
        E_D: cr.E_D,
        A_lens_max_D: cr.A_lens_max_D,
      });
      expect(res.ok, `${cr.id} failed`).toBe(true);
      if (!res.ok) continue;

      expect(Math.abs(res.value.Q_min_D - cr.Q_min_D), `${cr.id} Q_min`).toBeLessThan(dioptreAbs);
      expect(Math.abs(res.value.Q_max_D - cr.Q_max_D), `${cr.id} Q_max`).toBeLessThan(dioptreAbs);
      expect(res.value.infinityClear, `${cr.id} infinityClear`).toBe(cr.infinityClear);

      if (cr.R_near_m === null) {
        expect(res.value.R_near_m, `${cr.id} R_near`).toBeNull();
      } else {
        expect(Math.abs((res.value.R_near_m ?? NaN) - cr.R_near_m), `${cr.id} R_near`).toBeLessThan(
          metreAbs,
        );
      }

      if (cr.R_far_m === null) {
        expect(res.value.R_far_m, `${cr.id} R_far`).toBeNull();
      } else {
        expect(Math.abs((res.value.R_far_m ?? NaN) - cr.R_far_m), `${cr.id} R_far`).toBeLessThan(
          metreAbs,
        );
      }
    }
  });

  it('distinguishes a zero-reserve near-point boundary solution from an eye with reserve', () => {
    // BM-04: +8/3 D at 25 cm for E = 0, N = 75 cm -> exact near limit (reserve = 0).
    const boundary = evaluateCoupledEye({
      R_m: 0.25,
      P_D: 8 / 3,
      eye: EYE_PRESETS.nearPoint75cm,
      mode: 'auto',
    });
    expect(boundary.ok).toBe(true);
    if (boundary.ok) {
      expect(boundary.value.isAtNearLimit).toBe(true);
      expect(boundary.value.clearStatus).toBe('sharp_at_near_limit');
      expect(boundary.value.reserve_lens_D).toBeCloseTo(0, 6);
    }

    // BM-08: +3.00 D at 25 cm for same eye -> sharp WITH reserve (> 0.46 D), but infinity blurred.
    const withReserve = evaluateCoupledEye({
      R_m: 0.25,
      P_D: 3.0,
      eye: EYE_PRESETS.nearPoint75cm,
      mode: 'auto',
    });
    expect(withReserve.ok).toBe(true);
    if (withReserve.ok) {
      expect(withReserve.value.isAtNearLimit).toBe(false);
      expect(withReserve.value.clearStatus).toBe('sharp_with_reserve');
      expect(withReserve.value.reserve_lens_D ?? 0).toBeGreaterThan(0.45);
      expect(withReserve.value.clearInterval?.infinityClear).toBe(false);
      expect(withReserve.value.clearInterval?.R_far_m).toBeCloseTo(1 / 3, 6);
    }
  });

  it('verifies Discovery 5 matched near-blur pair (Hyperope vs Presbyope) and masking at infinity', () => {
    const states = fixtures.discovery5SameBlurPair.states;
    const computedBlurs: Record<string, number> = {};

    for (const s of states) {
      const inp = s.input as {
        R_m: number | null;
        P_D: number;
        e_m: number;
        E_D: number;
        A_lens_max_D: number;
        mode: AccommodationMode;
        manualA_D?: number;
        pupil_m: number;
      };
      const res = evaluateCoupledEye({
        R_m: toDistanceInput(inp.R_m),
        P_D: inp.P_D,
        e_m: inp.e_m,
        eye: { E_D: inp.E_D, A_lens_max_D: inp.A_lens_max_D },
        mode: inp.mode,
        manualA_D: inp.manualA_D ?? 0,
        pupil_m: inp.pupil_m,
      });
      expect(res.ok, s.id).toBe(true);
      if (!res.ok) continue;
      expect(Math.abs((res.value.blurDiameter_m ?? NaN) - s.expected.blurDiameter_m)).toBeLessThan(
        metreAbs,
      );
      computedBlurs[s.id] = res.value.blurDiameter_m!;
    }

    // Identical blur at 25 cm, completely separated at infinity when A = 0 locked, then masked in auto!
    expect(computedBlurs['D5-HYP-25']).toBeCloseTo(computedBlurs['D5-PRESB-25'], 10);
    expect(computedBlurs['D5-HYP-INF-LOCKED']).toBeGreaterThan(0.00015);
    expect(computedBlurs['D5-PRESB-INF-LOCKED']).toBe(0);
    expect(computedBlurs['D5-HYP-INF-AUTO']).toBe(0);
  });

  it('enforces partial-data honesty when E or N is missing and rejects conflicting eye inputs', () => {
    // Near point N alone -> external spectacle solved, internal eye explicitly undetermined.
    const nOnly = evaluateCoupledEye({
      R_m: 0.25,
      P_D: 8 / 3,
      eye: { N_uncorr_m: 0.75 },
    });
    expect(nOnly.ok).toBe(true);
    if (nOnly.ok) {
      expect(nOnly.value.spectacle.v_m).toBeCloseTo(-0.75, 10);
      expect(nOnly.value.internalState).toBe('undetermined');
      expect(nOnly.value.blurDiameter_m).toBeNull();
      expect(nOnly.value.clearStatus).toBe('undetermined');
    }

    // Far point F alone -> fixes E = -2 D at infinity (relaxed), leaves near accommodation undetermined.
    const fOnlyInf = evaluateCoupledEye({
      R_m: 'infinity',
      P_D: -2.0,
      eye: { F_m: 0.5 },
      mode: 'auto',
    });
    expect(fOnlyInf.ok).toBe(true);
    if (fOnlyInf.ok) {
      expect(fOnlyInf.value.internalState).toBe('determined');
      expect(fOnlyInf.value.nearLimitState).toBe('undetermined');
      expect(fOnlyInf.value.E_D).toBeCloseTo(-2.0, 10);
      expect(fOnlyInf.value.blurDiameter_m).toBe(0);
    }

    const fOnlyNear = evaluateCoupledEye({
      R_m: 0.25,
      P_D: -2.0,
      eye: { F_m: 0.5 },
      mode: 'auto',
    });
    expect(fOnlyNear.ok).toBe(true);
    if (fOnlyNear.ok) {
      expect(fOnlyNear.value.nearLimitState).toBe('undetermined');
      expect(fOnlyNear.value.clearStatus).toBe('undetermined');
      expect(fOnlyNear.value.blurDiameter_m).toBeNull();
    }

    // INV-01: E = 0 D conflicts with finite far point F = 50 cm.
    const inv01 = resolveEyeInput({ E_D: 0, F_m: 0.5 });
    expect(inv01.ok).toBe(false);
    if (!inv01.ok) expect(inv01.code).toBe('INCOMPATIBLE_FAR_POINT_AND_E');

    // INV-04: E = -2 D with uncorrected N = 80 cm -> negative amplitude (-0.75 D).
    const inv04 = resolveEyeInput({ E_D: -2, N_uncorr_m: 0.8 });
    expect(inv04.ok).toBe(false);
    if (!inv04.ok) expect(inv04.code).toBe('NEGATIVE_ACCOMMODATION_AMPLITUDE');

    // INV-05: Hyperope E = +2 D cannot accept real finite far point F = 50 cm.
    const inv05 = resolveEyeInput({ E_D: +2, F_m: 0.5 });
    expect(inv05.ok).toBe(false);
    if (!inv05.ok) expect(inv05.code).toBe('HYPEROPIA_HAS_NO_REAL_FAR_POINT');

    // Incompatible N_uncorr_m is still caught even when A_lens_max_D is also supplied.
    const inv04WithA = resolveEyeInput({ E_D: -2, N_uncorr_m: 0.8, A_lens_max_D: 2 });
    expect(inv04WithA.ok).toBe(false);
    if (!inv04WithA.ok) expect(inv04WithA.code).toBe('NEGATIVE_ACCOMMODATION_AMPLITUDE');

    // Over-minused eye with limited capacity can have zero clear real viewing range.
    const overMinused = computeClearInterval({
      P_D: -5.0,
      e_m: 0,
      E_D: -2.0,
      A_lens_max_D: 1.0,
    });
    expect(overMinused.ok).toBe(true);
    if (overMinused.ok) {
      expect(overMinused.value.infinityClear).toBe(false);
      expect(overMinused.value.hasClearRealRange).toBe(false);
    }

    // Worked-step numbers: W_E_D - W_Q_D === A_lens_req_D and W_Q_D + L + A_ach === V_D.
    const stepCheck = evaluateCoupledEye({
      R_m: 0.25,
      P_D: 2.0,
      eye: EYE_PRESETS.nearPoint75cm,
      mode: 'auto',
    });
    expect(stepCheck.ok).toBe(true);
    if (stepCheck.ok) {
      const s = stepCheck.value;
      expect(s.W_E_D! - s.W_Q_D!).toBeCloseTo(s.A_lens_req_D!, 10);
      expect(s.W_Q_D! + DEFAULT_SCHEMATIC_EYE.L_D + s.A_lens_achieved_D!).toBeCloseTo(s.V_D!, 10);
    }
  });

  it('scales geometric blur linearly with pupil diameter while leaving axial focus unchanged (BM-16)', () => {
    const p4 = evaluateCoupledEye({
      R_m: 'infinity',
      P_D: 0,
      eye: EYE_PRESETS.myope2D,
      mode: 'manual',
      manualA_D: 0,
      pupil_m: 0.004,
    });
    const p2 = evaluateCoupledEye({
      R_m: 'infinity',
      P_D: 0,
      eye: EYE_PRESETS.myope2D,
      mode: 'manual',
      manualA_D: 0,
      pupil_m: 0.002,
    });
    expect(p4.ok && p2.ok).toBe(true);
    if (p4.ok && p2.ok) {
      expect(p2.value.focusOffset_m).toBeCloseTo(p4.value.focusOffset_m!, 12);
      expect(p2.value.blurDiameter_m!).toBeCloseTo(p4.value.blurDiameter_m! / 2, 12);
      expect(p2.value.apertureArea_m2).toBeCloseTo(p4.value.apertureArea_m2 / 4, 12);
    }
  });

  it('evaluates near crane and distant tower under one shared achieved eye state', () => {
    const onCrane = evaluateTwoLayerScene({
      primaryTarget: 'near',
      R_near_m: 0.25,
      R_far_m: 'infinity',
      eye: EYE_PRESETS.emmetrope,
      pupil_m: 0.004,
    });
    expect(onCrane.ok).toBe(true);
    if (onCrane.ok) {
      expect(onCrane.value.achievedA_D).toBeCloseTo(5.58189484, 6);
      expect(onCrane.value.nearLayer.A_lens_achieved_D).toBe(onCrane.value.achievedA_D);
      expect(onCrane.value.farLayer.A_lens_achieved_D).toBe(onCrane.value.achievedA_D);
      expect(onCrane.value.nearLayer.blurDiameter_m).toBe(0);
      expect(onCrane.value.farLayer.blurDiameter_m).toBeCloseTo(0.000317843, 7);
      expect(onCrane.value.farLayer.focusOffset_m!).toBeLessThan(0); // in front of retina
    }

    const onTower = evaluateTwoLayerScene({
      primaryTarget: 'far',
      R_near_m: 0.25,
      R_far_m: 'infinity',
      eye: EYE_PRESETS.emmetrope,
      pupil_m: 0.004,
    });
    expect(onTower.ok).toBe(true);
    if (onTower.ok) {
      expect(onTower.value.achievedA_D).toBe(0);
      expect(onTower.value.farLayer.blurDiameter_m).toBe(0);
      expect(onTower.value.nearLayer.blurDiameter_m).toBeCloseTo(0.000317843, 7);
      expect(onTower.value.nearLayer.focusOffset_m!).toBeGreaterThan(0); // behind retina
    }

    // Teacher manual freeze holds A fixed even when target selection toggles.
    const frozen = evaluateTwoLayerScene({
      primaryTarget: 'far',
      R_near_m: 0.25,
      R_far_m: 'infinity',
      eye: EYE_PRESETS.emmetrope,
      mode: 'manual',
      manualA_D: 2.5,
      pupil_m: 0.004,
    });
    expect(frozen.ok).toBe(true);
    if (frozen.ok) {
      expect(frozen.value.achievedA_D).toBe(2.5);
      expect(frozen.value.nearLayer.blurDiameter_m!).toBeGreaterThan(0);
      expect(frozen.value.farLayer.blurDiameter_m!).toBeGreaterThan(0);
    }
  });
});
