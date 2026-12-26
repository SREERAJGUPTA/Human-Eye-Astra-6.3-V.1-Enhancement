# Scientific and Curriculum Evidence Dossier

Oculis Atelier V3 teaches geometric vision correction, schematic ocular optics, retinal phototransduction, and visual hemifield organization using primary Indian curriculum standards (CBSE/NCERT) alongside peer-reviewed physiology and official CIE spectral tables. Every optical benchmark, anatomical orientation rule, and spectral curve below is verified against primary sources, with explicit boundaries separating educational spherical models from clinical diagnosis or prescription.

> **Clinical Scope Boundary:** This project models ideal spherical paraxial optics and simplified retinal physiology for education only. Never equate a textbook lens power or simulated eye preset with clinical advice, an eyeglass prescription, a medical diagnosis, or a visual acuity score.

---

## 1. Curriculum Verification (CBSE 2026–27 & NCERT)

| Level | Official Scope Verified | Primary Source | Mapping in Oculis Atelier V3 |
|---|---|---|---|
| **Class X Science (Code 086) — Core** | **Unit III: Natural Phenomena.** Spherical mirrors and lenses, image formation, thin lens formula (`Derivation not required`), magnification, power of a lens (`D = m⁻¹`), functioning of the human eye lens, accommodation (least distance of distinct vision = 25 cm), defects of vision (myopia, hypermetropia, presbyopia) and their corrections (concave, convex, bifocal), prism refraction, dispersion, scattering. **Explicitly excluded:** colour of the sun at sunrise and sunset; formula derivations. | CBSE Class X Science Curriculum (`cbseacademic.nic.in`, 2026–27 query); NCERT Class X Science (`jesc109.pdf`, `jesc110.pdf`) | Core Spectacle Bench (Distance, Reading, Free bench), Accommodation & Iris isolation, Myopia/Hypermetropia/Presbyopia + Bifocal comparisons, Cataract optional scattering contrast, 6 core Challenges (Depth 1: **Concept (X)**). |
| **Class XI — Mathematical Bridge** | **No prescribed geometric optics chapter** in CBSE Class XI Physics. Optics belongs exclusively to Class XII Unit VI. | CBSE Physics XI–XII Curriculum (`cbseacademic.nic.in`) | Explicitly labelled mathematical preparation (Depth 2: **Graph (XI bridge)**): graphing $1/R$ against external demand, cm↔m unit conversion, slope estimation, rounded vs exact dioptre errors, non-uniform dioptre steps per centimetre. |
| **Class XII Physics — Ray Optics** | **Unit VI, Chapter 9: Ray Optics and Optical Instruments.** Reflection/refraction, TIR, refraction at spherical surfaces, thin lens formula, lensmaker's formula $P = (n-1)(1/R_1 - 1/R_2)$, magnification, power, combination of thin lenses in contact, prism dispersion, microscopes and telescopes. | CBSE Physics XI–XII Curriculum (`cbseacademic.nic.in`); NCERT Physics Part II Ch. 9 (`leph201.pdf`); CIET eContent (`leph_20909_eContent 2019.pdf`) | Depth 3: **Derivation (XII)** signed proofs; separate **Refraction Bench** (Snell's law, single spherical surface $F = (n_2-n_1)/r$, underwater corneal power loss vs flat air mask, lensmaker's formula, contact vs separated lens pairs $P_{\text{eq}} = P_1 + P_2 - t P_1 P_2$). |
| **Optional Extensions** | Unlocked after core focus mastery: simple magnifier vs reading lens (linear height vs angular size), pinhole/aperture depth-of-field vs retinal illuminance trade-off, separate wave-optics circular diffraction scale $1.22\lambda/D$. | `PHYSICS.md`; OpenStax College Physics Ch. 26 | Explicitly marked optional enrichment. **Deferred:** astigmatism, multifocal fitting, wavefront optics, VR, eye tracking, full telescope/atmospheric optics chapter. |

### NCERT Sign Convention vs. OpenStax Section 26.2

- **NCERT New Cartesian Sign Convention** (verified from `ncert.nic.in`, adopted verbatim by `PHYSICS.md`):
  - Incident light travels **left to right**. Distances are measured from the optical centre ($O$).
  - Real objects to the left have **$u < 0$**; virtual images on the object side have **$v < 0$**; real images on the transmission side have **$v > 0$**.
  - Heights upward are $+y$, downward $-y$.
  - Governing formulas: $P = \frac{1}{f} = \frac{1}{v} - \frac{1}{u}$, $m = \frac{v}{u}$, $P$ in dioptres ($\text{m}^{-1}$).
- **Verified NCERT Worked Examples ($e = 0$):**
  - *Myopia far point 80 cm* (NCERT Class X Ch. Human Eye exercise): $u = -\infty$, $v = -0.80\text{ m} \Rightarrow P = -1.25\text{ D}$ (concave/diverging lens).
  - *Hypermetropia near point 1 m, normal near point 25 cm* (NCERT Class X exercise): $u = -0.25\text{ m}$, $v = -1.00\text{ m} \Rightarrow P = +3.00\text{ D}$ (convex/converging lens, $m = +4$).
  - Standard CBSE/CIET near/far-point equivalents: $F = 50\text{ cm} \Rightarrow P = -2.00\text{ D}$; $N = 75\text{ cm}, R = 25\text{ cm} \Rightarrow P = +8/3\text{ D}, m = +3$; $N = 50\text{ cm}, R = 25\text{ cm} \Rightarrow P = +2.00\text{ D}, m = +2$.
- **OpenStax *College Physics*, Section 26.2 ("Vision Correction")** (`openstax.org`):
  - Uses positive-real convention $P = 1/d_o + 1/d_i$ with standard spectacle-to-eye vertex distance $e = 1.50\text{ cm}$ (e.g., myopia $F = 30.0\text{ cm} \Rightarrow d_i = -28.5\text{ cm}$; hyperopia $N = 100\text{ cm}, R = 25.0\text{ cm} \Rightarrow d_o = 23.5\text{ cm}, d_i = -98.5\text{ cm}$).
  - `PHYSICS.md` adopts the identical vertex geometry ($u = -(R-e)$, $v = -(T-e)$) under NCERT's signed convention, using clinical standard **$e = 12\text{ mm}$** ($0.012\text{ m}$) for extended benchmarks ($F = 50\text{ cm} \Rightarrow P = -2.04918\text{ D}$; $N = 75\text{ cm}, R = 25\text{ cm} \Rightarrow P = +2.84667\text{ D}$).

### NEI Classification of Refractive Errors and Cataract

Verified from National Eye Institute (`nei.nih.gov`):
- **Myopia (nearsightedness):** Distant light focuses in front of the retina (globe too long or cornea too steep); close objects clear.
- **Hyperopia (farsightedness):** Relaxed distant light focuses behind the retina (globe too short or cornea too flat); accommodation can mask mild-to-moderate hyperopia in younger eyes at the cost of accommodative reserve.
- **Presbyopia:** Age-related loss of crystalline lens flexibility reducing accommodative amplitude (typically noticeable from ~45 years onward), distinct from axial hyperopia even when near blur matches.
- **Astigmatism:** Non-spherical corneal/lenticular curvature causing blur at all distances (explicitly deferred from V3 spherical engine).
- **Cataract:** Opacification (clouding) of the crystalline lens causing **light scattering** rather than geometric defocus (shown only as an optional contrast against defocus).

---

## 2. Ocular Physiology, Retinal Circuitry, and Visual Pathways

### Schematic Eye and Accommodation
- **Helmholtz Mechanism** (NCBI Bookshelf `NBK542189`): For near targets, the ciliary muscle contracts, narrowing the ciliary ring and reducing zonular tension; elastic lens capsule recoil rounds the anterior and posterior lens surfaces, raising lenticular power while corneal curvature stays fixed. The near triad couples accommodation, convergence, and miosis (pupil constriction), which Oculis Atelier decouples intentionally via an **Iris Lock** control for teaching.
- **Age-Related Amplitude (Hofstetter / Duane):** Average amplitude $\approx 18.5 - 0.30 \times \text{age}$ D (min $15 - 0.25 \times \text{age}$, max $25 - 0.40 \times \text{age}$).
- **Normative Schematic Eyes vs. V3 Teaching Fixture:** Gullstrand (~43.05 D net cornea, ~19.1 D lens, 58.64 D total, ~24 mm axial length), Le Grand (59.94 D total), and the Arizona Eye Model (~42.5–43.0 D net cornea, ~20.0 D lens, 60.4 D total, 24.003 mm axial length; Schwiegerling, Univ. of Arizona) confirm that V3's labelled **design fixture** ($C = 43\text{ D}$, $L = 19\text{ D}$, $h = 0.005\text{ m}$, $n = 1.336 \Rightarrow b(0) = 19.01858\text{ mm}$, cornea-to-retina $24.019\text{ mm}$) is physically faithful while explicitly classified as a **chosen teaching fixture**, not a clinical population norm.

### Human Fovea and Photoreceptor Topography
- **Curcio et al. (1990)** (*J. Comp. Neurol.*):
  - **Central foveola (rod-free zone):** mean diameter **0.350 mm (~1.25°)**, completely devoid of rods; first rods appear at 0.15–0.20 mm radius.
  - **Peak foveal cone density:** mean **~199,000 cones/mm²** (inter-individual range 100,000–324,000 cones/mm²), dropping ~10× by 1.5 mm eccentricity.
  - **Total rods:** mean **~92 million** per retina, peaking in an elliptical ring around **3–5 mm (~15–20°)** eccentricity (highest in superior retina).
  - **Optic disc vs. fovea geometry:** Optic disc lies **~15° (~3.5–4 mm) nasal and slightly superior** to the fovea (fovea sits slightly inferior to the disc midline). Optical inversion places the monocular physiological **blind spot ~15° temporally and slightly below** the horizontal meridian in visual space.

### Phototransduction and Retinal Signal Direction
- **NCBI Bookshelf `NBK10806`** (Purves et al., *Neuroscience*):
  - **Inverted vertebrate retina:** Light traverses inner neural layers (nerve fibre, ganglion, inner plexiform, bipolar/inner nuclear, outer plexiform, outer nuclear) before absorption in photoreceptor outer segments adjacent to the retinal pigment epithelium (RPE).
  - **Response polarity:** Photoreceptors are depolarized in darkness (~$-40\text{ mV}$) by a tonic cGMP-gated $\text{Na}^+/\text{Ca}^{2+}$ dark current, continuously releasing glutamate. Photon absorption activates rhodopsin → transducin → PDE → cGMP hydrolysis → channel closure → **hyperpolarization** toward ~$-65\text{ mV}$ and **reduced glutamate release**.
  - **Bipolar bifurcation & spikes:** **ON bipolar cells** (mGluR6/TRPM1, sign-inverting) depolarize in light; **OFF bipolar cells** (AMPA/kainate, sign-conserving) hyperpolarize in light. Photoreceptors and bipolars signal via graded potentials; **retinal ganglion cells (RGCs)** fire action potentials down the optic nerve.
  - **Primary rod pathway disclosure:** Rods synapse onto ON rod bipolars → **AII amacrine cells** → gap junctions onto ON cone bipolars and inhibitory glycinergic synapses onto OFF cone bipolars. Act 4 depicts the simplified cone pathway and explicitly discloses omitted rod/AII amacrine relays.
  - **Visual encoding rule:** Cells do not emit light. Any false-colour outer-segment shading must remain OFF initially, toggle via **Show relative response**, and display **False colour · cells do not emit light**.

### Visual Hemifields and Chiasmal Decussation
- **NCBI Bookshelf `NBK549840`** & **Horton (`PMC5624841`)**:
  - Optical inversion maps **left visual hemifield** → **left nasal hemiretina** + **right temporal hemiretina**; **right visual hemifield** → **left temporal hemiretina** + **right nasal hemiretina**; superior field → inferior retina.
  - At the **optic chiasm**, **only nasal retinal fibres decussate**; temporal fibres remain ipsilateral.
  - Result: **Left visual hemifield → right optic tract → right LGN → right V1**; **Right visual hemifield → left optic tract → left LGN → left V1**.
  - Visual cortex organizes retinotopic neural maps and integrates multimodal spatial cues; it does not contain an internal screen rotating a literal image by 180°.

### Dark Adaptation, Purkinje Shift, and Color Vision Deficiency
- **Dark Adaptation (`PMC8031473`):** Biphasic sensitivity recovery after bright light exposure: rapid cone branch plateaus in the first ~5–10 min; **rod–cone break (Kohlrausch kink)** occurs at **~8–12 min**; rod sensitivity approaches full scotopic recovery at **~30–40 min**.
- **Purkinje Shift (verified directly from official CIE CSVs in `data/source/`):** Photopic peak $V(555\text{ nm}) = 1.000$; scotopic peak $V'(507\text{ nm}) = 1.000$. Equalizing 510 nm and 630 nm patches by photopic luminance requires energy ratio $E_{630}/E_{510} = V(510)/V(630) = 0.503/0.265 = 1.898113$. Holding that energy ratio under scotopic weighting yields a relative scotopic luminance gain of **$157.4988\times$** ($+2.1973\ \log_{10}$ decades) for 510 nm over 630 nm.
- **Color Vision Deficiency Model (Machado, Oliveira & Fernandes, 2009, *IEEE TVCG* 15(6):1291–1298, `PMID 19834201`):**
  - Operates strictly in **IEC 61966-2-1 linear sRGB** (decode sRGB → multiply column vector $\mathbf{c}_{\text{sim}} = \mathbf{M}\mathbf{c}_{\text{lin}}$ → clamp $[0,1]$ → re-encode sRGB).
  - Every published $3 \times 3$ matrix row sums to $1.000000 \pm 2 \times 10^{-6}$, preserving achromatic grays.
  - All 33 precomputed matrices (protan, deutan, tritan at `0.0`–`1.0` in `0.1` steps) were extracted directly from the authors' UFRGS page (which also documents a print typo in Eqs. 17–18 of the IEEE PDF while confirming the published matrices are exact) into `data/derived/cvd-machado-fixtures.json`. Intermediate severities interpolate between adjacent `0.1` precomputed matrices, not directly between $I$ and $M_{1.0}$.

---

## 3. Verified Spectral Datasets and Permissions

All three official CIE datasets were retrieved directly on **2026-12-25**, verified against CIE's official `CIEmetaDigitalProduct` JSON metadata, and stored in `data/source/` (see [`data/source/LICENSES.md`](../data/source/LICENSES.md)):

| Dataset | DOI | License | Native Range & Step | Checksum Verification | Missing Data Handling |
|---|---|---|---|---|---|
| `CIE_lms_cf_2deg.csv` (CIE 170-1:2006 Table 6.7) | `10.25039/CIE.DS.tijidesg` | **CC BY-SA 4.0** | 390–830 nm, **5 nm** (89 rows) | MD5 & SHA-256 **PASS**; column sums match | $\bar{s}(\lambda)$ ends at **615 nm** (`5.418387e-6`); rows 620–830 nm contain literal `NaN` in CIE CSV → mapped to `null` in `data/derived/spectral-fixtures.json` (never fabricated). |
| `CIE_sle_photopic.csv` (CIE 018:2019 Table 1) | `10.25039/CIE.DS.dktna2s3` | **CC BY-SA 4.0** | 360–830 nm, **1 nm** (471 rows) | MD5 & SHA-256 **PASS**; column sums match | Complete across 360–830 nm; peak `555 nm = 1.0`. |
| `CIE_sle_scotopic.csv` (CIE 018:2019 Table 2) | `10.25039/CIE.DS.gr6w4b5g` | **CC BY-SA 4.0** | **380–780 nm**, **1 nm** (401 rows) | MD5 & SHA-256 **PASS**; column sums match | Complete across 380–780 nm; peak `507 nm = 1.0`. *(Note: CIE's JSON abstract text erroneously reads "360–830 nm", while `columnHeaders` and actual CSV span 380–780 nm.)* |

**Key Domain Distinctions Enforced (`Oculis-Blueprint.md` §05B):**
- CIE 2006 2° LMS curves represent a **central 2° standard observer** in energy terms; CIE $V'(\lambda)$ represents a **scotopic visual luminance proxy**, not single-rod electrophysiology. UI copy must never merge a 2° cone plot and a peripheral mixed-retina schematic as measurements of one identical patch.
- Common display window is **400–700 nm** on the native 5 nm grid (`data/derived/spectral-fixtures.json`), linearly interpolated per CIE's `interpolationMethod: "linear"`, with $\bar{s}(\lambda)$ explicitly marked unavailable above 615 nm.
- Ordinary RGB courtyard imagery has no unique physical spectrum; courtyard perception previews use explicitly labelled illustrative RGB approximations and never invert pixels into wavelengths.

---

## 4. Classification of Scientific Constants

| Quantity / Rule | Value / Formula | Classification | Provenance / Scope |
|---|---|---|---|
| $C = 43\text{ D}$, $L = 19\text{ D}$, $h = 0.005\text{ m}$, $n = 1.336$ | $b(0) = 19.018578\text{ mm}$ | **Chosen (Design Fixture)** | Calibrated paraxial teaching eye (`PHYSICS.md`, `Oculis-Blueprint.md` §05); approximates Gullstrand/Arizona norms without representing a clinical patient. |
| Clinical vertex distance extension $e$ | $0\text{ m}$ (textbook) / $0.012\text{ m}$ (extension) | **Chosen (Standard Convention)** | `PHYSICS.md` (`0.012 m`); OpenStax §26.2 uses `0.015 m`. |
| Normal least distance of distinct vision | $0.25\text{ m}$ ($25\text{ cm}$) | **Chosen (Curriculum Standard)** | NCERT Class X Science & CBSE benchmarks. |
| Nominal pupil diameter teaching range | $2\text{–}7\text{ mm}$ (reference $p_{\text{ref}} = 4\text{ mm}$) | **Measured / Chosen Range** | Physiological human photopic–scotopic range ~2–8 mm (`NBK542189`); capped to 2–7 mm for teaching clarity. |
| Foveola rod-free zone / peak cones / total rods | $0.350\text{ mm}$ (~1.25°) / ~199k mm⁻² / ~92M rods | **Measured (Empirical)** | Curcio et al. (1990) histological topography. |
| Optic disc angular offset | ~15° nasal, slightly superior to fovea | **Measured (Empirical)** | Neuro-ophthalmology / perimetry standard. |
| Dark adaptation cone plateau / rod–cone break / full recovery | ~5–10 min / ~8–12 min / ~30–40 min | **Measured (Empirical)** | `PMC8031473` & human psychophysics; rendered on an explicitly accelerated timeline. |
| CIE 2° LMS, $V(\lambda)$, $V'(\lambda)$ tables | 400–700 nm derived grid | **Measured / Standardized Empirical Data** | Official CIE Open Access Datasets (`CC BY-SA 4.0`). |
| Receptor relative response $R_i = Q_i / (Q_i + H_i)$ | Dimensionless saturation curve with adaptation gain $H_i(t)$ | **Illustrative (Pedagogical Model)** | Illustrates saturation and sensitivity recovery; not literal single-cell voltage or conscious brightness. |
| False-colour receptor overlays (cyan/amber/violet/pearl) | Outer-segment material mask only | **Visual Encoding** | Legend codes only; cells do not emit light. |
| Courtyard RGB twilight & CVD preview | Linear sRGB approximation / Machado 2009 | **Illustrative Approximation** | Single-model perceptual approximation; UI chrome stays unaltered. |

---

## 5. Verified Reference Diagrams

All five Phase 1 standalone editable SVGs (`docs/visuals/*.svg`) were computed directly from paraxial equations and visually audited at 2× resolution (`docs/visuals/*.png`):

![Myopic distance correction](visuals/01_myopic-distance.png)
*Sources: PHYSICS.md benchmarks BM-02 & BM-03; NCERT New Cartesian Sign Convention; `data/derived/optics-fixtures.json`.*

![Near correction](visuals/02_near-correction.png)
*Sources: PHYSICS.md benchmarks BM-04, BM-05, BM-09 & BM-10; `data/derived/optics-fixtures.json`.*

![Two-meridian inverted retinal projection](visuals/03_inverted-retinal-projection.png)
*Sources: PHYSICS.md §What reaches the brain; `data/derived/optics-fixtures.json` (`INV-2AXIS-01`).*

![Right-eye horizontal section landmark master](visuals/04_right-eye-section.png)
*Sources: Oculis-Blueprint.md §04–§05; Curcio et al. (1990); Schwiegerling schematic eye proportions.*

![Visual hemifields and chiasmal decussation](visuals/05_visual-hemifields.png)
*Sources: NCBI Bookshelf NBK549840 (Optic Tract); Horton PMC5624841; Oculis-Blueprint.md §05B.*

---

## 6. Unresolved Items and Open Verification Gaps

1. **Direct PDF Retrieval of CBSE 2026–27 & CIET `leph_20909_eContent 2019.pdf`:** `search_web` grounded verbatim Class X Unit III and Class XII Unit VI Ch. 9 syllabus topics on `cbseacademic.nic.in` and NCERT Class X exercises (`80 cm → −1.25 D`, `1 m → +3.0 D`), but direct HTTP 200 download of the 2026–27 CBSE PDFs (`Science_SecP1_2026-27.pdf`, `Physics_SecP2_2026-27.pdf`) and verbatim pages 20–22 of CIET's 2019 eContent was not performed in Phase 1. Re-verify exact URL liveness only if direct clickable CBSE PDF citations are exposed in public UI credits.
2. **Machado et al. (2009) Formal SPDX License Tag:** While all 33 matrices were retrieved directly from the authors' UFRGS page with citation notice (`PMID 19834201`), no formal MIT/BSD/CC tag appears on the page. Keep explicit academic attribution in UI credits and document in Phase 3 release review.
3. **Verbatim Sub-Metadata from Secondary StatPearls / PMC IDs:** Exact revision years/author lists for `NBK542189`, `NBK554706`, `NBK549840`, `PMC9049932`, `PMC5624841`, and `PMC8031473` were not fully returned in search summaries; all core physiological values used in Oculis Atelier are cross-verified across primary literature (Curcio 1990, Purves `NBK10806`, CIE standards, Machado 2009).
4. **Source Artwork Defects Requiring Phase 3 Action:** Full audit of all 16 PNGs in `assets/source/` (see `docs/landmarks.md`) identified opaque simulated transparency on `10 lens.png`, pose/anatomy mismatch on `11 retina.png`, ellipticity mismatch on `08 iris-ring.png`, and Gemini corner watermarks on 11 of 16 plates (clipping the limbus on `01 iris.png` and moss on `03 courtyard.png`).
5. **Real Hardware & Mobile Verification:** Desktop 60 Hz presentation traces and real Android Chrome / iOS Safari testing are Phase 3 gates and remain unverified in Phase 1.
