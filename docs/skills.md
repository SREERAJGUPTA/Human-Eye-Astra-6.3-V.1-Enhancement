# Installed DemoLab Skills and Toolchain Audit

Recorded on **2026-12-25** per `Oculis-Blueprint.md` §06 and `prompts/Phase-1-Neon.txt`.

---

## 1. DemoLab Repository Revision vs. Local Installed Skills

- **Upstream Repository:** `https://github.com/google-gemini/demolab` (branch: `main`)
- **Verified Upstream `main` HEAD (queried 2026-12-25 via GitHub API):**
  - **Commit SHA:** `19edd061dae1c4d792928177b7b8a16f0de8e7b6`
  - **Commit Date:** `2026-12-24T15:00:20Z`
  - **Commit Message:** `Merge pull request #12 from ASCCJR/fix/deep-research-match-user-language`
- **Local Installed Skill Root:** `C:\Users\sreer\.gemini\config\skills\` (synced 2026-12-21 / 2026-12-23, `license: Apache-2.0`, `version: "1.0.0"`, no duplicate workspace-level copies found).
- **Revision Delta Assessment:** Local `deep-research` predates PR #12 by ~1–3 days; PR #12 only adds non-English user-language matching while preserving Simplified Technical English for English sessions. Because Oculis Atelier V3 runs in English, **zero functional instruction drift exists**. All four skills were confirmed and read directly from `C:\Users\sreer\.gemini\config\skills\*\SKILL.md` (and Phase 1 `/deep-research` + `/research-visuals` were explicitly triggered via Antigravity slash commands).

### Installed Skill File Hashes (SHA-256 Prefix, 16 Hex Chars)

| Skill | File | SHA-256 (first 16 hex) | Bytes | Phase Ownership |
|---|---|---|---:|---|
| `deep-research` | `C:\Users\sreer\.gemini\config\skills\deep-research\SKILL.md` | `8A6281487E06C653` | 2,200 | **Phase 1 only.** Parallel primary-source verification (`research` subagents) + direct primary downloads. No full rerun in Phases 2–3. |
| `research-visuals` | `C:\Users\sreer\.gemini\config\skills\research-visuals\SKILL.md` | `2C1572884B3C4C7A` | 4,852 | **Phase 1 only.** Five standalone editable HTML/SVG scientific diagrams rendered at 2× PNG and visually audited. Its `#FFFFFF` report style stays out of the dark site. |
| `research-visuals` | `references\nano-banana-3.md` | `34AFFCDAD8D99B2E` | 7,982 | Reference only; **no Nano Banana image generation calls** in Phase 1. |
| `research-visuals` | `scripts\nb3.py` | `63F3F97B489B4904` | 6,066 | Unused in Phase 1 (requires Python 3 + `GEMINI_API_KEY`). |
| `gemini-frontend-design` | `C:\Users\sreer\.gemini\config\skills\gemini-frontend-design\SKILL.md` | `DDB259BE8994BD83` | 15,982 | **Phase 3 build & review.** Dark-theatre art direction, Fraunces/Manrope typography, layout hierarchy, viewport & accessibility QA. |
| `nano-banana-parallax` | `C:\Users\sreer\.gemini\config\skills\nano-banana-parallax\SKILL.md` | `371FBF3253E50ABD` | 26,663 | **Phase 3 build & review.** `sharp` WebP ingestion pipeline (`layer_pipeline.mjs`) + Playwright visual/contrast capture (`qa_capture.mjs`). Do not turn the lab into a stack of 4K parallax planes. |
| `nano-banana-parallax` | `references\prompt-recipes.md` | `215D40060F6D434C` | 10,308 | Reference only for manual art regeneration if needed in Phase 3. |
| `nano-banana-parallax` | `scripts\package.json` | `A4763BFEF781AB5D` | 400 | Inspected: `"engines": { "node": ">=22.0.0" }`, deps `@google/genai ^3.8.0`, `playwright ^1.52.0`, `sharp ^0.35.6`. |
| `nano-banana-parallax` | `scripts\package-lock.json` | `C709E4DD47C43712` | 37,898 | Lockfile present → use `npm ci` when setting up Phase 3 script dependencies. |
| `nano-banana-parallax` | `scripts\layer_pipeline.mjs` | `79E0523248B845F4` | 28,238 | Phase 3 reference for `sharp` asset optimization & edge cleaning. |
| `nano-banana-parallax` | `scripts\qa_capture.mjs` | `0C970ECB012FE1FE` | 14,260 | Phase 3 reference for desktop/mobile contrast & visual QA. |

---

## 2. Local Host Toolchain Audit (Windows 11 / PowerShell 5.1)

| Component | Observed Status (2026-12-25) | Notes & Phase Impact |
|---|---|---|
| **Node.js** | `v26.15.0` (installed, on PATH) | Satisfies `node >= 22.0.0` for Vite, Vitest, Sharp, and Playwright. |
| **Python** | Not accessible on PATH (`python.exe` stub failed) | Not needed for Phase 1–3 (SVG rendering uses Chrome; image auditing used .NET `System.Drawing`; Phase 3 ingestion uses Node + `sharp`). |
| **Google Chrome** | `C:\Program Files\Google\Chrome\Application\chrome.exe` (present) | Verified working for `--headless=new --force-device-scale-factor=2` PNG capture outside sandbox using spaceless temp output paths. |
| **Microsoft Edge** | `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` (present) | Available backup browser. |
| **`nano-banana-parallax\scripts\node_modules`** | Not installed (`False`) | Intentionally left uninstalled in Phase 1. Phase 3 runs `npm ci` in scripts folder only if needed, plus installs project Playwright browsers (Chromium, Firefox, WebKit) separately. |
| **Paid / API Asset Generation** | Disabled in Phase 1 | Zero API image calls made; all 16 originals were already supplied in `assets/source/` and audited locally. |

---

## 3. Direct-Source Fallback and Windows Workarounds

- **Fallback Protocol Confirmed:** When slash-command discovery is unavailable in any later turn, read the exact `SKILL.md` file paths above directly and log the fallback. Never claim a skill executed without loading its instructions.
- **Auris Windows Workarounds (Apply Only If Observed):**
  1. Use `npx.cmd` instead of `npx` if PowerShell execution policy blocks `npx.ps1`.
  2. Set `$env:NODE_OPTIONS="--use-system-ca"` before `npm`/`npx.cmd` **only if** `UNABLE_TO_VERIFY_LEAF_SIGNATURE` is observed.
  3. For headless Chrome screenshots on Windows paths containing spaces (`Human Eye Ambitious`), write `--screenshot` to a spaceless temporary path and copy into the target directory (observed and verified in Phase 1).
  4. Never bundle `scripts/` dependencies, raw PNGs from `assets/source/`, or private `reference/auris/` PDFs into `public/` or `dist/`.
