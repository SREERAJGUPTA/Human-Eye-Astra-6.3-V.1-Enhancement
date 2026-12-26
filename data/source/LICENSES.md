# Source Data Provenance and Licenses

All raw spectral datasets stored in `data/source/` were downloaded directly from the International Commission on Illumination (CIE) Open Access Datasets portal on 2026-12-25 and verified byte-for-byte against CIE's official metadata JSON files (`CIEmetaDigitalProduct` schema v4).

## 1. CIE Open Access Spectral Datasets (`CC BY-SA 4.0`)

| File | Official Title | DOI | License | Verified MD5 | Verified SHA-256 | Range / Step |
|---|---|---|---|---|---|---|
| `CIE_lms_cf_2deg.csv` | CIE 2006 LMS cone fundamentals for 2° field size in terms of energy (CIE 170-1:2006 Table 6.7) | `10.25039/CIE.DS.tijidesg` | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | `dba2e9d1f5e6667575aa069832159510` | `f48160edf11c1a121aaaf41d4c3b7513385bfc9c60d726b88e735519f6d37b1f` | 390–830 nm, 5 nm (`s_bar` valid 390–615 nm; literal `NaN` for 620–830 nm) |
| `CIE_sle_photopic.csv` | CIE spectral luminous efficiency for photopic vision $V(\lambda)$ (CIE 018:2019 Table 1 / ISO/CIE 11664-1:2019) | `10.25039/CIE.DS.dktna2s3` | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | `f389958555461a7d9a7562145e8ca9c0` | `ee5d5d17922ae645d4af52cacf6a50bdb9385749f9d2181ca312eb2b08febac2` | 360–830 nm, 1 nm (471 rows) |
| `CIE_sle_scotopic.csv` | CIE spectral luminous efficiency for scotopic vision $V'(\lambda)$ (CIE 018:2019 Table 2) | `10.25039/CIE.DS.gr6w4b5g` | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | `3e45714a429d02e5d1f2a752226d7698` | `6a75d3fdbcbf5e9e9a07478511933eefeda953f3e2cc14b74459e5a099ec3759` | 380–780 nm, 1 nm (401 rows; note CIE metadata abstract typo says 360–830 nm while `columnHeaders` and CSV data are 380–780 nm) |

### Required CIE Attribution Notice (Bundled with Derived Spectral Data)
> Contains spectral data derived from International Commission on Illumination (CIE) Open Access Datasets licensed under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/):
> - CIE 2006, *CIE 2006 LMS cone fundamentals for 2° field size in terms of energy*, DOI: `10.25039/CIE.DS.tijidesg`.
> - CIE 2019, *CIE spectral luminous efficiency for photopic vision*, DOI: `10.25039/CIE.DS.dktna2s3`.
> - CIE 2019, *CIE spectral luminous efficiency for scotopic vision*, DOI: `10.25039/CIE.DS.gr6w4b5g`.
>
> Derived file `data/derived/spectral-fixtures.json` extracts the common 400–700 nm interval at 5 nm spacing and converts CIE's `NaN` tokens for $\bar{s}(\lambda)$ above 615 nm to JSON `null` without extrapolating tails. Under CC BY-SA 4.0, adapted spectral data files remain licensed under CC BY-SA 4.0 independently of application source code.

## 2. Machado, Oliveira & Fernandes (2009) Color Vision Deficiency Matrices

- **Source:** Gustavo M. Machado, Manuel M. Oliveira, and Leandro A. F. Fernandes, *"A Physiologically-based Model for Simulation of Color Vision Deficiency"*, *IEEE Transactions on Visualization and Computer Graphics*, 15(6):1291–1298 (2009), PMID `19834201`.
- **Authors' Supplementary Matrix Table URL:** `https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html` (accessed 2026-12-25).
- **Extracted File:** `data/derived/cvd-machado-fixtures.json` (all 33 precomputed $3 \times 3$ linear-sRGB matrices across protan, deutan, and tritan for severities `0.0` to `1.0` in `0.1` steps, verified row sums $= 1.000000 \pm 2 \times 10^{-6}$).
- **Licensing Status / Caveat:** The authors publish these numerical matrices openly as supplementary scientific tables with a standard BibTeX citation request, but the UFRGS webpage does **not** display an explicit OSI or Creative Commons license tag. Treat as attributed scientific constants for educational use; keep the attribution notice in UI credits and document this lack of formal SPDX tag in release QA.

## 3. Fonts (Phase 3 Planned, Not Bundled in Phase 1)

- Self-hosted variable fonts (`@fontsource-variable/fraunces` and `@fontsource-variable/manrope`) will be installed in Phase 3 with their SIL Open Font License (OFL 1.1) notices copied into `public/`.
