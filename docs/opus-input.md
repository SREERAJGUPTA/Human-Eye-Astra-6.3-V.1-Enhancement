# Oculis Atelier V3 — Phase 2 Implementation Brief (Optical Kernel)

**Scope:** Implement a pure, strict TypeScript optical calculation and paraxial ray-tracing kernel under `src/science/` with deterministic unit tests under `tests/core/`. **Zero** DOM, Canvas, SVG, Three.js, network, spectral, CVD, or UI code. Preserve all existing files.

**Fixtures:** [`data/derived/optics-fixtures.json`](../data/derived/optics-fixtures.json) (28 coupled benchmarks, 5 clear-range checks, 2-meridian off-axis inversion, Discovery 5 matched pair, 6 invalid-input cases). Consult `PHYSICS.md` or `docs/model.md` only if a detail is unclear.

---

## 1. Units, Coordinate Convention, and Design Fixture

- **Internal SI Units:** Lengths in **metres (`m`)**, powers/vergences in **dioptres (`D = m⁻¹`)**, angles in **radians (`rad`)**. Never mix cm with D internally; export boundary helpers `cmToM` and `mToCm`.
- **Ray Direction (NCERT New Cartesian):** Light travels left to right along $+z$.
  - Corneal plane: $z = 0$. Real positive magnitudes $R$ (target distance), $F$ (myopic far point), $N$ (near point) are measured in air in front of the cornea.
  - Spectacle plane: $z = -e$ with vertex spacing $e \ge 0$ (`0` textbook default; `0.012 m` extension). Any finite $R, F, N$ used with spectacles requires value $> e$.
  - Lens / effective pupil stop plane: $z = +h$ (index $n$). Retinal plane: $z = h + b(E)$ (index $n$).
- **`DEFAULT_SCHEMATIC_EYE` (labelled teaching fixture):** $C = 43.0\text{ D}$, $L = 19.0\text{ D}$, $h = 0.005\text{ m}$, $n = 1.336$, nominal pupil $p \in [0.002, 0.007]\text{ m}$ (default $0.004\text{ m}$).

---

## 2. Governing Equations and Limits

### A. External Spectacle Stage
Given `R` (`number | 'infinity'`), spectacle power `P` (D), vertex `e >= 0` (m), guard $\varepsilon = 10^{-12}$:
- $u = -(R - e)$ for finite $R > e$; $1/u = 0$ exactly for `'infinity'`. Outgoing vergence: $B = P + 1/u$.
- **Zero power (`|P| <= ε`):** Unchanged bundle (`v = u`, `m = 1` if finite, `isZeroPower: true`; UI plots no phantom second object).
- **Diverging (`B < -ε`):** Virtual image $v = 1/B < 0$, apparent corneal distance $e - v$, finite $m = v/u > 0$.
- **Parallel (`|B| <= ε`):** `outputClass: 'parallel'`, `v: null`, `m: null`.
- **Converging (`B > ε`):** Isolated real focus $v = 1/B > 0$, $m = v/u < 0$. Classify crossing vs cornea: $0 < v < e \Rightarrow$ `'crosses_before_cornea'`; $|v - e| \le \varepsilon \Rightarrow$ `'at_cornea_singularity'`; $v > e \Rightarrow$ `'intercepted_by_eye'`.
- **Inverse solves (one unknown at a time):**
  - Myopic distance ($\infty \to F > e$): $v = -(F - e)$, $P = -1/(F - e)$.
  - Near boundary ($R > e \to N > R$): $P = 1/(R - e) - 1/(N - e)$ (`0 D` if $R \ge N$; tag exact equality `isBoundaryLimit: true`).
  - General inverse distance ($P$ and virtual target $T > e$, $v = -(T - e)$): $1/u = 1/v - P$. Return `'infinity'` if $|1/u| \le \varepsilon$, $R = e - 1/(1/u)$ if $1/u < 0$, or error `'VIRTUAL_OBJECT_OUTSIDE_REAL_PROBLEM'` if $1/u > 0$.
- **Near `ADD`:** Require `nearPointBasis: 'uncorrected' | 'distance_corrected'` (default `'uncorrected'`). At $e = 0$: `'uncorrected'` gives $P_{\text{near}} = 1/R - 1/N$ and $\text{ADD} = P_{\text{near}} - P_{\text{dist}}$; `'distance_corrected'` gives $\text{ADD} = 1/R - 1/N_{\text{corr}}$ and $P_{\text{near}} = P_{\text{dist}} + \text{ADD}$ (never subtract $P_{\text{dist}}$ twice).

### B. Coupled Two-Plane Eye
- Propagate $B$ to cornea **once**: $Q = B/(1 - eB)$ if $|1 - eB| > \varepsilon$; otherwise set `Q: null`, `isSingularAtCornea: true`, and compute retinal footprint via direct paraxial rays only. Never apply $P$ twice.
- Cornea-to-lens transfer and inverse:
  $$W(x) = \frac{C + x}{1 - \frac{h}{n}(C + x)}, \qquad W^{-1}(w) = \frac{w}{1 + \frac{h}{n}w} - C$$
- Axial length from signed corneal error $E$ (relaxed infinity vergence): $b(E) = n / [W(E) + L]$ ($b(0) \approx 19.018578\text{ mm}$). Myopia has real $F = -1/E$ ($E < 0$); emmetropia has $E = 0$; hyperopia ($E > 0$) has a virtual far conjugate behind the eye — reject forcing $E > 0$ into real $F$.
- **Accommodation Units:** External demand $\Delta Q_{\text{ext}} = E - Q$; internal lens-plane requirement $A_{\text{lens,req}} = W(E) - W(Q)$ ($4\text{ D}$ externally at $25\text{ cm}$ equals $5.581895\text{ D}$ at the lens). Uncorrected $N$ with $E$ yields max external amplitude $E + 1/N$ (**reject if `< 0`**) and $A_{\text{lens,max}} = W(E) - W(-1/N)$. Given $A_{\text{lens,max}} \ge 0$, $Q_{\text{min}} = W^{-1}(W(E) - A_{\text{lens,max}})$. Auto mode clamps $A_{\text{ach}} \in [0, A_{\text{lens,max}}]$; manual mode holds `manualA_D` fixed.
- **Retinal Output:** $V = W(Q) + L + A_{\text{ach}}$. If $V > \varepsilon$, $\Delta z = n/V - b(E)$ (negative = in front; positive = behind retina); if $V \le \varepsilon$, `focusOffset_m: null` with explicit vitreous bundle class (`'collimated'`/`'diverging'`). On-axis blur diameter: $d_{\text{blur}} = p \cdot |1 - b(E)V/n|$.
- **Clear Range:** Allowed corneal vergence $[Q_{\text{min}}, E]$. Infinity clear iff $|1 - eP| > \varepsilon$ and $P/(1 - eP) \in [Q_{\text{min}}, E]$. Invert endpoints via $B = Q/(1 + eQ)$ and $R = e + 1/(P - B)$ where $P - B > \varepsilon$.
- **Partial Data:** $F$ alone fixes $E = -1/F$ (`nearLimitState: 'undetermined'`). $N$ alone leaves internal eye `'undetermined'` unless $E$ is given.

### C. Independent Paraxial Ray Tracer
Propagate $(y, q)$ with $q = n\theta$: translation $y' = y + (t/n)q$, refraction $q' = q - Fy$ across `Object → Spectacle(P) → Cornea(C) → Lens/Stop(L+A) → Retina(b)`. Solve exact initial slope $\theta_0$ (or $y_{\text{spec}}$ at $\infty$) landing at $y_{\text{lens}} \in \{+p/2, 0, -p/2\}$ using two affine probe rays. Trace both $x$ and $y$ meridians for off-axis 2-axis inversion. Return separate arrays for physical rays (stopping strictly at retina), dashed object-side virtual back-projections, and dotted behind-retina extrapolations ($\Delta z > 0$).

---

## 3. Target Module Signatures (`src/science/`)

```ts
export type DistanceInput = number | 'infinity';
export type AccommodationMode = 'auto' | 'manual';
export type NearPointBasis = 'uncorrected' | 'distance_corrected';
export type OutputClass = 'diverging_virtual' | 'parallel' | 'converging_real_prospective';
export type CrossingRelation = 'none' | 'crosses_before_cornea' | 'at_cornea_singularity' | 'intercepted_by_eye';
export type ValidationErrorCode =
  | 'NON_POSITIVE_DISTANCE' | 'DISTANCE_NOT_GREATER_THAN_VERTEX'
  | 'INCOMPATIBLE_FAR_POINT_AND_E' | 'HYPEROPIA_HAS_NO_REAL_FAR_POINT'
  | 'NEGATIVE_ACCOMMODATION_AMPLITUDE' | 'VIRTUAL_OBJECT_OUTSIDE_REAL_PROBLEM'
  | 'INVALID_PUPIL_DIAMETER' | 'NON_FINITE_INPUT';

export interface SchematicEyeParams { C_D: number; L_D: number; h_m: number; n: number; }
export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: ValidationErrorCode; message: string };
export interface SpectacleResult {
  u_m: number | null; invU_D: number; B_D: number; P_D: number; e_m: number;
  isZeroPower: boolean; outputClass: OutputClass; crossingRelation: CrossingRelation;
  v_m: number | null; apparentDistanceFromEye_m: number | null;
  magnification: number | null; f_m: number | null;
  lensType: 'diverging' | 'converging' | 'plano';
}
export interface CoupledEyeResult {
  spectacle: SpectacleResult; internalState: 'determined' | 'undetermined';
  isSingularAtCornea: boolean; Q_D: number | null; b_m: number | null;
  extDemand_D: number | null; A_lens_req_D: number | null; A_lens_achieved_D: number | null;
  reserve_lens_D: number | null; isAtNearLimit: boolean; V_D: number | null;
  vitreousClass: 'converging' | 'collimated' | 'diverging' | 'undetermined';
  focusOffset_m: number | null; blurDiameter_m: number | null;
  clearInterval: { R_near_m: number | null; R_far_m: number | null; infinityClear: boolean } | null;
}
export interface RayBundleResult {
  physicalRays: Array<Array<{ z_m: number; y_m: number }>>;
  virtualBackProjections: Array<{ from: { z_m: number; y_m: number }; to: { z_m: number; y_m: number } }>;
  behindRetinaExtrapolations: Array<{ from: { z_m: number; y_m: number }; to: { z_m: number; y_m: number } }>;
  retinalFootprint_m: number; chiefRetina_m: { x_m: number; y_m: number };
}
```

Pure exports across `src/science/{constants,types,spectacle,eye,scene,raytrace,index}.ts`:
- `solveSpectacleForward`, `solveDistanceCorrection`, `solveNearCorrection`, `solveInverseObjectDistance`
- `evaluateCoupledEye`, `computeClearInterval`, `evaluateTwoLayerScene` (shared `A_ach` across near & far layers)
- `traceParaxialBundle` (supports finite/infinity, off-axis `(x, y)`, and corneal singularity)

---

## 4. Signed Spot-Check Examples

- `BM-03`: $F=0.50\text{ m}, \infty, e=0.012\text{ m} \Rightarrow P=-2.049180\text{ D}, v=-0.488\text{ m}, Q=-2.000\text{ D}, \text{blur}=0$.
- `BM-04/05`: $N=0.75\text{ m}, R=0.25\text{ m} \Rightarrow P=+8/3\text{ D}, m=+3$ ($e=0$); $P=+2.846667\text{ D}, v=-0.738\text{ m}$ ($e=12\text{ mm}$).
- `BM-08/09/10` ($R=0.25\text{ m}, e=0$): $+3\text{ D} \Rightarrow v=-1.00\text{ m}$ (clear range $[0.2308, 0.3333]\text{ m}$ for $E=0, N=0.75\text{ m}$); $+4\text{ D} \Rightarrow$ `'parallel'`; $+5\text{ D} \Rightarrow v=+1.00\text{ m}$ (`'intercepted_by_eye'`, $\Delta z = -0.37858\text{ mm}$).
- `BM-15`: $E=-2\text{ D}, N_{\text{uncorr}}=0.25\text{ m} \Rightarrow P_{\text{dist}}=-2\text{ D}, P_{\text{near}}=0\text{ D}, \text{ADD}=+2\text{ D}$.
- `ED-01`: $e=0.012\text{ m}, R=0.25\text{ m}, P=87.535014\text{ D} \Rightarrow$ `isSingularAtCornea: true`, direct ray blur $= 18.132968\text{ mm}$.
- `INV-2AXIS-01`: $(+20, +30)\text{ mm}$ at $25\text{ cm}$ focused ($E=0$) $\Rightarrow$ retina $(-1.33347, -2.00020)\text{ mm}$.

---

## 5. Build Priorities, Checkpoints, and Test Command

1. **Priority 1 (Checkpoint 1):** Create minimal `package.json` (`type: "module"`, devDependencies `typescript`, `vitest` only) + strict `tsconfig.json`. Implement `constants.ts`, `types.ts`, `spectacle.ts` and `tests/core/spectacle.test.ts`; run tests.
2. **Priority 2 (Checkpoint 2):** Implement `eye.ts`, `scene.ts` + `tests/core/eye.test.ts` covering all entries in `data/derived/optics-fixtures.json`; run tests.
3. **Priority 3 (Checkpoint 3):** Implement `raytrace.ts` + `tests/core/raytrace.test.ts` verifying ray spread matches vergence blur (`< 1e-9 m`), 2-meridian inversion, and singularity bypass; run tests.
4. **Test Command (Windows PowerShell, Node v26.15.0):**
   ```powershell
   npx.cmd tsc --noEmit; npx.cmd vitest run tests/core
   ```
5. **Exit:** Write `docs/handoff-2.md` with test evidence, file paths, sample I/O, and deferred work, then stop.
