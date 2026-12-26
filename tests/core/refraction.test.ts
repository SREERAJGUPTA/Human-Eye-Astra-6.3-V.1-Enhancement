import { describe, expect, it } from 'vitest';
import {
  CORNEA_MEDIUM_PRESETS,
  computeCircularDiffraction,
  computeSimpleMagnifier,
  solveLensmaker,
  solveSingleSphericalSurface,
  solveSnellRefraction,
  solveTwoLensCombination,
} from '../../src/science/refraction.js';

describe('Class XII refraction bench and optional wave-optics extensions', () => {
  it('computes Snell refraction and total internal reflection guard accurately', () => {
    const airToGlass = solveSnellRefraction({ n1: 1.0, n2: 1.5, incidence_deg: 30 });
    expect(airToGlass.isTotalInternalReflection).toBe(false);
    expect(airToGlass.refracted_deg).toBeCloseTo(19.47122, 4);

    const glassToAirTir = solveSnellRefraction({ n1: 1.5, n2: 1.0, incidence_deg: 50 });
    expect(glassToAirTir.isTotalInternalReflection).toBe(true);
    expect(glassToAirTir.refracted_deg).toBeNull();
    expect(glassToAirTir.criticalAngle_deg).toBeCloseTo(41.81031, 4);
  });

  it('quantifies underwater corneal power loss and flat air-mask restoration', () => {
    const air = solveSingleSphericalSurface(
      CORNEA_MEDIUM_PRESETS.air.n1,
      CORNEA_MEDIUM_PRESETS.air.n2,
      CORNEA_MEDIUM_PRESETS.air.radius_m,
    );
    const water = solveSingleSphericalSurface(
      CORNEA_MEDIUM_PRESETS.water.n1,
      CORNEA_MEDIUM_PRESETS.water.n2,
      CORNEA_MEDIUM_PRESETS.water.radius_m,
    );
    expect(air.power_D).toBeCloseTo(48.20513, 4);
    expect(water.power_D).toBeCloseTo(5.51282, 4);
    expect(air.power_D - water.power_D).toBeGreaterThan(42);
  });

  it('computes lensmaker power and contact vs separated two-lens equivalence', () => {
    const equiconvex = solveLensmaker({ nLens: 1.5, R1_m: 0.2, R2_m: -0.2 });
    expect(equiconvex.power_D).toBeCloseTo(5.0, 10);
    expect(equiconvex.focalLength_m).toBeCloseTo(0.2, 10);

    const contact = solveTwoLensCombination(4.0, 2.0, 0);
    expect(contact.equivalentPower_D).toBeCloseTo(6.0, 10);
    expect(contact.isInContact).toBe(true);

    const separated = solveTwoLensCombination(4.0, 2.0, 0.1);
    expect(separated.equivalentPower_D).toBeCloseTo(4 + 2 - 0.1 * 8, 10);
    expect(separated.isInContact).toBe(false);
  });

  it('computes separate circular diffraction scale 1.22*lambda/D and simple magnifier gain', () => {
    const d2 = computeCircularDiffraction(555, 0.002);
    const d4 = computeCircularDiffraction(555, 0.004);
    expect(d2.angularRadius_rad).toBeCloseTo((1.22 * 555e-9) / 0.002, 12);
    expect(d2.angularRadius_rad).toBeCloseTo(2 * d4.angularRadius_rad, 12);

    const mag = computeSimpleMagnifier(8.0, 0.25);
    expect(mag.angularMagnificationRelaxed).toBeCloseTo(2.0, 10);
    expect(mag.angularMagnificationNear).toBeCloseTo(3.0, 10);
  });
});
