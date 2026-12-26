import { describe, expect, it } from 'vitest';
import spectralFixtures from '../../data/derived/spectral-fixtures.json' with { type: 'json' };
import cvdFixtures from '../../data/derived/cvd-machado-fixtures.json' with { type: 'json' };
import {
  computeTwilightRace,
  evaluateAdaptation,
  evaluateReceptorResponse,
  getMachadoMatrix,
  sampleSpectralSensitivity,
  simulateCvdSrgb,
} from '../../src/science/spectral.js';

describe('CIE spectral sensitivity, adaptation, and Machado 2009 CVD engine', () => {
  it('matches CIE check wavelengths, endpoints, interpolation, and strictly null S > 615 nm', () => {
    for (const cp of spectralFixtures.checkWavelengths) {
      const s = sampleSpectralSensitivity(cp.nm);
      expect(s.inRange).toBe(true);
      expect(s.L).toBeCloseTo(cp.L, 6);
      expect(s.M).toBeCloseTo(cp.M, 6);
      expect(s.V).toBeCloseTo(cp.V, 6);
      expect(s.Vprime).toBeCloseTo(cp.Vprime, 6);
      if (cp.S === null) {
        expect(s.S).toBeNull();
        expect(s.sAvailable).toBe(false);
      } else {
        expect(s.S).toBeCloseTo(cp.S, 6);
        expect(s.sAvailable).toBe(true);
      }
    }

    // Linear interpolation midpoint (447.5 nm between 445 and 450 nm)
    const mid = sampleSpectralSensitivity(447.5);
    const a = sampleSpectralSensitivity(445);
    const b = sampleSpectralSensitivity(450);
    expect(mid.L).toBeCloseTo((a.L + b.L) / 2, 10);
    expect(mid.S).toBeCloseTo((a.S! + b.S!) / 2, 10);

    // Above 615 nm S must never fabricate a tail (even at 616 nm!)
    expect(sampleSpectralSensitivity(616).S).toBeNull();
    expect(sampleSpectralSensitivity(630).S).toBeNull();
    expect(sampleSpectralSensitivity(390).inRange).toBe(false);
  });

  it('produces zero drive at zero input and monotonic saturating response with distinct contrast cue', () => {
    const dark = evaluateReceptorResponse({ wavelength_nm: 510, radiantEnergy: 0 });
    expect(dark.L.drive).toBe(0);
    expect(dark.L.response).toBe(0);
    expect(dark.rodProxy.drive).toBe(0);
    expect(dark.rodProxy.response).toBe(0);

    // Monotonicity at fixed adaptation
    const rLow = evaluateReceptorResponse({ wavelength_nm: 510, radiantEnergy: 0.1, adaptationTimeMin: 20 });
    const rMid = evaluateReceptorResponse({ wavelength_nm: 510, radiantEnergy: 1.0, adaptationTimeMin: 20 });
    const rHi = evaluateReceptorResponse({ wavelength_nm: 510, radiantEnergy: 100.0, adaptationTimeMin: 20 });
    expect(rMid.rodProxy.response!).toBeGreaterThan(rLow.rodProxy.response!);
    expect(rHi.rodProxy.response!).toBeGreaterThan(rMid.rodProxy.response!);
    expect(rHi.rodProxy.response!).toBeLessThan(1.0);
    // Saturated bright rod carries near-zero incremental contrast sensitivity
    expect(rHi.rodProxy.isSaturated).toBe(true);
    expect(rHi.rodProxy.contrastEfficiency!).toBeLessThan(0.05);

    // Aperture factor applies once: halving pupil 4 mm -> 2 mm quarters drive
    const p4 = evaluateReceptorResponse({ wavelength_nm: 555, radiantEnergy: 2.0, pupil_m: 0.004 });
    const p2 = evaluateReceptorResponse({ wavelength_nm: 555, radiantEnergy: 2.0, pupil_m: 0.002 });
    expect(p2.L.drive!).toBeCloseTo(p4.L.drive! / 4, 10);
  });

  it('models biphasic dark adaptation with rod-cone break (~9-10 min) and reverse light adaptation', () => {
    const t0 = evaluateAdaptation(0, 'bright_to_dark');
    const t5 = evaluateAdaptation(5, 'bright_to_dark');
    const t12 = evaluateAdaptation(12, 'bright_to_dark');
    const t35 = evaluateAdaptation(35, 'bright_to_dark');

    expect(t0.thresholdDominant).toBe('cones');
    expect(t5.coneLogSensitivity).toBeGreaterThan(1.5);
    expect(t12.thresholdDominant).toBe('rods');
    expect(t35.rodLogSensitivity).toBeGreaterThan(4.3);

    // Reverse light adaptation restores higher half-saturation constants cleanly
    const light0 = evaluateAdaptation(0, 'dark_to_bright');
    const light5 = evaluateAdaptation(5, 'dark_to_bright');
    expect(light5.H_cone).toBeGreaterThan(light0.H_cone);
    expect(light5.H_rod).toBeGreaterThan(light0.H_rod);
    expect(light5.thresholdDominant).toBe('cones');
  });

  it('reproduces exact Purkinje Twilight Race 510 nm vs 630 nm ratio (157.50x)', () => {
    const scot = computeTwilightRace(510, 630, 0.0);
    const phot = computeTwilightRace(510, 630, 1.0);
    const meso = computeTwilightRace(510, 630, 0.5);

    expect(scot.equalPhotopicEnergyRatio_B_over_A).toBeCloseTo(
      spectralFixtures.purkinjeTwilightRace510vs630.equalPhotopicEnergyRatio_630_over_510,
      6,
    );
    expect(scot.scotopicRatio_A_over_B).toBeCloseTo(
      spectralFixtures.purkinjeTwilightRace510vs630.scotopicBrightnessRatio_510_over_630,
      4,
    );
    expect(phot.effectiveRatio_A_over_B).toBeCloseTo(1.0, 10);
    expect(meso.isMesopicQualitativeBlend).toBe(true);
    expect(meso.effectiveRatio_A_over_B).toBeGreaterThan(1.0);
    expect(meso.effectiveRatio_A_over_B).toBeLessThan(scot.scotopicRatio_A_over_B);
  });

  it('matches Machado 2009 reference linear-sRGB outputs and preserves achromatic grays', () => {
    for (const ref of cvdFixtures.referenceChecks) {
      const srgb = ref.srgb as [number, number, number];
      const pOut = simulateCvdSrgb(srgb, 'protanopia', 1.0);
      const dOut = simulateCvdSrgb(srgb, 'deuteranopia', 1.0);
      const tOut = simulateCvdSrgb(srgb, 'tritanopia', 1.0);

      for (let i = 0; i < 3; i++) {
        expect(pOut[i]).toBeCloseTo(ref.protanopia_1_0.srgbOut[i], 5);
        expect(dOut[i]).toBeCloseTo(ref.deuteranopia_1_0.srgbOut[i], 5);
        expect(tOut[i]).toBeCloseTo(ref.tritanopia_1_0.srgbOut[i], 5);
      }
    }

    // Achromatic white, gray, and black invariant across all severities
    for (const type of ['protanopia', 'deuteranopia', 'tritanopia'] as const) {
      const mHalf = getMachadoMatrix(type, 0.55);
      for (const row of mHalf) {
        expect(row[0] + row[1] + row[2]).toBeCloseTo(1.0, 5);
      }
      const gray = simulateCvdSrgb([0.5, 0.5, 0.5], type, 0.75);
      expect(gray[0]).toBeCloseTo(0.5, 4);
      expect(gray[1]).toBeCloseTo(0.5, 4);
      expect(gray[2]).toBeCloseTo(0.5, 4);
    }
  });
});
