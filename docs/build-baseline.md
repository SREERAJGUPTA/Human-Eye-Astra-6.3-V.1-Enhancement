# Oculis Atelier V3 — Phase 3 Build Baseline

**Recorded:** 2026-12-25 (pre-QA baseline immediately after Phase 3 initial assembly)
**Commit/Workspace:** `d:\sreer\Documents\Human Eye Ambitious`
**Node / Toolchain:** Node `v26.15.0`, Vite `8.4.6` (Rolldown), TypeScript `7.1.2`, Vitest `5.1.2`, Three.js `0.183+`, Sharp `0.34+`

---

## 1. Automated Verification Status (Pre-QA)

| Check | Command | Result | Details |
| :--- | :--- | :--- | :--- |
| Strict TypeScript | `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 errors across `src/science/`, `src/core/`, `src/scene/`, `src/exhibits/`, `src/ui/`, `src/main.ts` |
| Core Scientific Unit Suites | `npm run test:core` (`vitest run tests/core`) | **PASS** | 5 files, **32 / 32 tests passed** in `2.11s` (`spectacle.test.ts`, `eye.test.ts`, `raytrace.test.ts`, `spectral.test.ts`, `refraction.test.ts`) |
| Asset Pipeline | `npm run assets` (`node scripts/build-assets.mjs`) | **PASS** | 13 approved plates converted to 24 cleaned WebP derivatives (`2.24 MB` total), all Gemini corner watermarks scrubbed & visually verified on saturated-blue contact sheet |
| Production Static Build | `npm run build` | **PASS** | Built in `818 ms`, 0 warnings, relative `base: './'` for nested GitHub Pages paths |
| Dist Hygiene Audit | File & copy inspection | **PASS** | `0` raw PNG files in `dist/`, `0` private `reference/auris/` or `06 exploded-reference` files, `.nojekyll` and `LICENSES.txt` present, `0` em-dashes or spaced en-dashes in user-visible copy |

---

## 2. Bundle & Transfer Budget Comparison

| Artifact / Budget | Measured Baseline | Target Budget (`Oculis-Blueprint.md` §07) | Status |
| :--- | :--- | :--- | :--- |
| `dist/index.html` | `38.61 kB` (`9.35 kB` gzip) | — | Within budget |
| `dist/assets/index-*.css` | `30.09 kB` (`8.56 kB` gzip) | — | Within budget |
| `dist/assets/index-*.js` (app + science + CIE + Machado) | `176.49 kB` (`53.51 kB` gzip) | — | Within budget |
| `dist/assets/three-*.js` (vendor chunk) | `599.83 kB` (`147.49 kB` gzip) | — | Within budget |
| Self-hosted Latin variable fonts (`fraunces-latin`, `manrope-latin`) | `60.97 kB` (WOFF2 already compressed) | — | Within budget |
| Initial route compressed transfer (app + fonts + hero iris + courtyard + crane) | `~660 kB` | `≤ 2.5 MB` | **PASS** |
| Entire `dist/` static build (all 24 WebP derivatives + code + fonts) | `~3.21 MB` | `≤ 8.0 MB` whole student route | **PASS** |
| Shipped raw PNGs / private guides | `0 bytes` | `0` | **PASS** |

---

## 3. Asset Inventory & Procedural Replacements

- **Shipped WebP Plates (`public/assets/`):** `01 iris`, `02 section`, `03 courtyard`, `04 crane`, `05 globe`, `07 cornea`, `08 irisRing`, `09 ciliaryZonules`, `12 choroid`, `13 sclera`, `14 opticNerve`, `15 fundus`, `16 retinalDetail` (lazy-loaded editorial cuts `15` and `16` do not fetch on initial load).
- **Excluded / Procedural:**
  - `06 exploded-reference.png`: Private guide only (`EXPLODED.md`); excluded from `public/` and `dist/`.
  - `10 lens.png`: Opaque white center (`alpha = 255`) failed transparency audit; replaced by procedural translucent physical Three.js crystalline lens mesh with live Helmholtz volume-conserving accommodation.
  - `11 retina.png`: 90-degree side profile & misplaced anterior fovea failed pose/anatomy audit; replaced by procedural translucent Three.js inner retinal cup mesh and live instanced photoreceptor patch.

---

## 4. Next Steps

Proceed through three separate, evidence-backed QA passes:
1. **QA Pass 1:** Scientific correctness, real interactive flows, invalid-input resilience, WebGL loss/recovery, multi-engine browser smoke tests, and WCAG AA accessibility.
2. **QA Pass 2:** Multi-viewport visual inspection (`1440×900`, `1366×768`, `1920×1080`, `768×1024`, `390×844`, `320×568`, `844×390`, `200%` zoom, reduced motion, low-power) and pixel-level contrast verification.
3. **QA Pass 3:** Hardware-accelerated GPU performance trials, Chrome Presentation Frame traces, 10-second idle sleep check, 20× scene-switch memory/resource stability, and nested subpath hosting verification.
