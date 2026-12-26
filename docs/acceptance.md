# Acceptance Criteria, QA Matrix, and Performance Verification Protocol

Authoritative release gates across Phases 1, 2, and 3 per `PHYSICS.md` and `Oculis-Blueprint.md` §07–§08. Every requirement in Phase 3 review must be graded **`PASS`**, **`FAIL`**, or **`UNVERIFIED`** with concrete file paths or reasons — never infer hardware or platform compliance from viewport emulation alone.

---

## 1. Phase Exit Criteria

| Phase | Mandatory Exit Gates |
|---|---|
| **Phase 1 (Pre-production — Neon)** | All 6 acts, 6 challenges, 5 discoveries, and spectacle/refraction controls specify action, prediction, result, explanation, fallback, source, and test (`docs/storyboard.md`). Every constant classified as measured, chosen, or illustrative (`docs/evidence.md`). CIE spectral datasets downloaded, checksum-verified, and licensed (`data/source/LICENSES.md`, `data/derived/spectral-fixtures.json`). Independent optical & Machado CVD fixtures generated (`data/derived/optics-fixtures.json`, `data/derived/cvd-machado-fixtures.json`). Five independently verified editable SVGs + visually audited 2× PNGs complete (`docs/visuals/01..05`). All 16 source images audited with normalized landmarks and remediation list (`docs/landmarks.md`). Compact Phase 2 handoff brief (`docs/opus-input.md`) and `docs/handoff-1.md` written. |
| **Phase 2 (Scientific Kernel — Opus)** | Pure strict TypeScript optical engine under `src/science/` (zero DOM, renderer, or network imports) + deterministic unit tests under `tests/core/`. Passes `tsc --noEmit` and `npm run test:core` across all 28 coupled benchmarks, 5 clear-range checks, 2-meridian inversion, Discovery 5 pair, 6 invalid-input rejections, singularity/crossing cases, and independent paraxial ray-height cross-checks (`max |blur_vergence − blur_ray| < 1e-9 m`). `docs/handoff-2.md` complete. |
| **Phase 3 (Build & 3-Pass QA — Neon)** | Clean install, strict `tsc --noEmit`, unit tests, and `vite build` succeed. All 6 acts, 6 challenges, 5 discoveries, Exploded view, Teacher mode, spectral/adaptation/CVD lab, and low-power fallback operable via mouse, keyboard, and touch. Desktop (`1440×900`) and mobile (`390×844`) Playwright screenshots captured before/after fixes across all 3 review passes (Science/Interaction → Art/Responsive → Performance/Release). Zero console exceptions, broken assets, or unverified claims. |

---

## 2. Scientific and Functional Acceptance Tests

1. **Optical Solver & Invariants (`tests/core/`):**
   - All 17 `PHYSICS.md` benchmarks + Blueprint §05 checks pass within tolerance (`|ΔP| ≤ 1e-5 D`, `|Δx| ≤ 1e-7 m`, or half-ULP + `1e-9` for rounded textbook statements).
   - Independent ray-height check agrees with $p|1 - bV/n|$ to `< 1e-9 m` across finite, infinity, vertex-offset, over-plus, and off-axis inputs.
   - Zero `NaN`/`Infinity` leaks at $P = 0$, $R = \infty$, $B = 0$ (parallel), $v = e$ (corneal singularity), and $V \le 0$.
   - Incompatible inputs (`E = 0` with finite `F`, `R ≤ 0`, `R ≤ e`, negative accommodation amplitude, hyperopic `E > 0` in real `F`) return structured errors while UI preserves last valid diagram.
   - Shared eye state (`A_ach`, `p`, `E`, `P`, `e`) drives both crane and courtyard blur simultaneously; changing selected subject changes accommodation command, never rewrites source pixels to force sharpness.
   - Two-meridian off-axis tracing confirms 180° inversion (upper-right → lower-left) under explicit anterior → posterior viewing convention.
2. **Spectral, Adaptation, and CVD Tests (Phase 3):**
   - Validate ≥3 interior CIE wavelengths (`445, 510, 555 nm`) plus endpoints (`400, 700 nm`) and linear interpolation against `data/derived/spectral-fixtures.json`.
   - Zero radiant input yields zero receptor drive; $\bar{s}(\lambda)$ returns `null`/unavailable above `615 nm` (no fabricated tails); aperture $(p/p_{\text{ref}})^2$ applied once.
   - Purkinje check (`510 nm` vs `630 nm` photopic-matched): scotopic ratio equals `157.5× ± 0.2×`.
   - Dark adaptation (`bright → dark`) and light adaptation (`dark → bright`) both verified; cone recovery faster than rod recovery; rod saturation shows reduced incremental contrast separate from response magnitude.
   - Machado 2009 linear sRGB transforms match `data/derived/cvd-machado-fixtures.json` (`< 1e-5`), preserve achromatic black/mid-gray/white, and leave UI chrome unchanged.
3. **Anatomy, Pathways, and Interaction Disclosures:**
   - Verified orientation across 3D globe, cutaway, SVG schematic, fundus, and hemifield map (no duplicate lenses, no centrally placed disc, no wrong wall order, no glowing optic nerve).
   - No rods in central foveola model (`0.35 mm`); no photoreceptors on optic disc; photoreceptor response overlay defaults OFF and always displays *"False colour · cells do not emit light."*
   - Vanishing Bead keeps bead drawn continuously; Missing Star uses keyboard-operable model fixation (no webcam); zero medical diagnosis, flashing stimuli, or sun-viewing tasks.

---

## 3. Accessibility, Responsive Viewports, and Browser Matrix

- **WCAG AA Contrast:** Regular text `≥ 4.5:1`, large text `≥ 3.0:1`, interactive controls & ray/ruler graphics `≥ 3.0:1` (verified programmatically via Playwright).
- **Keyboard & Touch Ergonomics:** Full keyboard path (`Tab`, `Shift+Tab`, `Arrow` fine/coarse steppers, `Enter/Space`, `Escape`), visible focus rings, screen-reader `aria-label`/live-region readouts, `≥ 44 × 44 CSS px` touch targets, non-colour visual cues (distinct dash patterns + permanent text labels for every ray/channel). Hidden or faded controls receive `tabIndex = -1` and leave tab order.
- **Reduced Motion (`prefers-reduced-motion: reduce`):** Immediate state snaps, direct editorial cuts, static endpoints, zero scroll-driven dizziness or forced animation; identical educational scope.
- **Responsive Viewport Review Matrix:** `320 × 568`, `390 × 844`, `768 × 1024`, `1366 × 768`, `1440 × 900`, `1920 × 1080`, landscape phone (`844 × 390`), and `200%` browser zoom. Verify zero horizontal overflow, legible labels over imagery, non-overlapping sticky headers, clean mobile keyboard layout, and normal page scroll outside intentional canvas drags.
- **Cross-Engine Smoke Tests:** Playwright Chromium, Firefox, and WebKit. Record real Android Chrome and iOS Safari coverage separately (mark `UNVERIFIED` if hardware is unavailable).
- **WebGL Fallback & Recovery:** Graceful fallback to cleaned cutaway (`02 section`) + Canvas rays + SVG response chart + DOM controls when WebGL is absent or lost; full deterministic state restoration on `webglcontextrestored`.

---

## 4. Resource Budgets and Static Hosting Gates

- **Transfer & Geometry Budgets:** `≤ 2.5 MB` compressed initial transfer; `≤ 8.0 MB` full student route; **1** visible WebGL context; `≤ 100` draw calls; `≤ 180,000` visible triangles in busiest normal shot; estimated resident texture memory `< 96 MiB` desktop / `< 48 MiB` mobile (accounting separately for mipmaps and render targets; remember one `4096²` RGBA8 decoded texture = `64 MiB` before mips).
- **DPR Quality Tiers:** High cap `1.75`, Balanced `1.35`, Low `1.0`. Degrade render scale/decorative detail only after several consecutive slow windows and recover slowly to avoid oscillation; never drop a scientific cue.
- **Static Hosting Verification:** Build with tested `base` path, preview under a nested URL, verify deep-link load/refresh, case-sensitive paths, self-hosted fonts + OFL notices, CIE `CC BY-SA 4.0` attribution, `.nojekyll`, zero raw PNGs from `assets/source/`, zero `reference/auris/` files, zero external runtime network requests, and least-privilege GitHub Pages workflow (no push/deploy until authorized).

---

## 5. 60 FPS Evidence Protocol (Phase 3 Mandatory)

Never claim universal 60 FPS or use the Auris smoothed FPS ring buffer for QA reporting.
1. **Named Hardware Disclosure:** Record exact CPU/GPU (e.g., Ryzen 7 7800X3D / RTX 5070 desktop + named mid-range phone if available), OS, power mode, browser version, WebGL renderer string (flag software/SwiftShader explicitly), viewport resolution, DPR, and quality tier. Log cold load separately.
2. **Active Trials:** Run **three 30-second active trials** (after disclosed warm-up) per action: (a) orbit & section, (b) focus sweep + continuous trial-power sweep, (c) iris transition, (d) receptor wavelength/adaptation sweep, (e) full camera journey. Retain **all raw foreground frame intervals**, including stalls `> 120 ms`; segment visibility/idle breaks with timestamps.
3. **Dual Reporting:** Report callback cadence (elapsed FPS, median, p95, p99, `% > 25 ms`, `% > 50 ms`, max stall) **separately** from Chrome Performance **Frames** presentation traces (delivered, partial, dropped frames + saved trace paths). If presentation trace evidence is missing, report callback cadence only and leave 60 FPS unverified.
4. **Target Pass Thresholds (60 Hz target):** `≥ 58` presented frames/s, `p95` active callback interval `≤ 20 ms`, `< 1%` intervals `> 25 ms`, zero app-caused stalls `> 100 ms`. Low-power fallback: `≥ 28 fps` continuous or clean event-driven static updates.
5. **Idle Sleep & Leak Verification:** Confirm zero app render callbacks for `10 s` after settling; run `20×` scene switches comparing warmed WebGL geometry/texture/program counts and JS heap trend; verify hide/restore, resize, interrupted animation, and WebGL context loss recovery. Save raw JSON logs and traces under local `qa/`.
