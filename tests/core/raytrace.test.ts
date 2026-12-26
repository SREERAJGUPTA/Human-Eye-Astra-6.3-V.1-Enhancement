import { describe, expect, it } from 'vitest';
import fixtures from '../../data/derived/optics-fixtures.json' with { type: 'json' };
import {
  DEFAULT_SCHEMATIC_EYE,
  evaluateCoupledEye,
  traceIsolatedSpectacleBundle,
  traceParaxialBundle,
} from '../../src/science/index.js';
import type { AccommodationMode, DistanceInput } from '../../src/science/index.js';

const { rayVsVergenceAbs_m, metreAbs } = fixtures.tolerances;

function toDistanceInput(v: number | null): DistanceInput {
  return v === null ? 'infinity' : v;
}

describe('Independent paraxial ray tracer and invariants (Checkpoint 3)', () => {
  it('agrees with vergence blur to < 1e-9 m across all 28 coupled benchmarks including singularity ED-01', () => {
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

      const eyeRes = evaluateCoupledEye({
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
      });
      expect(eyeRes.ok, bm.id).toBe(true);
      if (!eyeRes.ok) continue;

      const A_used = eyeRes.value.A_lens_achieved_D ?? (inp.manualA_D ?? 0);
      const rayRes = traceParaxialBundle({
        R_m: toDistanceInput(inp.R_m),
        P_D: inp.P_D,
        e_m: inp.e_m,
        E_D: inp.E_D,
        A_lens_D: A_used,
        pupil_m: inp.pupil_m,
      });
      expect(rayRes.ok, `${bm.id} raytrace`).toBe(true);
      if (!rayRes.ok) continue;

      const got = rayRes.value;
      // Independent marginal ray height spread matches coupled blur diameter AND fixture ray check.
      expect(
        Math.abs(got.retinalFootprint_m - eyeRes.value.blurDiameter_m!),
        `${bm.id} ray vs vergence`,
      ).toBeLessThan(rayVsVergenceAbs_m);
      expect(
        Math.abs(got.retinalFootprint_m - bm.expected.blurRayCheck_m),
        `${bm.id} ray vs fixture`,
      ).toBeLessThan(metreAbs);

      // Physical rays MUST travel monotonically left to right and stop strictly at the retina.
      for (const poly of got.physicalRays) {
        expect(poly.length).toBeGreaterThanOrEqual(4);
        for (let i = 1; i < poly.length; i++) {
          expect(poly[i].z_m, `${bm.id} monotonic z`).toBeGreaterThanOrEqual(poly[i - 1].z_m - 1e-12);
          expect(Number.isFinite(poly[i].y_m), `${bm.id} finite y`).toBe(true);
        }
        expect(poly[poly.length - 1].z_m, `${bm.id} stops at retina`).toBeCloseTo(
          got.retinaZ_m,
          12,
        );
      }
    }
  });

  it('separates physical rays, virtual back-projections, behind-retina extrapolations, and isolated real focus', () => {
    // 1. Virtual image (BM-04, P = +8/3 D at 25 cm): dashed back-projections meet at v = -0.75 m.
    const virt = traceParaxialBundle({
      R_m: 0.25,
      P_D: 8 / 3,
      e_m: 0,
      E_D: 0,
      A_lens_D: 1.882631397001795,
      pupil_m: 0.004,
    });
    expect(virt.ok).toBe(true);
    if (virt.ok) {
      expect(virt.value.virtualBackProjections.length).toBe(3);
      expect(virt.value.virtualImage_m?.z_m).toBeCloseTo(-0.75, 10);
      expect(virt.value.behindRetinaExtrapolations.length).toBe(0);
      expect(virt.value.isolatedSpectacleFocus_m).toBeNull();
    }

    // 2. Zero power (BM-11, P = 0 at 25 cm): NO phantom virtual back-projections.
    const zero = traceParaxialBundle({
      R_m: 0.25,
      P_D: 0,
      e_m: 0,
      E_D: 0,
      A_lens_D: 5.5818948431701045,
      pupil_m: 0.004,
    });
    expect(zero.ok).toBe(true);
    if (zero.ok) {
      expect(zero.value.virtualBackProjections.length).toBe(0);
      expect(zero.value.virtualImage_m).toBeNull();
    }

    // 3. Behind-retina focus (BM-13b, Hyperope E = +2 D relaxed at infinity):
    //    Physical rays stop at retina; dotted extrapolations converge at focus behind retina!
    const behind = traceParaxialBundle({
      R_m: 'infinity',
      P_D: 0,
      e_m: 0,
      E_D: +2.0,
      A_lens_D: 0,
      pupil_m: 0.004,
    });
    expect(behind.ok).toBe(true);
    if (behind.ok) {
      expect(behind.value.internalFocus_m).toBeNull();
      expect(behind.value.behindRetinaExtrapolations.length).toBe(3);
      for (const seg of behind.value.behindRetinaExtrapolations) {
        expect(seg.from.z_m).toBeCloseTo(behind.value.retinaZ_m, 12);
        expect(seg.to.z_m).toBeGreaterThan(behind.value.retinaZ_m);
        expect(seg.to.z_m - behind.value.retinaZ_m).toBeCloseTo(0.000745597, 7);
        expect(seg.to.y_m).toBeCloseTo(0, 12);
      }
    }

    // 4. Over-plus (BM-10, +5 D at 25 cm): isolated real focus at +1.00 m, internal crossing before retina.
    const overPlus = traceParaxialBundle({
      R_m: 0.25,
      P_D: 5.0,
      e_m: 0,
      E_D: 0,
      A_lens_D: 0,
      pupil_m: 0.004,
    });
    expect(overPlus.ok).toBe(true);
    if (overPlus.ok) {
      expect(overPlus.value.isolatedSpectacleFocus_m?.z_m).toBeCloseTo(1.0, 10);
      expect(overPlus.value.virtualBackProjections.length).toBe(0);
      expect(overPlus.value.behindRetinaExtrapolations.length).toBe(0);
      expect(overPlus.value.internalFocus_m).not.toBeNull();
      expect(overPlus.value.internalFocus_m!.z_m).toBeLessThan(overPlus.value.retinaZ_m);
      expect(overPlus.value.internalFocus_m!.z_m - overPlus.value.retinaZ_m).toBeCloseTo(
        -0.000378582,
        7,
      );
    }

    // 5. Crossing before cornea (ED-02, v = 8 mm < e = 12 mm): pre-corneal crossing at z = -4 mm, diverging in vitreous.
    const preCross = traceParaxialBundle({
      R_m: 0.25,
      P_D: 1 / 0.008 + 1 / 0.238,
      e_m: 0.012,
      E_D: 0,
      A_lens_D: 0,
      pupil_m: 0.004,
    });
    expect(preCross.ok).toBe(true);
    if (preCross.ok) {
      expect(preCross.value.preCornealCrossing_m?.z_m).toBeCloseTo(-0.004, 10);
      expect(preCross.value.internalFocus_m).toBeNull();
      expect(preCross.value.behindRetinaExtrapolations.length).toBe(0);
    }
  });

  it('inverts off-axis crane markers in BOTH transverse axes (INV-2AXIS-01) and at optical infinity', () => {
    const inv = fixtures.offAxisInversionFixture;
    for (const pt of inv.points) {
      const res = traceParaxialBundle({
        R_m: inv.eyeState.R_m,
        P_D: inv.eyeState.P_D,
        e_m: inv.eyeState.e_m,
        E_D: inv.eyeState.E_D,
        A_lens_D: inv.eyeState.A_lens_D,
        pupil_m: 0.004,
        objectPos_m: { x_m: pt.object_m.x, y_m: pt.object_m.y },
      });
      expect(res.ok, pt.name).toBe(true);
      if (!res.ok) continue;

      expect(res.value.chiefRetina_m.x_m).toBeCloseTo(pt.retina_m.x, 9);
      expect(res.value.chiefRetina_m.y_m).toBeCloseTo(pt.retina_m.y, 9);
      expect(res.value.retinalFootprint_m).toBeLessThan(1e-12);
      expect(res.value.retinalFootprintX_m).toBeLessThan(1e-12);
      expect(res.value.transverseMagnification).toBeCloseTo(inv.transverseMagnification, 9);
      // Confirm opposite signs in both X and Y meridians.
      expect(Math.sign(res.value.chiefRetina_m.x_m)).toBe(-Math.sign(pt.object_m.x));
      expect(Math.sign(res.value.chiefRetina_m.y_m)).toBe(-Math.sign(pt.object_m.y));
    }

    // Off-axis object at optical infinity (upper-right incoming direction => lower-left retina).
    // Note: an object in the upper-right visual field (+x_obj, +y_obj) sends rays travelling
    // DOWN-LEFT into the eye (alphaX < 0, alphaY < 0), which focus onto lower-left retina (x < 0, y < 0)!
    const infOff = traceParaxialBundle({
      R_m: 'infinity',
      P_D: 0,
      e_m: 0,
      E_D: 0,
      A_lens_D: 0,
      pupil_m: 0.004,
      fieldAngle_rad: { alphaX_rad: -0.05, alphaY_rad: -0.08 },
    });
    expect(infOff.ok).toBe(true);
    if (infOff.ok) {
      expect(infOff.value.chiefRetina_m.x_m).toBeLessThan(0);
      expect(infOff.value.chiefRetina_m.y_m).toBeLessThan(0);
      expect(infOff.value.retinalFootprint_m).toBeLessThan(1e-12);
      expect(infOff.value.retinalFootprintX_m).toBeLessThan(1e-12);
    }
  });

  it('maintains smooth continuity across parallel output (P = 3.99, 4.00, 4.01 D) and pupil scale invariance', () => {
    const powers = [3.99, 4.0, 4.01];
    const footprints: number[] = [];
    for (const P of powers) {
      const r = traceParaxialBundle({
        R_m: 0.25,
        P_D: P,
        e_m: 0,
        E_D: 0,
        A_lens_D: 0,
        pupil_m: 0.004,
      });
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(Number.isFinite(r.value.retinalFootprint_m)).toBe(true);
        footprints.push(r.value.retinalFootprint_m);
      }
    }
    expect(footprints[1]).toBe(0);
    expect(footprints[0]).toBeLessThan(2e-6);
    expect(footprints[2]).toBeLessThan(2e-6);

    // Exact linear pupil scaling invariant (3 mm -> 6 mm doubles footprint).
    const r3 = traceParaxialBundle({
      R_m: 0.25,
      P_D: 0,
      e_m: 0,
      E_D: 0,
      A_lens_D: 0,
      pupil_m: 0.003,
      params: DEFAULT_SCHEMATIC_EYE,
    });
    const r6 = traceParaxialBundle({
      R_m: 0.25,
      P_D: 0,
      e_m: 0,
      E_D: 0,
      A_lens_D: 0,
      pupil_m: 0.006,
      params: DEFAULT_SCHEMATIC_EYE,
    });
    expect(r3.ok && r6.ok).toBe(true);
    if (r3.ok && r6.ok) {
      expect(r6.value.retinalFootprint_m).toBeCloseTo(2 * r3.value.retinalFootprint_m, 12);
    }
  });

  it('supports isolated spectacle screen test separating uncatchable virtual images from real foci', () => {
    // Near reading lens (+8/3 D at 25 cm): virtual image at -0.75 m cannot focus on any real screen.
    const virtScreen = traceIsolatedSpectacleBundle({
      R_m: 0.25,
      P_D: 8 / 3,
      e_m: 0,
      lensAperture_m: 0.02,
      screenZ_m: 1.0,
    });
    expect(virtScreen.ok).toBe(true);
    if (virtScreen.ok) {
      expect(virtScreen.value.canCatchSharpImageOnScreen).toBe(false);
      expect(virtScreen.value.sharpScreenZ_m).toBeNull();
      expect(virtScreen.value.screenSpotDiameter_m).toBeGreaterThan(0.02);
      expect(virtScreen.value.virtualBackProjections.length).toBe(3);
    }

    // Over-plus lens (+5 D at 25 cm, BM-10): isolated real focus forms sharply on screen at z = +1.00 m.
    const realScreen = traceIsolatedSpectacleBundle({
      R_m: 0.25,
      P_D: 5.0,
      e_m: 0,
      lensAperture_m: 0.02,
      screenZ_m: 1.0,
    });
    expect(realScreen.ok).toBe(true);
    if (realScreen.ok) {
      expect(realScreen.value.canCatchSharpImageOnScreen).toBe(true);
      expect(realScreen.value.sharpScreenZ_m).toBeCloseTo(1.0, 10);
      expect(realScreen.value.screenSpotDiameter_m).toBe(0);
      expect(realScreen.value.virtualBackProjections.length).toBe(0);
    }
  });
});
