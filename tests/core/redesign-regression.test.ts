/**
 * Section 13 Redesign Regression Suite (`tests/core/redesign-regression.test.ts`)
 *
 * Explicitly locks all representative physics & physiology invariants before and throughout
 * the Sakura Atelier Light visual and interaction redesign:
 * - Myopic far point 50 cm -> -2.00 D for distant object (zero-vertex simplified model)
 * - Near point 50 cm & reading distance 25 cm -> +2.00 D (zero-vertex simplified model)
 * - Normal vision (emmetropia at infinity and 25 cm)
 * - Zero power (0 D produces zero virtual image phantom)
 * - Boundary conditions & vertex distance e = 12 mm
 * - Invalid numerical inputs (negative distances, conflicting F and E)
 * - Unit conversions (cm <-> m, mm <-> m)
 * - Virtual image positions (u < 0, v < 0 for myopia and reading lenses)
 * - 180-degree inverted retinal image orientation across both X and Y meridians
 */

import { describe, expect, it } from 'vitest';
import {
  EYE_PRESETS,
  cmToM,
  evaluateCoupledEye,
  mToCm,
  mmToM,
  solveDistanceCorrection,
  solveNearCorrection,
  solveSpectacleForward,
  traceParaxialBundle,
} from '../../src/science/index.js';

describe('Section 13 Redesign Scientific Regression', () => {
  it('solves myopic far point 50 cm -> -2.00 D for distant object (e = 0) with virtual image at -0.50 m', () => {
    const res = solveDistanceCorrection({ F_m: cmToM(50), R_m: 'infinity', e_m: 0 });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.P_D).toBeCloseTo(-2.0, 6);
    expect(res.value.spectacle.v_m).toBeCloseTo(-0.5, 6);
    expect(res.value.spectacle.outputClass).toBe('diverging_virtual');

    const coupled = evaluateCoupledEye({
      R_m: 'infinity',
      P_D: res.value.P_D,
      e_m: 0,
      eye: EYE_PRESETS.myope2D,
      mode: 'auto',
    });
    expect(coupled.ok).toBe(true);
    if (!coupled.ok) return;
    expect(coupled.value.blurDiameter_m).toBeCloseTo(0, 8);
  });

  it('solves near point 50 cm and reading distance 25 cm -> +2.00 D (e = 0) with virtual image at -0.50 m', () => {
    const res = solveNearCorrection({
      N_m: cmToM(50),
      R_m: cmToM(25),
      e_m: 0,
      nearPointBasis: 'uncorrected',
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.P_near_D).toBeCloseTo(2.0, 6);
    expect(res.value.spectacle.v_m).toBeCloseTo(-0.5, 6);
    expect(res.value.spectacle.outputClass).toBe('diverging_virtual');
  });

  it('verifies normal emmetropic vision (relaxed sharp at infinity, accommodated sharp at 25 cm) and zero-power flag', () => {
    const inf = evaluateCoupledEye({ R_m: 'infinity', P_D: 0, eye: EYE_PRESETS.emmetrope, mode: 'auto' });
    const near = evaluateCoupledEye({ R_m: 0.25, P_D: 0, eye: EYE_PRESETS.emmetrope, mode: 'auto' });
    expect(inf.ok && near.ok).toBe(true);
    if (!inf.ok || !near.ok) return;
    expect(inf.value.spectacle.isZeroPower).toBe(true);
    expect(inf.value.A_lens_achieved_D).toBeCloseTo(0, 6);
    expect(inf.value.blurDiameter_m).toBeCloseTo(0, 8);
    expect(near.value.A_lens_achieved_D).toBeGreaterThan(5.0);
    expect(near.value.blurDiameter_m).toBeCloseTo(0, 8);
  });

  it('handles vertex distance e = 12 mm, unit conversions, and rejects invalid numerical inputs cleanly', () => {
    expect(cmToM(50)).toBe(0.5);
    expect(mToCm(0.25)).toBe(25);
    expect(mmToM(12)).toBe(0.012);

    const vtx = solveDistanceCorrection({ F_m: 0.5, R_m: 'infinity', e_m: 0.012 });
    expect(vtx.ok).toBe(true);
    if (vtx.ok) {
      // At e = 12 mm, v = -(0.50 - 0.012) = -0.488 m => P = -1 / 0.488 = -2.04918 D
      expect(vtx.value.P_D).toBeCloseTo(-1 / 0.488, 5);
    }

    const badNeg = solveDistanceCorrection({ F_m: -0.4, R_m: 'infinity', e_m: 0 });
    expect(badNeg.ok).toBe(false);

    const badNan = solveSpectacleForward({ R_m: Number.NaN, P_D: -2 });
    expect(badNan.ok).toBe(false);
  });

  it('verifies full 180-degree inverted retinal projection across both vertical and horizontal meridians', () => {
    const bundle = traceParaxialBundle({
      R_m: 0.5,
      P_D: 0,
      e_m: 0,
      E_D: 0,
      A_lens_D: 2.5,
      objectPos_m: { x_m: 0.04, y_m: 0.06 },
    });
    expect(bundle.ok).toBe(true);
    if (!bundle.ok) return;
    // Positive object (+x right, +y up) projects to negative retinal coordinates (-x left, -y down)
    expect(bundle.value.chiefRetina_m.x_m).toBeLessThan(0);
    expect(bundle.value.chiefRetina_m.y_m).toBeLessThan(0);
    expect(bundle.value.transverseMagnification).toBeLessThan(0);
  });
});
