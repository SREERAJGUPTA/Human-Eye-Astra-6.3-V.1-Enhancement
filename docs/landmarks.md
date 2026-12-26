# Asset Audit and Anatomical Landmarks Register

All **16 supplied originals** in `assets/source/` were audited pixel-by-pixel (SHA-256, PNG IHDR dimensions, color type, alpha histograms, border haze, and lower-right watermark regions) and visually inspected across composite contact sheets over **pure black (`#000000`)**, **warm ivory (`#FAF5EC`)**, and **saturated blue (`#3A6E8F`)**, plus **100% native-pixel edge crops** for all 9 RGBA cutouts. Zero paid regeneration calls were made in Phase 1; existing originals remain untouched in `assets/source/`.

---

## 1. Complete 16-Asset Audit Against `Image-Manifest.csv` and `EXPLODED.md`

> **Systemic Finding — Gemini Sparkle Watermark (`✦`):** 11 of 16 plates retain a 4-pointed watermark in the lower-right corner (`~83.5%, 83.5%` on square plates; `~87.5%, 83.5%` on 4:3; `~91%, 83.5%` on 16:9). On 9 plates it sits in pure black or transparent margin (trivial automated connected-component cleanup in Phase 3 `sharp` pipeline). On **`01 iris.png`** it clips the outer lower-right limbus ring, and on **`03 courtyard.png`** it sits on foreground moss — both require targeted inpainting or clean replacement in Phase 3.
>
> **Systemic Finding — Native Resolution:** Only `04 crane.png`, `07 cornea.png`, `08 iris-ring.png`, `10 lens.png`, `12 choroid.png`, `13 sclera.png`, and `16 retinal-detail.png` match target manifest pixel dimensions. The remaining 9 plates are lower native resolution (exact aspect ratios preserved). Never upscale or misreport native pixel dimensions.

| ID | File | Target | Actual px | Format / Alpha | SHA-256 (12 hex) | Audit Findings | Phase 1 Verdict |
|---|---|---|---|---|---|---|---|
| `01` | `iris.png` | 4096×4096 | 2048×2048 | RGBA opaque (`0%` α=0) | `953258a67616` | Warm hazel stroma, clean centered pupil (31% canvas, 33.7% iris), pure black border, subtle 1:30 ochre landmark. **Defects:** half target res; **Gemini `✦` at `(0.835, 0.835)` clips outer limbus rim**; limbus diameter is 92% (tight 4% margin). | **Conditional — Needs Phase 3 limbus inpaint / mask or regen** |
| `02` | `section.png` | 4096×3072 | 2336×1752 | RGBA opaque (4:3) | `4ef59e115443` | **Orientation PASS:** Right eye superior view, cornea LEFT, posterior RIGHT, optic disc & nerve UP-RIGHT (nasal up). Open pupil, single lens + zonules, retina→choroid→sclera order verified. **Notes:** 3D perspective bowl (not flat 2D knife slice — crossfade to SVG schematic for math); two small rectus stubs at top/bottom sclera; `✦` in clean black void `(0.875, 0.835)`. | **Approved with Phase 3 watermark mask** |
| `03` | `courtyard.png` | 3840×2160 | 2720×1530 | RGBA opaque (16:9) | `57823d2be86c` | Deep-focus Japanese courtyard, crisp stone clock tower centered at `(0.501, 0.305)` within mobile safe crop `x ∈ [0.30, 0.70]`. **Defects:** clock dial is ~5.6% height (smaller than 12% brief); lower center is stone paving (not shady blue-green wall — crane still reads cleanly against left shaded stones); **`✦` baked on moss at `(0.910, 0.835)`**. | **Conditional — Needs Phase 3 moss watermark inpaint** |
| `04` | `crane.png` | 2048×2048 | 2048×2048 | **True RGBA** (`78.2%` α=0) | `005409711f5f` | Crisp vermilion washi origami crane, beak LEFT angled down, tall asymmetric wing, clean 100% edges with zero fringe on blue/ivory. **Defects:** isolated `✦` alpha island in lower-right; faint border haze (`borderMeanA=0.3`). | **Approved with Phase 3 corner speck + haze cleanup** |
| `05` | `globe.png` | 3072×3072 | 2048×2048 | RGBA opaque | `dd99a7f2090f` | Intact right eyeball, 3/4 temporal view, cornea LEFT (`aspect 0.585`), globe center `(0.455, 0.500)`, short nerve stump RIGHT, matching hazel iris. **Defects:** `✦` in clean black corner `(0.835, 0.835)`; below 3072 target. | **Approved with Phase 3 watermark mask** |
| `06` | `exploded-reference.png` | 3840×2160 | 1672×941 | RGB opaque (16:9) | `ecddad54d466` | Clean pure black, zero watermark. Private layout study only (`EXPLODED.md`); optic nerve shown attached to sclera. Not shipped to `public/`. | **Approved (private layout reference only)** |
| `07` | `cornea.png` | 2048×2048 | 2048×2048 | **True partial RGBA** (`79.9%` α=0, `19.4%` partial) | `1e589b8ff405` | Genuine optical translucency (`center α=3`, blue/ivory show cleanly through center), matched 3/4 pose, crisp specular rim. **Defects:** isolated `✦` alpha island in lower-right. | **Approved with Phase 3 corner speck cleanup** |
| `08` | `iris-ring.png` | 2048×2048 | 2048×2048 | **True RGBA** (`62.8%` α=0) | `40f30642ba02` | Genuine open transparent pupil (`center α=0`), matching hazel stroma. **Defects:** **pose ellipticity mismatch** (`w/h ≈ 0.78` — more front-facing than `05 globe`'s `0.585`, requiring scale-X adjustment or crossfade after separation per `EXPLODED.md`); isolated `✦` + faint border haze (`0.3`). | **Conditional — Flag pose squash/crossfade + cleanup** |
| `09` | `ciliary-zonules.png` | 2048×2048 | 1254×1254 | **True RGBA** (`60.5%` α=0) | `ce984c9728c9` | Open transparent center (`center α=0`), pleated mahogany ciliary processes, crisp converging pale zonular bundles, zero watermark, pose matches `05` well (`w/h ≈ 0.57`). **Defects:** `1254×1254` res; touches top/bottom canvas edge (`y=0..1253`, needs padding before transforms). | **Approved with Phase 3 padding** |
| `10` | `lens.png` | 2048×2048 | 2048×2048 | RGBA **FAIL** (`center α=255` opaque!) | `2aa1cc70a312` | **CRITICAL FAIL (Simulated transparency only):** Center is opaque milky white (`RGBA 241,241,242,255`; only `1.61%` partial alpha at border). Blue backdrop does not pass through body. Also has lower-right `✦` + border haze. | **FAIL — Replace with procedural/Three.js translucent lens mesh proxy (per `EXPLODED.md`) or regenerate** |
| `11` | `retina.png` | 2048×2048 | 1254×1254 | True RGBA (`62.1%` α=0) | `7c4d1641ddab` | **CRITICAL FAIL (Pose & anatomy):** Viewed nearly 90° side-profile (does not nest with 3/4 concave openings of `12 choroid` and `13 sclera`); **foveal spot misplaced anteriorly at mid-equator `(0.530, 0.505)`** instead of posterior pole near disc `(0.750, 0.500)`. Zero watermark; `1254×1254`. | **FAIL — Replace with procedural inner retinal cup mesh or regenerate matching `12`/`13` 3/4 pose** |
| `12` | `choroid.png` | 2048×2048 | 2048×2048 | **True RGBA** (`65.9%` α=0) | `2c313cc0b5a4` | Clean 3/4 russet vascular cup open LEFT, posterior nerve foramen RIGHT, matches `05` and `13` pose cleanly. **Defects:** isolated `✦` + faint border haze (`0.3`). | **Approved with Phase 3 corner speck + haze cleanup** |
| `13` | `sclera.png` | 2048×2048 | 2048×2048 | **True RGBA** (`42.5%` α=0) | `bf50c90df781` | Clean hollow ivory scleral shell, circular anterior opening LEFT, posterior nerve foramen RIGHT, matches `05` and `12`. **Defects:** isolated `✦` + faint border haze (`0.5`). | **Approved with Phase 3 corner speck + haze cleanup** |
| `14` | `optic-nerve.png` | 2048×2048 | 1254×1254 | **True RGBA** (`80.3%` α=0) | `b85d10139340` | Clean pale ivory nerve segment, narrow attachment LEFT, bundled cross-section RIGHT, zero watermark, clean edges. **Defects:** `1254×1254` res. | **Approved (note native 1254 px cap)** |
| `15` | `fundus.png` | 3072×3072 | 2048×2048 | RGBA opaque | `8371a9313378` | **Orientation PASS:** Right-eye conventional fundus — pale nasal optic disc LEFT `(0.285, 0.495)`, darker avascular temporal fovea RIGHT & slightly inferior `(0.555, 0.515)`, clean upper/lower temporal arcades. **Defects:** `✦` in clean black corner `(0.835, 0.835)`; `2048×2048`. | **Approved with Phase 3 watermark mask** |
| `16` | `retinal-detail.png` | 3840×2160 | 3840×2160 | RGB opaque (16:9) | `3c76faa0b9be` | **Full 4K PASS:** Zero watermark. Vitreous UP (ganglion/nerve fibre layer top → bipolar/interneurons mid → dense elongated rods + sparser tapered cones pointing DOWN into dark brown RPE → vascular choroid bottom). Calm unlit biological palette; continuous edge-to-edge sheet. | **Approved (ready for WebP derivatives)** |

---

## 2. Measured Normalized `[0..1]` Landmarks (Origin Top-Left)

Measured manually over 5%/10% calibrated coordinate grids on the supplied originals (`docs/visuals/04_right-eye-section.svg` defines the independent orthographic landmark master).

### `01 iris.png` (`2048 × 2048`)
- **Limbus centre:** `(0.500, 0.500)`, outer radius `0.460` (diameter `92%`)
- **Pupil centre:** `(0.500, 0.500)`, inner radius `0.155` (diameter `31%`, pupil/iris ratio `0.337`)
- **Orientation ochre landmark:** `(0.660, 0.270)` → `(0.730, 0.160)` (~1:30 o'clock)
- **Watermark contamination zone:** `(0.805..0.868, 0.805..0.868)` (overlaps limbal outer ring)

### `02 section.png` (`2336 × 1752`, 4:3 — Right Eye, Superior View)
| # | Canonical Landmark | Normalized `(u, v)` | Pixel `(x, y)` | Notes |
|---:|---|---|---|---|
| 1 | Corneal apex (anterior outer) | `(0.123, 0.500)` | `(287, 876)` | Anterior-left vertex |
| 2 | Nasal limbus (top) | `(0.240, 0.287)` | `(561, 503)` | Nasal = UP on page |
| 3 | Temporal limbus (bottom) | `(0.240, 0.713)` | `(561, 1249)` | Temporal = DOWN on page |
| 4 | Nasal iris tip (top pupil rim) | `(0.252, 0.433)` | `(589, 759)` | Anterior edge of open pupil |
| 5 | Temporal iris tip (bottom pupil rim) | `(0.252, 0.578)` | `(589, 1013)` | Open pupil gap ≈ `0.145` height |
| 6 | Anterior lens pole | `(0.258, 0.503)` | `(603, 881)` | Flatter anterior face |
| 7 | Posterior lens pole | `(0.376, 0.503)` | `(878, 881)` | Steeper posterior face |
| 8 | Globe geometric centre | `(0.495, 0.500)` | `(1156, 876)` | Outer sclera top `0.072`, bottom `0.937` |
| 9 | Fovea / posterior pole axis | `(0.745, 0.530)` | `(1740, 929)` | Inner retinal wall slightly temporal (down) |
| 10 | Optic disc (inner retinal entry) | `(0.720, 0.355)` | `(1682, 622)` | Clearly nasal (up) to fovea |
| 11 | Proximal optic nerve exit (scleral canal / cut stump) | `(0.780, 0.335)` → `(0.880, 0.285)` | `(1822, 587)` → `(2056, 499)` | Exits upward-right continuously from disc |

### `03 courtyard.png` (`2720 × 1530`, 16:9)
- **Clock dial centre:** `(0.501, 0.305)`, dial diameter ≈ `0.056` of image height (`~86 px`)
- **Portrait mobile safe crop:** `u ∈ [0.30, 0.70]`, `v ∈ [0.00, 1.00]` (frames entire tower, eaves, and foreground paving)
- **Recommended near crane overlay zone:** `u ∈ [0.32, 0.54]`, `v ∈ [0.54, 0.84]` (over cool shaded stone paving for high vermilion legibility)
- **Watermark zone to clean:** `(0.892..0.932, 0.798..0.868)`

### `05 globe.png` (`2048 × 2048`, 1:1 — Pose Anchor)
- **Corneal apex:** `(0.122, 0.505)`
- **Corneal limbus ellipse:** `u ∈ [0.145, 0.335]` (width `0.190`), `v ∈ [0.340, 0.665]` (height `0.325`), aspect `0.585`
- **Pupil centre:** `(0.230, 0.505)`
- **Globe geometric centre:** `(0.455, 0.500)`, scleral radius `0.315` (`u ∈ [0.140, 0.770]`, `v ∈ [0.185, 0.815]`)
- **Optic nerve exit → stump end:** `(0.765, 0.475)` → `(0.888, 0.460)`

### `15 fundus.png` (`2048 × 2048`, 1:1 — Right Eye Fundus)
- **Circular field centre:** `(0.500, 0.500)`, radius `0.400` (`u, v ∈ [0.100, 0.900]`)
- **Optic disc centre (nasal / image LEFT):** `(0.285, 0.495)`, diameter ≈ `0.145`
- **Fovea centre (temporal / image RIGHT, slightly inferior):** `(0.555, 0.515)`, disc-to-fovea span `0.270` (~1.86 disc diameters), avascular zone `u ∈ [0.48, 0.63]`, `v ∈ [0.44, 0.59]`

---

## 3. Phase 3 Registration and Ingestion Contract

1. **No Raw PNGs in `public/` or `dist/`:** Ingest via `sharp` into WebP (`q88`, responsive widths `800 / 1280 / 1920` capped at native width — never upscale). Record source hash, crop transforms, and byte budgets in a Phase 3 manifest.
2. **Automated Edge & Watermark Cleaning:** Apply alpha-haze floor (`a < 22 → 0`, smooth ramp `22..60`), connected-component corner speck removal for isolated lower-right `✦` islands (`04, 07, 08, 12, 13`), black-corner masking (`02, 05, 15`), and targeted inpainting/replacement for `01 iris.png` (limbal rim) and `03 courtyard.png` (lower-right moss).
3. **Failed Plates (`10 lens.png`, `11 retina.png`) and Pose Drift (`08 iris-ring.png`):** Per `EXPLODED.md`, render the crystalline lens and inner retinal cup via procedural translucent Three.js meshes in the 3D/exploded stage unless clean replacement originals are provided before Phase 3 review. Keep assembled 3D globe visible until pieces clear neighbours; fit a 2D similarity transform against the landmarks above and inspect a 50% overlay targeting **`≤ 2 CSS px`** error at `1440 × 900` and **`≤ 3 CSS px`** on mobile (`390 × 844`).
4. **Never Drive Physics from Artwork:** `02 section.png` is a perspective cutaway; crossfade explicitly to the procedural SVG/Canvas orthographic schematic (`04_right-eye-section.svg` layout) whenever numerical rays, rulers, or equivalent planes are active.
