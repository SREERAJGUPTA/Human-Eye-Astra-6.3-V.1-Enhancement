# Oculis Atelier — Sakura Atelier Redesign Release, Scientific Regression & QA Report

**Date:** 2026-12-25  
**Edition:** Sakura Atelier Light — Complete Visual, Anatomical & Interaction Redesign (`v1.0.0`)  
**Workspace:** `d:\sreer\Documents\Human Eye Ambitious`  
**Deployment Status:** **NOT PUBLISHED** (`dist/` static build and `.github/workflows/deploy.yml` verified locally under nested subpath `/Human-Eye-Anatony-Physics/`; zero remote pushes or live site overwrites performed).

---

## 1. Executive Summary

**Oculis Atelier** ("How light becomes sight.") has been comprehensively rebuilt from a rejected dark procedural dashboard into a luminous **Sakura Atelier Light** interactive scientific museum experience benchmarked directly against **Auris Atelier** (`Ear-Neon-Skills-Revamped`):

- **Luminous Sakura Atelier Light Design System (§02):** Warm ivory `#F8F5EF`, soft cream `#FFF9F0`, porcelain `#FFFCF8`, dusty Sakura `#E8B7C8`, deep rose `#A65470`, champagne gold `#C6A77B`, deep ink navy `#192B3B` (`> 12.8:1` contrast), muted slate `#526373`, and restrained teal `#357E79`, paired with self-hosted **Fraunces Variable** and **Manrope Variable** (`tabular-nums`). Verified immune to OS dark mode (`colorScheme: 'dark'` audit: `0` dark surface violations across all 10 major landmarks).
- **Photorealistic Anatomical Asset Recovery (§03–04):** All black-studio photographic specimens (`01, 02, 05, 15, 16`) segmented via exterior BFS border flood-fill and edge colour decontamination without losing dark internal tissues (pupil, choroid, RPE); `10 lens.png` crystal translucency recovered (`alpha 0.44..0.94`); `11 retina.png` pose mismatch resolved via `assets/recovered/retina-3q.png`; `17 sakuraSprig` morning blossom added strictly to the opening hero. Verified across 4 test grounds (`qa/sakura-assets/contact_{ivory,white,sakura,grey}.png`). Full inventory in `docs/asset-report.md`.
- **Signature 8-Part Choreographed Dissection (`#dissect`, §§06, 07, 19, 20):** Continuous, reversible 4-phase optical-axis disassembly registered by measured `visibleBounds`, unifying native scroll, direct horizontal mouse/touch drag, separation slider, `Assemble`, `Play disassembly`, `Reverse`, `Explode`, 128×128 alpha-aware hit selection, double-click inspection, and `Return` (restoring exact prior separation) on one shared `explodedSeparation` state, plus slide-in Porcelain Component Inspection drawers with live mini-experiments per organ, `Horizontal section` with 8 pins, and `Optional 3D rig`.
- **Interactive Ray Diagram Studio & Virtual Image Discovery (`#focus` & `#correct`, §§08, 09, 21–24):** Direct canvas dragging of object distance & height, spectacle lens power & vertex distance, focal points (`F / F′`), and receiving screen; 10-step animated ray construction (`Watch construction` + slow motion + Ray Hover/Tap Inspector); progressive disclosure (`Student`, `Expanded physics`, `Advanced derivation`, `Classroom view`); `"Show what the eye thinks it is looking at"` virtual object construction; direct prescription inputs (`F, N, R, P, cm/m`); Split Before/After Japanese courtyard & origami crane comparison; and **Synchronised 4-View** mode.
- **Microscopic Retina Journey, Perception & Experiments (`#retina`, `#perception`, `#experiments`, §§10–11):** 4-scale zoom (`Posterior cup` → `Fundus landmarks` → `4K Retinal tissue` with light ↓ vs signal ↑ → `Photoreceptor lab` non-lightbulb functional simulator), verified CIE 2006 2° LMS/V/V′ curves (`S = N/A > 615 nm`), biphasic dark/light adaptation, paired-eye chiasmal pathway trace, Machado 2009 CVD, 6 Challenges, and 5 Discoveries.

---

## 2. Concise Scientific Regression Report (§13)

All `src/science/` modules (`spectacle.ts`, `eye.ts`, `raytrace.ts`, `scene.ts`, `spectral.ts`, `refraction.ts`, `constants.ts`) were preserved intact and verified via `npm run test:core` (**6 test suites, `37/37` tests passing** in `2.51 s`, including `tests/core/redesign-regression.test.ts`):

| Scientific Verification Case | Expected Result | Verified Result | Status |
| :--- | :--- | :--- | :---: |
| **Myopic distance correction (`e = 0`)** | `F = 50 cm`, `R = ∞` → `v = -0.50 m`, `P = -2.00 D`, `0.000 mm` retinal blur | `P = -2.0000 D`, `v = -0.500 m`, `blur = 0.000 mm` | **PASS** |
| **Near reading correction (`e = 0`)** | `N = 50 cm`, `R = 25 cm` → `v = -0.50 m`, `P = +2.00 D`, `0.000 mm` retinal blur | `P = +2.0000 D`, `v = -0.500 m`, `blur = 0.000 mm` | **PASS** |
| **Vertex distance shift (`e = 12 mm`)** | `F_cornea = 50 cm` → `F_lens = 48.8 cm` → stronger negative power (`-2.049 D`) | `P = -2.0492 D` | **PASS** |
| **Emmetropia & zero power** | `E = 0 D`, `P = 0 D` → sharp at `∞` (`A = 0 D`) and `25 cm` (`A ≈ +5.58 D` schematic) | `blur(∞) = 0`, `blur(25 cm) = 0` | **PASS** |
| **Boundary, unit conversion & invalid input** | `cm ↔ m` exact scaling; `R <= e` / `N <= 0` rejected cleanly without corrupting last valid snapshot | Verified in unit tests & UI solvers | **PASS** |
| **2-meridian `180°` retinal inversion** | Vertical (`+y → -y`) AND horizontal (`+x → -x`) Chief-ray sign flip (`markers 1 & 2`) | Exact `180°` rotation verified | **PASS** |
| **CIE 2006 spectral & Purkinje invariants** | `S = null` above `615 nm`; zero energy → zero response; `510 nm` vs `630 nm` scotopic/photopic ratio `157.5×` | Exact fixture agreement | **PASS** |

---

## 3. Multi-Pass Visual QA & Before-vs-After Screenshot Inventory (§15 & §17)

- **Baseline Before Redesign (Rejected Dark UI & Auris Benchmark):**
  - `C:\Users\sreer\.gemini\antigravity\brain\1b30c74b-c94a-4611-92aa-d65068248765\browser_evidence\a7d8d8ae-b984-44f1-a26f-449280004dbd\` (12 live `Ear-Neon-Skills-Revamped` benchmark captures + 7 live `Human-Eye-Anatony-Physics` dark baseline captures).
- **Redesign Visual Pass 1 (`qa/sakura-pass1/`, 29 screenshots):** Caught and catalogued 8 layout/label micro-issues: (1) `Iris and pupil` vs `Ciliary body and zonules` top callout touch at `100%` explosion, (2) bottom stage phase pill touching bottom callouts / `Sclera` section pin, (3) `Return to exploded view` button scrolling inside `Dissect` inspection drawer at `1440×900`, (4) `-120 cm` ruler label touching `∞` on Ray Studio canvas, (5) `Fundus` pins overlapping over central disc/macula, (6) `Optic chiasm` text crossing nerve strokes without a backing halo, (7) hero Sakura sprig touching `"H"` of `"How light"` at `1280×720`, and (8) mobile `390×844` `"Chapters"` pill clipping right edge + wrapped `.pill-group` stadium corners.
- **Redesign Visual Pass 2 & Post-Optimization Final Verification (`qa/sakura-pass2/` & `qa/sakura-final/`, 29 screenshots each):** All 8 visual refinements plus direct `#correct` prescription bar (`F, N, R, P, cm/m`) and true `2 × 2` Synchronised 4-View ray canvas verified across `1920×1080`, `1440×900`, `1366×768`, `1280×720`, `768×1024`, and `390×844` under subpath `/Human-Eye-Anatony-Physics/`:
  - `01_hero_1440x900.png`, `vp_{1920x1080,1366x768,1280x720,768x1024,390x844}_hero.png` — Opening hero & responsive framing
  - `02_dissect_0pct_intact.png` — Intact eye presentation
  - `03_dissect_horizontal_section.png` — Horizontal anatomical section with 8 pins
  - `04_dissect_45pct_half_exploded.png` — Half-exploded anatomy (`45%`)
  - `05_dissect_100pct_full_exploded.png`, `vp_{1920x1080,1366x768,1280x720,768x1024}_dissect_100.png` — Full 8-part exploded anatomy
  - `06_dissect_selected_lens.png` — Focused Crystalline Lens inspection drawer & live mini-experiment
  - `07_focus_ray_studio.png`, `07b_focus_thin_lens_and_derivation.png` — Interactive Ray Diagram Studio, draggable `F/F′` & derivation
  - `08_correct_myopia.png` — Myopia virtual image & Split Before/After clock tower
  - `09_correct_hypermetropia_compare.png`, `09b_correct_4view_quad.png` — Near reading correction, Hypermetropia vs Presbyopia & Synchronised 4-View
  - `10_retina_fundus.png`, `10b_retina_tissue_4k.png`, `10c_retina_photoreceptor_lab.png` — Retinal magnification journey
  - `11_perception_pathway_cvd.png` — Visual pathway chiasm & Machado 2009 CVD
  - `12_experiments_challenges_discoveries.png` — Challenges & Discoveries
  - `vp_390x844_{mobile_nav_open,dissect_exploded,ray_studio,correct}.png` — Mobile navigation drawer & non-trapping mobile views
  - **Audit Totals:** `0` console errors, `0` page errors, `0` failed HTTP requests, `0` horizontal overflow failures across all 29 captures, `0` dark-theme violations.

---

## 4. Measured Hardware 60 FPS Smoothness & Idle-Sleep Audit (§14 & §26)

Measured via `scripts/qa-sakura-perf.mjs` (`qa/sakura-perf/perf-report.json`) on `win32 10.0.26300`, `Intel Core i5-8300H`, hardware Direct3D11 `ANGLE (Intel(R) UHD Graphics 630 Direct3D11 vs_5_0 ps_5_0, D3D11)`, Chromium `161.0.8219.4` at `1440×900 @ DPR 1` (production `dist/` bundle, normal motion):

| Interactive Workload | Chrome CDP Presented FPS | App Callback FPS | Median Frame | p95 Frame | p99 Frame | `> 25 ms` | Max Stall |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **`dissect_choreography`** (reversible 8-part RGBA explosion) | **`58.88 fps`** | `58.69 fps` | `16.7 ms` | **`16.7 ms`** | **`16.8 ms`** | `0.75%` | `66.7 ms` |
| **`ray_studio_direct_drag`** (continuous object & lens drag) | **`58.90 fps`** | `58.24 fps` | `16.7 ms` | **`16.8 ms`** | `33.4 ms` | `2.28%` | `49.9 ms` |
| **`eyesight_correction_4view`** (Synchronised 4-View + Before/After sweep) | **`58.97 fps`** | `57.45 fps` | `16.7 ms` | **`16.8 ms`** | `33.3 ms` | `1.16%` | `50.1 ms` |
| **`retina_receptor_sweep`** (`400..700 nm` + adaptation sweep) | **`59.70 fps`** | `59.40 fps` | `16.7 ms` | **`16.8 ms`** | **`16.8 ms`** | `0.37%` | `50.0 ms` |

- **10-Second Settled Idle Check (offscreen hero petals paused via `IntersectionObserver`):** **`0` `requestAnimationFrame` callbacks** (`schedulerRunning: false`).
- **15× Dissect Mode-Switch WebGL Leak Check (`Photorealistic layers` ↔ `Horizontal section` ↔ `Optional 3D rig`):** `geometries: 13 → 13` (`+0`), `drawCalls: 15`, `triangles: 19,820`.
- **Production Static Bundle (`dist/`):** `index.html` (`48.08 kB`, `11.33 kB` gzip), `index.css` (`41.82 kB`, `11.01 kB` gzip), `index.js` (`238.19 kB`, `70.80 kB` gzip), lazy/split `three.js` (`599.84 kB`, `147.50 kB` gzip), self-hosted WOFF2 fonts (`153 kB`), 32 optimized WebPs (`3.13 MB`, `0` raw PNGs), `.nojekyll`, `LICENSES.txt`, `base: './'`.

---

## 5. Remaining Limitations

1. **Cross-Browser & Physical Mobile Hardware:** Verification was executed in desktop Chromium (`161.0.8219.4`) across desktop, laptop, tablet, and mobile viewports; native Firefox (Gecko), Safari (WebKit), and physical iOS/Android touch hardware remain unverified on this Windows workstation.
2. **Anatomical Disassembly vs Physiological Motion:** Separating the crystalline lens from the ciliary zonules along the optical axis is a schematic museum disassembly (`Separate lens from zonules` toggle) and is explicitly labelled as distinct from physiological Helmholtz accommodation.
3. **2D Schematic vs 3D Anatomical Coordinate Systems:** Mathematical ray positions come strictly from the verified reduced schematic eye kernel (`src/science/`); the `02-section` photographic underlay in the Ray Diagram Studio is an illustrative anatomical backdrop aligned to the schematic corneal, lenticular, and retinal planes and can be toggled off at any time.
