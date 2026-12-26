import { describe, expect, it } from 'vitest';
import fixtures from '../../data/derived/optics-fixtures.json' with { type: 'json' };
import {
  CLINICAL_VERTEX_M,
  cmToM,
  cornealErrorToSpectaclePower_D,
  mToCm,
} from '../../src/science/constants.js';
import {
  solveDistanceCorrection,
  solveInverseObjectDistance,
  solveNearCorrection,
  solveSpectacleForward,
} from '../../src/science/spectacle.js';

describe('Spectacle thin-lens engine (Checkpoint 1)', () => {
  it('converts cm and m accurately at UI boundaries', () => {
    expect(cmToM(25)).toBeCloseTo(0.25, 12);
    expect(mToCm(0.75)).toBeCloseTo(75, 12);
    expect(cornealErrorToSpectaclePower_D(-2.0, CLINICAL_VERTEX_M)).toBeCloseTo(
      -1 / 0.488,
      10,
    );
    expect(cornealErrorToSpectaclePower_D(+2.0, CLINICAL_VERTEX_M)).toBeCloseTo(
      1.953125,
      10,
    );
  });

  it('solves canonical myopic distance corrections at e = 0 and e = 12 mm (BM-01, BM-02, BM-03)', () => {
    const bm01 = solveDistanceCorrection({ F_m: 0.8 });
    expect(bm01.ok).toBe(true);
    if (!bm01.ok) return;
    expect(bm01.value.P_D).toBeCloseTo(-1.25, 10);
    expect(bm01.value.spectacle.v_m).toBeCloseTo(-0.8, 10);
    expect(bm01.value.spectacle.lensType).toBe('diverging');
    expect(bm01.value.spectacle.outputClass).toBe('diverging_virtual');

    const bm02 = solveDistanceCorrection({ F_m: 0.5 });
    expect(bm02.ok).toBe(true);
    if (!bm02.ok) return;
    expect(bm02.value.P_D).toBeCloseTo(-2.0, 10);
    expect(bm02.value.spectacle.v_m).toBeCloseTo(-0.5, 10);

    const bm03 = solveDistanceCorrection({ F_m: 0.5, e_m: CLINICAL_VERTEX_M });
    expect(bm03.ok).toBe(true);
    if (!bm03.ok) return;
    expect(bm03.value.P_D).toBeCloseTo(-2.0491803279, 8);
    expect(bm03.value.spectacle.v_m).toBeCloseTo(-0.488, 10);
    expect(bm03.value.spectacle.apparentDistanceFromEye_m).toBeCloseTo(0.5, 10);
  });

  it('returns zero power when finite distance target is already within far point', () => {
    const res = solveDistanceCorrection({ F_m: 0.5, R_m: 0.4 });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.P_D).toBe(0);
    expect(res.value.isCorrectionNeeded).toBe(false);
    expect(res.value.spectacle.isZeroPower).toBe(true);
  });

  it('solves canonical near reading corrections at e = 0 and e = 12 mm (BM-04, BM-05, BM-06)', () => {
    const bm04 = solveNearCorrection({ N_m: 0.75, R_m: 0.25 });
    expect(bm04.ok).toBe(true);
    if (!bm04.ok) return;
    expect(bm04.value.P_near_D).toBeCloseTo(8 / 3, 10);
    expect(bm04.value.spectacle.v_m).toBeCloseTo(-0.75, 10);
    expect(bm04.value.spectacle.magnification).toBeCloseTo(3.0, 10);
    expect(bm04.value.isBoundaryLimit).toBe(true);

    const bm05 = solveNearCorrection({ N_m: 0.75, R_m: 0.25, e_m: CLINICAL_VERTEX_M });
    expect(bm05.ok).toBe(true);
    if (!bm05.ok) return;
    expect(bm05.value.P_near_D).toBeCloseTo(2.846667122, 7);
    expect(bm05.value.spectacle.v_m).toBeCloseTo(-0.738, 10);
    expect(bm05.value.spectacle.apparentDistanceFromEye_m).toBeCloseTo(0.75, 10);
    expect(bm05.value.spectacle.magnification).toBeCloseTo(0.738 / 0.238, 8);

    const bm06 = solveNearCorrection({ N_m: 0.5, R_m: 0.25 });
    expect(bm06.ok).toBe(true);
    if (!bm06.ok) return;
    expect(bm06.value.P_near_D).toBeCloseTo(2.0, 10);
    expect(bm06.value.spectacle.v_m).toBeCloseTo(-0.5, 10);
    expect(bm06.value.spectacle.magnification).toBeCloseTo(2.0, 10);
  });

  it('distinguishes uncorrected vs distance-corrected near points without double-subtracting P_dist (BM-15)', () => {
    // Eye with E = -2 D (P_dist = -2 D), uncorrected N = 25 cm -> P_near = 0 D, ADD = +2 D.
    const uncorr = solveNearCorrection({
      N_m: 0.25,
      R_m: 0.25,
      nearPointBasis: 'uncorrected',
      P_dist_D: -2.0,
    });
    expect(uncorr.ok).toBe(true);
    if (!uncorr.ok) return;
    expect(uncorr.value.P_near_D).toBeCloseTo(0, 10);
    expect(uncorr.value.add_D).toBeCloseTo(+2.0, 10);

    // Same eye measured THROUGH its -2 D distance correction has N_corr = 50 cm:
    // Incremental ADD = 1/0.25 - 1/0.50 = +2 D -> P_near = -2 + 2 = 0 D (never -4 D!).
    const corr = solveNearCorrection({
      N_m: 0.5,
      R_m: 0.25,
      nearPointBasis: 'distance_corrected',
      P_dist_D: -2.0,
    });
    expect(corr.ok).toBe(true);
    if (!corr.ok) return;
    expect(corr.value.add_D).toBeCloseTo(+2.0, 10);
    expect(corr.value.P_near_D).toBeCloseTo(0, 10);

    // Missing P_dist_D in distance_corrected mode is rejected.
    const missing = solveNearCorrection({
      N_m: 0.5,
      R_m: 0.25,
      nearPointBasis: 'distance_corrected',
    });
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.code).toBe('MISSING_DISTANCE_POWER_FOR_CORRECTED_NEAR_POINT');
    }
  });

  it('classifies trial powers through parallel output and over-plus real focus cleanly (BM-07..BM-11)', () => {
    const p2 = solveSpectacleForward({ R_m: 0.25, P_D: 2.0 });
    expect(p2.ok && p2.value.v_m).toBeCloseTo(-0.5, 10);
    expect(p2.ok && p2.value.outputClass).toBe('diverging_virtual');

    const p3 = solveSpectacleForward({ R_m: 0.25, P_D: 3.0 });
    expect(p3.ok && p3.value.v_m).toBeCloseTo(-1.0, 10);
    expect(p3.ok && p3.value.magnification).toBeCloseTo(4.0, 10);

    const p4 = solveSpectacleForward({ R_m: 0.25, P_D: 4.0 });
    expect(p4.ok).toBe(true);
    if (p4.ok) {
      expect(p4.value.outputClass).toBe('parallel');
      expect(p4.value.v_m).toBeNull();
      expect(p4.value.magnification).toBeNull();
    }

    const p5 = solveSpectacleForward({ R_m: 0.25, P_D: 5.0 });
    expect(p5.ok).toBe(true);
    if (p5.ok) {
      expect(p5.value.outputClass).toBe('converging_real_prospective');
      expect(p5.value.crossingRelation).toBe('intercepted_by_eye');
      expect(p5.value.v_m).toBeCloseTo(+1.0, 10);
      expect(p5.value.magnification).toBeCloseTo(-4.0, 10);
    }

    const p0 = solveSpectacleForward({ R_m: 0.25, P_D: 0 });
    expect(p0.ok).toBe(true);
    if (p0.ok) {
      expect(p0.value.isZeroPower).toBe(true);
      expect(p0.value.lensType).toBe('plano');
      expect(p0.value.v_m).toBeCloseTo(-0.25, 10);
      expect(p0.value.magnification).toBe(1);
      expect(p0.value.apparentDistanceFromEye_m).toBeCloseTo(0.25, 10);
    }
  });

  it('classifies pre-corneal crossing and corneal singularity when e > 0 (ED-01, ED-02)', () => {
    const pSing = 1 / 0.012 + 1 / (0.25 - 0.012);
    const sing = solveSpectacleForward({ R_m: 0.25, P_D: pSing, e_m: 0.012 });
    expect(sing.ok).toBe(true);
    if (sing.ok) {
      expect(sing.value.crossingRelation).toBe('at_cornea_singularity');
      expect(sing.value.v_m).toBeCloseTo(0.012, 10);
      expect(sing.value.isPowerOutsideExploreRange).toBe(true);
    }

    const pCross = 1 / 0.008 + 1 / (0.25 - 0.012);
    const cross = solveSpectacleForward({ R_m: 0.25, P_D: pCross, e_m: 0.012 });
    expect(cross.ok).toBe(true);
    if (cross.ok) {
      expect(cross.value.crossingRelation).toBe('crosses_before_cornea');
      expect(cross.value.v_m).toBeCloseTo(0.008, 10);
    }
  });

  it('verifies inverse object distance and independently audited INV-06 sign behavior', () => {
    // Valid real-object inverse: P = +5 D, virtual image at T = 0.50 m (v = -0.50 m)
    // => 1/u = -2 - 5 = -7 D => u = -1/7 m (real object at 14.286 cm!).
    const validReal = solveInverseObjectDistance({ P_D: 5.0, T_virtual_m: 0.5, e_m: 0 });
    expect(validReal.ok).toBe(true);
    if (validReal.ok) {
      expect(validReal.value.R_m).toBeCloseTo(1 / 7, 10);
      expect(validReal.value.u_m).toBeCloseTo(-1 / 7, 10);
    }

    // Infinity inverse: P = -2 D, virtual image at T = 0.50 m => 1/u = -2 - (-2) = 0 => R = infinity.
    const infInv = solveInverseObjectDistance({ P_D: -2.0, T_virtual_m: 0.5, e_m: 0 });
    expect(infInv.ok).toBe(true);
    if (infInv.ok) {
      expect(infInv.value.R_m).toBe('infinity');
    }

    // Corrected INV-06 fixture: diverging lens P = -5 D cannot form a virtual image at 0.50 m
    // (beyond |f| = 0.20 m) from any real object: 1/u = -2 - (-5) = +3 D > 0 (virtual object).
    const inv06 = fixtures.invalidInputCases.find((c) => c.id === 'INV-06');
    expect(inv06).toBeDefined();
    const inv06Res = solveInverseObjectDistance({
      P_D: inv06!.input.P_D as number,
      T_virtual_m: -(inv06!.input.v_m as number) + (inv06!.input.e_m as number),
      e_m: inv06!.input.e_m as number,
    });
    expect(inv06Res.ok).toBe(false);
    if (!inv06Res.ok) {
      expect(inv06Res.code).toBe(inv06!.expectedError);
    }
  });

  it('rejects non-positive distances and R <= e cleanly (INV-02, INV-03)', () => {
    const rZero = solveSpectacleForward({ R_m: 0, P_D: 2 });
    expect(rZero.ok).toBe(false);
    if (!rZero.ok) expect(rZero.code).toBe('NON_POSITIVE_DISTANCE');

    const rNeg = solveSpectacleForward({ R_m: -0.25, P_D: 2 });
    expect(rNeg.ok).toBe(false);
    if (!rNeg.ok) expect(rNeg.code).toBe('NON_POSITIVE_DISTANCE');

    const rInsideE = solveSpectacleForward({ R_m: 0.01, P_D: 2, e_m: 0.012 });
    expect(rInsideE.ok).toBe(false);
    if (!rInsideE.ok) expect(rInsideE.code).toBe('DISTANCE_NOT_GREATER_THAN_VERTEX');

    const rEqualE = solveSpectacleForward({ R_m: 0.012, P_D: 2, e_m: 0.012 });
    expect(rEqualE.ok).toBe(false);
    if (!rEqualE.ok) expect(rEqualE.code).toBe('DISTANCE_NOT_GREATER_THAN_VERTEX');

    const badE = solveSpectacleForward({ R_m: 0.25, P_D: 2, e_m: -0.005 });
    expect(badE.ok).toBe(false);
    if (!badE.ok) expect(badE.code).toBe('INVALID_VERTEX_DISTANCE');
  });

  it('maintains smooth continuity of B and v through the B = 0 parallel transition', () => {
    const below = solveSpectacleForward({ R_m: 0.25, P_D: 3.999 });
    const at = solveSpectacleForward({ R_m: 0.25, P_D: 4.0 });
    const above = solveSpectacleForward({ R_m: 0.25, P_D: 4.001 });
    expect(below.ok && at.ok && above.ok).toBe(true);
    if (below.ok && at.ok && above.ok) {
      expect(below.value.B_D).toBeCloseTo(-0.001, 10);
      expect(below.value.v_m).toBeCloseTo(-1000, 5);
      expect(at.value.B_D).toBe(0);
      expect(at.value.v_m).toBeNull();
      expect(above.value.B_D).toBeCloseTo(+0.001, 10);
      expect(above.value.v_m).toBeCloseTo(+1000, 5);
    }
  });
});
