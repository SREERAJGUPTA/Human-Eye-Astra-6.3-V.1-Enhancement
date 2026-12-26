# Phase 2 Engineering Handoff — Pure Optical Science Kernel

**Date:** 2026-12-25 · **Status:** Phase 2 complete and verified; stopped before Phase 3 UI/asset/Three.js work.
**Continuity Note:** Claude Opus initialized `package.json` and `tsconfig.json` and flagged a potential inconsistency in fixture `INV-06` before exhausting its usage quota. Gemini Neon resumed from the exact interruption point, installed dev dependencies, independently audited `INV-06`, implemented the full pure strict TypeScript kernel under `src/science/`, wrote and passed all deterministic tests under `tests/core/`, and produced this handoff.

---

## 1. Independent Audit of `INV-06` and Fixture Corrections

- **Fixture `INV-06` (`data/derived/optics-fixtures.json`):**
  - *Original Phase 1 entry:* `P_D = +5 D`, `v_m = -0.5 m`, `e_m = 0`, expected error `VIRTUAL_OBJECT_OUTSIDE_REAL_PROBLEM`.
  - *Independent Cartesian verification:* Under the NCERT New Cartesian Sign Convention,
    $$\frac{1}{u} = \frac{1}{v} - P = \frac{1}{-0.5} - 5 = -7\text{ D} \implies u = -\frac{1}{7}\text{ m} \approx -0.142857\text{ m} < 0.$$
    Because $u < 0$, `P_D = +5 D` with `v_m = -0.5 m` corresponds to a **valid physical real object** at $R = 1/7\text{ m}$ ($14.29\text{ cm}$), **not** a virtual object.
  - *Genuine error corrected:* For a **diverging lens** `P_D = -5 D` ($f = -0.20\text{ m}$), any real object produces a virtual image strictly within $|v| < 0.20\text{ m}$, so demanding $v = -0.50\text{ m}$ yields
    $$\frac{1}{u} = \frac{1}{-0.5} - (-5) = +3\text{ D} > 0 \implies u = +\frac{1}{3}\text{ m} > 0\text{ (virtual object)}.$$
  - *Resolution:* Updated `INV-06` in `data/derived/optics-fixtures.json` to `P_D: -5, v_m: -0.5, T_virtual_m: 0.5, e_m: 0` with an explicit `correctionNote`. `tests/core/spectacle.test.ts` explicitly tests **both** `P_D = +5` (valid real object $R = 1/7\text{ m}$) and `P_D = -5` (`VIRTUAL_OBJECT_OUTSIDE_REAL_PROBLEM`).
- **Minor table transcription fix (`docs/model.md`):** Corrected the Discovery 5 table cell from `+1.106 / +1.213 mm` to `+1.184 / +1.232 mm` to match the verified values in `data/derived/optics-fixtures.json` (`0.00118374 m` and `0.00123204 m`). No other fixture values were changed.

---

## 2. Verification & Test Evidence

- **Toolchain Installed (`package.json`, `tsconfig.json`):** `typescript@7.1.2`, `vitest@5.1.2`, `@types/node@26.6.12` (zero runtime dependencies; zero Vite UI, Three.js, sharp, or Playwright installed in Phase 2).
- **Windows Note:** Setting `$env:NODE_OPTIONS="--use-system-ca"` resolved an initial `npm.cmd install` hang cleanly (`added 40 packages in 7s`). All subsequent typecheck and test runs execute offline inside the sandbox.
- **Exact Test Command:**
  ```powershell
  npx.cmd tsc --noEmit; npx.cmd vitest run tests/core --reporter=verbose
  ```
- **Observed Result (2026-12-25):**
  - `npx.cmd tsc --noEmit`: **0 errors** (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `isolatedModules`).
  - `npx.cmd vitest run tests/core`: **3 test files passed (3), 23 tests passed (23)** in `1.60s`.
    - `tests/core/spectacle.test.ts` — 10/10 passed (`BM-01`..`BM-11`, `BM-15` uncorrected vs distance-corrected `ADD`, `ED-01`/`ED-02` crossing & singularity, `INV-02`/`INV-03`/`INV-06`, continuity across $B = 0$).
    - `tests/core/eye.test.ts` — 8/8 passed (all **28** coupled fixtures in `optics-fixtures.json`, all **5** clear-range benchmarks `CR-01`..`CR-05`, Discovery 5 matched pair, near-limit vs reserve distinction, partial-data honesty for `N`-only and `F`-only inputs, `INV-01`/`INV-04`/`INV-05`, pupil blur/area scaling, worked-step `W_E_D`/`W_Q_D` identities, shared two-layer crane/tower scene + manual freeze).
    - `tests/core/raytrace.test.ts` — 5/5 passed (independent paraxial ray footprint matches vergence blur `< 1e-9 m` across all 28 fixtures including singularity `ED-01`, strict monotonic left-to-right polylines stopping at retina, separated virtual back-projections / behind-retina extrapolations / isolated real focus, 2-meridian inversion `INV-2AXIS-01` + off-axis infinity, continuity across $B = 0$, pupil scale invariance, isolated spectacle screen test).
  - **Purity check:** Zero DOM, browser, Three.js, Canvas, SVG, or network imports anywhere in `src/science/`.

---

## 3. File Inventory and Exported API

| File | Responsibility | Key Exports |
|---|---|---|
| `src/science/types.ts` | Strict SI TypeScript contracts & discriminated `ValidationResult<T>` | `DistanceInput`, `SpectacleResult`, `CoupledEyeResult`, `TwoLayerSceneResult`, `RayBundleResult`, `IsolatedScreenTestResult`, `ValidationErrorCode` |
| `src/science/constants.ts` | Teaching design fixture, presets, bounds, unit conversions | `EPS`, `DEFAULT_SCHEMATIC_EYE`, `PUPIL_BOUNDS_M`, `EYE_PRESETS`, `cmToM`, `mToCm`, `mmToM`, `mToMm`, `apertureArea_m2`, `cornealErrorToSpectaclePower_D` |
| `src/science/spectacle.ts` | Signed thin-lens forward, distance/near/bifocal `ADD`, and inverse solvers | `solveSpectacleForward`, `solveDistanceCorrection`, `solveNearCorrection`, `solveInverseObjectDistance` |
| `src/science/eye.ts` | Corneal propagation `Q` (used once), `W(x)`/`W^-1(w)`, `b(E)`, accommodation, clear interval, partial-data honesty | `corneaToLensVergence`, `lensToCorneaVergence`, `computeAxialLength_m`, `externalToLensAmplitude_D`, `lensToExternalAmplitude_D`, `uncorrectedNearPointToLensCapacity_D`, `resolveEyeInput`, `computeClearInterval`, `evaluateCoupledEye` |
| `src/science/scene.ts` | Shared physiological eye state across near crane & far courtyard tower | `evaluateTwoLayerScene` |
| `src/science/raytrace.ts` | Independent 2×2 paraxial ray tracer, 2-meridian inversion, singularity bypass, isolated screen test | `translateParaxial`, `refractParaxial`, `computeDirectRayBlur_m`, `traceParaxialBundle`, `traceIsolatedSpectacleBundle` |
| `src/science/index.ts` | Public barrel export for Phase 3 UI / Three.js / Canvas integration | Re-exports all modules above |
| `tests/core/spectacle.test.ts` | Checkpoint 1 deterministic spectacle unit tests | 10 tests |
| `tests/core/eye.test.ts` | Checkpoint 2 deterministic coupled-eye, clear-range & scene tests | 8 tests |
| `tests/core/raytrace.test.ts` | Checkpoint 3 independent ray-tracing & invariant tests | 5 tests |

---

## 4. Example Input / Output Contracts

### A. Bifocal Near Correction (`solveNearCorrection`, `BM-15`)
```ts
// Distance-corrected basis: myope with P_dist = -2 D sees clearly down to N_corr = 50 cm through distance glasses
solveNearCorrection({ N_m: 0.50, R_m: 0.25, nearPointBasis: 'distance_corrected', P_dist_D: -2.0 })
// -> { ok: true, value: { P_near_D: 0, add_D: 2, isPlusRequired: true, isBoundaryLimit: true, spectacle: { v_m: -0.25, magnification: 1, ... } } }
```

### B. Vertex Extension & Reserve vs. Boundary (`evaluateCoupledEye`, `BM-05` & `BM-08`)
```ts
// BM-05: N = 75 cm, R = 25 cm, e = 12 mm -> P = +2.846667 D
evaluateCoupledEye({ R_m: 0.25, P_D: 1 / 0.238 - 1 / 0.738, e_m: 0.012, eye: EYE_PRESETS.nearPoint75cm, mode: 'auto' })
// -> { ok: true, value: { internalState: 'determined', Q_D: -1.333333, A_lens_achieved_D: 1.882631, reserve_lens_D: 0, isAtNearLimit: true, blurDiameter_m: 0, clearStatus: 'sharp_at_near_limit', clearInterval: { R_near_m: 0.25, R_far_m: 0.363288, infinityClear: false } } }
```

### C. Corneal Singularity (`ED-01`) & Partial-Data Honesty (`N`-only)
```ts
// ED-01: v = e = 12 mm -> suppresses singular Q, evaluates exact finite blur via direct paraxial rays
evaluateCoupledEye({ R_m: 0.25, P_D: 1/0.012 + 1/0.238, e_m: 0.012, eye: { E_D: 0 }, mode: 'manual', manualA_D: 0 })
// -> { ok: true, value: { isSingularAtCornea: true, Q_D: null, V_D: null, blurDiameter_m: 0.0181329676, clearStatus: 'singular_at_cornea', ... } }

// N alone without E -> solves external spectacle only; never guesses hyperopia vs presbyopia
evaluateCoupledEye({ R_m: 0.25, P_D: 8 / 3, eye: { N_uncorr_m: 0.75 } })
// -> { ok: true, value: { spectacle: { v_m: -0.75, magnification: 3 }, internalState: 'undetermined', blurDiameter_m: null, clearStatus: 'undetermined', ... } }
```

### D. Shared Two-Layer Scene (`evaluateTwoLayerScene`) & Two-Meridian Inversion (`traceParaxialBundle`)
```ts
evaluateTwoLayerScene({ primaryTarget: 'near', R_near_m: 0.25, R_far_m: 'infinity', eye: EYE_PRESETS.emmetrope, pupil_m: 0.004 })
// -> { ok: true, value: { achievedA_D: 5.581895, nearLayer: { blurDiameter_m: 0 }, farLayer: { blurDiameter_m: 0.000317843, focusOffset_m: -0.001400 } } }

traceParaxialBundle({ R_m: 0.25, P_D: 0, e_m: 0, E_D: 0, A_lens_D: 5.5818948431701045, objectPos_m: { x_m: 0.02, y_m: 0.03 } })
// -> { ok: true, value: { chiefRetina_m: { x_m: -0.001333467, y_m: -0.002000201 }, retinalFootprint_m: 0, transverseMagnification: -0.066673369, ... } }
```

---

## 5. Assumptions and Phase 3 Deferred Work

- **Assumptions Maintained:** First-order spherical paraxial two-plane schematic eye (`DEFAULT_SCHEMATIC_EYE`: $C=43\text{ D}, L=19\text{ D}, h=5\text{ mm}, n=1.336$); effective pupil stop just before the lens plane; no clinical diagnosis, astigmatism, chromatic/spherical aberration, or diffraction mixed into geometric blur.
- **Deferred Strictly to Phase 3 (Gemini Neon):**
  1. Spectral receptor sampling (`CIE_lms_cf_2deg`, $V(\lambda)$, $V'(\lambda)$ from `data/derived/spectral-fixtures.json` with `S = null > 615 nm`), biphasic dark/light adaptation kinetics, and Machado 2009 linear-sRGB CVD transforms (`data/derived/cvd-machado-fixtures.json`).
  2. Class XII Refraction Bench formulas (Snell's law, single spherical surface $F=(n_2-n_1)/r$, lensmaker's equation, separated thin-lens pair $P_1+P_2-tP_1P_2$) and separate optional wave-diffraction scale ($1.22\lambda/D$).
  3. Application state container, single sleeping `requestAnimationFrame` scheduler, Three.js globe/retinal layers/exploded procedural mesh proxies (`10 lens`, `11 retina`), `sharp` WebP ingestion & watermark cleanup (`docs/landmarks.md`), dark-theatre UI, 6 Challenges, 5 Discoveries, Teacher mode, Playwright cross-viewport/contrast QA, and 60 FPS hardware trace verification.
