# Mathematical and Optical Model Specification

This document defines the authoritative mathematical model for **Oculis Atelier V3**, reconciling `PHYSICS.md` (governing optics) and `Oculis-Blueprint.md` §05 (schematic eye, spectral response, adaptation, and color transforms). All numerical expectations were derived independently via both analytical vergence formulas and step-by-step $2 \times 2$ paraxial ray tracing (`max |blur_vergence − blur_ray| < 10⁻¹⁸ m`) and exported to `data/derived/optics-fixtures.json`, `data/derived/spectral-fixtures.json`, and `data/derived/cvd-machado-fixtures.json`.

---

## 1. Units, Coordinate System, and Reference Planes

- **Ray direction:** Strictly left to right along $+z$. Never animate or trace light travelling backwards.
- **SI units internally:** All distances in **metres ($\text{m}$)**, powers and vergences in **dioptres ($\text{D} = \text{m}^{-1}$)**, angles in **radians ($\text{rad}$)**, wavelengths in **nanometres ($\text{nm}$)**. UI inputs convert $\text{cm} \leftrightarrow \text{m}$ at the boundary; never mix centimetres directly with dioptres.
- **Reference planes:**
  - **Corneal reference plane:** $z = 0$. Positive distance magnitudes $F$ (real myopic far point), $N$ (near point), and $R$ (target distance) are measured in air in front of the corneal plane ($R, F, N > 0$).
  - **Spectacle plane:** $z = -e$, where vertex distance $e \ge 0$ ($e = 0$ in the textbook mode; $e > 0$, e.g. $e = 0.012\text{ m}$, in the vertex extension). Finite tasks require $R > e$, $F > e$, and $N > e$ for the respective active distance.
  - **Lens / effective pupil stop plane:** $z = +h$ inside internal index $n$.
  - **Retinal plane:** $z = h + b(E)$ inside internal index $n$.

---

## 2. Spectacle Thin-Lens Engine (External Stage)

### 2.1 Forward Problem (Given $R$, $P$, $e$)
- Signed object coordinate relative to the spectacle lens:
  $$u = -(R - e), \qquad \frac{1}{u} = \begin{cases} 0 & \text{if } R = \infty \\ -\dfrac{1}{R - e} & \text{if } R \text{ finite } (R > e) \end{cases}$$
- Outgoing spectacle vergence in air:
  $$B = P + \frac{1}{u}$$
- Classification of outgoing bundle (tolerance $\varepsilon_B = 10^{-12}\text{ D}$):
  1. **Zero-power identity ($|P| \le 10^{-12}\text{ D}$):** Unchanged bundle ($B = 1/u$, $v = u$, $m = +1$ for finite $R$, apparent source coincides with real object; never draw a phantom second object).
  2. **Diverging / Virtual ($B < -\varepsilon_B$):** Outgoing rays diverge from a virtual image on the object side at signed lens coordinate $v = 1/B < 0$. Apparent distance measured from the corneal plane is $d_{\text{app}} = e - v = e + |v| > e$. Finite transverse magnification $m = v/u > 0$ (upright).
  3. **Collimated / Parallel ($|B| \le \varepsilon_B$):** Tagged `'parallel'` state; no finite image intersection ($v = \text{null}$, $m = \text{null}$). Render outgoing parallel arrows.
  4. **Converging / Prospective Real Focus ($B > +\varepsilon_B$):** Isolated spectacle forms a real focus at $v = 1/B > 0$ (inverted $m = v/u < 0$ for finite $R$). Classify crossing relative to the cornea:
     - $0 < v < e$: `'crosses_before_cornea'` (rays cross at a real intermediate image in air before reaching the cornea).
     - $|v - e| \le 10^{-12}\text{ m}$ (equivalently $|1 - eB| \le 10^{-12}$): `'at_cornea_singularity'` (suppress vergence $Q$; evaluate through the eye using direct ray coordinates only).
     - $v > e$: `'intercepted_by_eye'` (cornea intercepts converging rays before they reach $v$; display isolated-lens real focus and coupled eye diagram separately).

### 2.2 Inverse & Boundary Problems (Solve One Unknown at a Time)
- **Myopic distance correction ($R = \infty \to$ virtual image at real far point $F > e$):**
  $$v = -(F - e), \qquad P = -\frac{1}{F - e}$$
- **Near reading correction ($R$ finite $\to$ virtual image at receded near point $N > R > e$):**
  $$u = -(R - e), \quad v = -(N - e), \qquad P = \frac{1}{R - e} - \frac{1}{N - e}$$
  - If $R \ge N$ (target already inside clear near limit), boundary reading power required is $0\text{ D}$ (no plus needed for that target).
  - Equality $P = \frac{1}{R - e} - \frac{1}{N - e}$ is explicitly tagged as a **limiting (zero-reserve) boundary solution**.
- **General inverse distance solve (given $P$ and desired virtual target $T > e$ from eye, so $v = -(T - e)$):**
  $$\frac{1}{u} = \frac{1}{v} - P$$
  - If $|1/u| \le 10^{-12}$: object is at optical infinity ($R = \infty$).
  - If $1/u < 0$: real object at $R = e - 1/(1/u) > e$.
  - If $1/u > 0$: **reject / classify as `'VIRTUAL_OBJECT_OUTSIDE_REAL_PROBLEM'`** (never output a negative physical object distance).
- **Near Addition ($\text{ADD}$) and Bifocal Accounting:**
  - Always tag whether a supplied near point $N$ is **uncorrected ($N_{\text{uncorr}}$)** (default) or **measured through distance correction ($N_{\text{corr}}$)**.
  - At $e = 0$ (same lens plane):
    - From uncorrected $N_{\text{uncorr}}$ and distance power $P_{\text{dist}} = E$: $P_{\text{near,total}} = \frac{1}{R} - \frac{1}{N_{\text{uncorr}}}$, and $\text{ADD} = P_{\text{near,total}} - P_{\text{dist}}$.
    - From distance-corrected $N_{\text{corr}}$: incremental $\text{ADD} = \frac{1}{R} - \frac{1}{N_{\text{corr}}}$, and $P_{\text{near,total}} = P_{\text{dist}} + \text{ADD}$ (**never subtract $P_{\text{dist}}$ twice**).
  - At $e > 0$: distance lens is $P_{\text{dist}} = E/(1 + eE)$; near total is $P_{\text{near,total}} = 1/(R-e) - B_{\text{near}}$ where $B_{\text{near}} = Q_{\text{min}} / (1 + e Q_{\text{min}})$; $\text{ADD} = P_{\text{near,total}} - P_{\text{dist}}$.

---

## 3. Coupled Two-Plane Schematic Eye

### 3.1 Labelled Teaching Design Fixture
$$C = 43.0\text{ D}, \quad L = 19.0\text{ D}, \quad h = 0.005\text{ m}, \quad n = 1.336$$
Effective pupil stop of diameter $p \in [0.002, 0.007]\text{ m}$ (default $p = 0.004\text{ m}$) sits immediately anterior to the crystalline lens plane ($z = h$).

### 3.2 Corneal Propagation (Use $Q$ Once)
Propagate spectacle outgoing vergence $B$ across vertex spacing $e$ to the corneal plane:
$$Q = \frac{B}{1 - eB} \quad (\text{when } |1 - eB| > 10^{-12})$$
At $e = 0$, $Q = B = P + 1/u$. **Never apply spectacle power $P$ again inside the eye.**

### 3.3 Cornea-to-Lens Transfer and Axial Calibration
Define the cornea-to-lens vergence transfer function and its exact inverse:
$$W(x) = \frac{C + x}{1 - \dfrac{h}{n}(C + x)}, \qquad W^{-1}(w) = \frac{w}{1 + \dfrac{h}{n}w} - C$$
- Pole of $W(x)$ sits at $x_{\text{pole}} = n/h - C = 224.2\text{ D}$ (far outside physical inputs; guard denominator $|1 - h(C+x)/n| > 10^{-12}$).
- Baseline values: $W(0) = 51.24710080\text{ D}$, $W(0) + L = 70.24710080\text{ D}$.
- For a signed corneal refractive error $E$ (defined as the corneal-plane vergence required for relaxed infinity focus):
  $$b(E) = \frac{n}{W(E) + L}$$
  - Emmetrope ($E = 0\text{ D}$): $b(0) = 19.01857849\text{ mm}$.
  - Myope ($E = -2\text{ D}$, real far point $F = 0.50\text{ m}$): $b(-2) = 19.81270570\text{ mm}$ (longer eye).
  - Hyperope ($E = +2\text{ D}$, virtual far conjugate behind eye): $b(+2) = 18.27298132\text{ mm}$ (shorter eye). **Never map $E > 0$ into a real positive far point $F$.**

### 3.4 Accommodation Units: External Demand vs. Internal Lens-Plane Power
- **External (corneal-plane) accommodation demand:** $\Delta Q_{\text{ext}} = E - Q$.
- **Internal (lens-plane) accommodation required:**
  $$A_{\text{lens,req}} = W(E) - W(Q)$$
  Because the lens sits $h = 5\text{ mm}$ inside aqueous ($n = 1.336$), $A_{\text{lens,req}} \approx 1.40 \times \Delta Q_{\text{ext}}$ (e.g., at $E = 0$, $R = 25\text{ cm}$ requires $4.000\text{ D}$ externally and **$5.581895\text{ D}$** at the internal lens).
- **Compatible eye limits:**
  - Given $E$ and uncorrected near point $N_{\text{uncorr}} > 0$: maximum external amplitude is $A_{\text{ext,max}} = E + 1/N_{\text{uncorr}}$. **Reject if $A_{\text{ext,max}} < 0$** (e.g., $E = -2\text{ D}, N = 0.80\text{ m} \Rightarrow -0.75\text{ D}$).
  - Corresponding internal lens-plane capacity: $A_{\text{lens,max}} = W(E) - W(-1/N_{\text{uncorr}})$.
  - Conversely, given $E$ and $A_{\text{lens,max}} \ge 0$: minimum clear corneal vergence is $Q_{\text{min}} = W^{-1}\big(W(E) - A_{\text{lens,max}}\big)$ and $A_{\text{ext,max}} = E - Q_{\text{min}}$.
  - Example (`Oculis-Blueprint.md` §05): $E = 0, A_{\text{lens,max}} = 1.000\text{ D} \Rightarrow Q_{\text{min}} = -0.706259\text{ D}$ ($N_{\text{uncorr}} = 1.415910\text{ m}$), requiring $+3.293741\text{ D}$ at $e=0$ to focus 25 cm.
- **Achieved accommodation:**
  - `mode = 'auto'`: $A_{\text{ach}} = \text{clamp}(A_{\text{lens,req}},\ 0,\ A_{\text{lens,max}})$.
  - `mode = 'manual'`: $A_{\text{ach}} = A_{\text{manual}}$ (held strictly fixed until released).

### 3.5 Retinal Focus, Blur Footprint, and Clear Range Inversion
- Post-lens internal vergence: $V = W(Q) + L + A_{\text{ach}}$.
- **Axial focus offset (relative to retina):**
  - If $V > 0$: $\Delta z = \dfrac{n}{V} - b(E)$. Negative $\Delta z < 0$ means focus **in front of retina**; positive $\Delta z > 0$ means projected focus **behind retina** (physical rays stop at retina; dotted extrapolation beyond).
  - If $V \le 0$: classify bundle explicitly (`'collimated_in_vitreous'` or `'diverging_in_vitreous'`); never fabricate a positive focus distance.
- **On-axis geometric blur footprint diameter at the retina:**
  $$d_{\text{blur}} = p \cdot \left|1 - \frac{b(E)\,V}{n}\right|$$
  - Halving pupil $p$ from $4\text{ mm}$ to $2\text{ mm}$ at fixed nonzero defocus halves $d_{\text{blur}}$ and quarters aperture area ($\pi p^2 / 4$).
- **Clear viewing interval at fixed $(e, P, E, A_{\text{lens,max}})$:**
  - Allowed corneal vergence interval is $Q \in [Q_{\text{min}}, E]$.
  - Infinity is clear iff $|1 - eP| > 10^{-12}$ and $Q_{\infty} = P/(1 - eP) \in [Q_{\text{min}}, E]$.
  - On the continuous branch before any singularity, invert $Q \mapsto B = Q/(1 + eQ) \mapsto R = e + 1/(P - B)$ whenever $P - B > 0$. Never treat a point beyond $R_{\text{far}}$ as clear solely because it exceeds $N$.
- **Underdetermined / Partial Data Policy:**
  - A far point $F$ alone fixes $E = -1/F$ but leaves $N$ and $A_{\text{lens,max}}$ **undetermined**.
  - A near point $N$ alone leaves $E$ **undetermined** (cannot distinguish hyperopia from presbyopia); display the external spectacle solution and label internal eye state `'undetermined'` unless $E$ or a preset is supplied.

---

## 4. Independent Paraxial Ray Tracing and Two-Meridian Inversion

Every coupled calculation is independently verifiable using reduced slope $q = n\theta$ and height $y$ (and identically in the orthogonal $x$ meridian):
- **Translation** across thickness $t$ in index $n$: $(y', q') = (y + \frac{t}{n}q,\ q)$.
- **Refraction** at plane of power $F$: $(y', q') = (y,\ q - Fy)$.
- **Sequence:** Object ($z = -R$) $\xrightarrow{t=R-e,\ n=1}$ Spectacle ($P$) $\xrightarrow{t=e,\ n=1}$ Cornea ($C$) $\xrightarrow{t=h,\ n=n}$ Lens/Stop ($L + A_{\text{ach}}$) $\xrightarrow{t=b(E),\ n=n}$ Retina.
- **Entrance pupil targeting:** Because paraxial propagation from object (or infinity at angle $\alpha$) to the lens plane is strictly affine in initial slope $\theta_0$ (or incident height $y_{\text{spec}}$), two probe rays analytically solve exact initial ray parameters targeting $y_{\text{lens}} = +p/2, 0, -p/2$ (and any intermediate pupil samples) — **even at the corneal vergence singularity $v = e$**.
- **Invariants verified across all 28 fixtures:**
  - Marginal ray retinal spread $|y_{\text{top,ret}} - y_{\text{bot,ret}}|$ equals $p|1 - bV/n|$ to $< 10^{-17}\text{ m}$.
  - Two-meridian off-axis check ($E = 0$, $R = 0.25\text{ m}$, $A = 5.581895\text{ D}$, $m_T = -0.066673$): upper-right wingtip $(+20, +30)\text{ mm}$ maps to lower-left retina $(-1.3335, -2.0002)\text{ mm}$; lower-left beak $(-18, -12)\text{ mm}$ maps to upper-right retina $(+1.2001, +0.8001)\text{ mm}$ (viewed anterior $\to$ posterior).
  - **Shared two-layer state:** Both crane ($R = 0.25\text{ m}$) and courtyard tower ($R = \infty$) evaluate under the **same** achieved $(A_{\text{ach}}, p, E, P, e)$. Focused on crane ($A = 5.582\text{ D}$): crane blur $= 0$, tower blur $= 0.317843\text{ mm}$ ($\Delta z = -1.400\text{ mm}$). Focused on tower ($A = 0$): crane blur $= 0.317843\text{ mm}$ ($\Delta z = +1.642\text{ mm}$), tower blur $= 0$.

---

## 5. Independently Derived Benchmark Summary (`data/derived/optics-fixtures.json`)

All 28 coupled fixtures, 5 clear-range checks, 2-meridian inversion fixture, Discovery 5 matched pair, and 6 invalid-input rejection cases reside in machine-readable JSON at [`data/derived/optics-fixtures.json`](../data/derived/optics-fixtures.json). Key benchmarks ($p = 4\text{ mm}$ unless noted):

| ID | Case | $P$ (D) | $v$ (m) | $m$ | $Q$ (D) | $A_{\text{ach}}$ (D) | $\Delta z$ (mm) | Blur (mm) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| `BM-01` | $F=80\text{ cm}, \infty, e=0$ | $-1.25000$ | $-0.8000$ | n/a | $-1.25000$ | $0.000$ | $0.000$ | $0.000$ |
| `BM-02` | $F=50\text{ cm}, \infty, e=0$ | $-2.00000$ | $-0.5000$ | n/a | $-2.00000$ | $0.000$ | $0.000$ | $0.000$ |
| `BM-03` | $F=50\text{ cm}, \infty, e=12\text{ mm}$ | $-2.04918$ | $-0.4880$ | n/a | $-2.00000$ | $0.000$ | $0.000$ | $0.000$ |
| `BM-04` | $N=75\text{ cm}, R=25\text{ cm}, e=0$ | $+2.66667$ | $-0.7500$ | $+3.000$ | $-1.33333$ | $1.883$ | $0.000$ | $0.000$ |
| `BM-05` | $N=75\text{ cm}, R=25\text{ cm}, e=12\text{ mm}$ | $+2.84667$ | $-0.7380$ | $+3.101$ | $-1.33333$ | $1.883$ | $0.000$ | $0.000$ |
| `BM-06` | $N=50\text{ cm}, R=25\text{ cm}, e=0$ | $+2.00000$ | $-0.5000$ | $+2.000$ | $-2.00000$ | $2.816$ | $0.000$ | $0.000$ |
| `BM-07` | Trial $+2\text{ D}, R=25\text{ cm}, N=75\text{ cm}$ | $+2.00000$ | $-0.5000$ | $+2.000$ | $-2.00000$ | $1.883$ | $+0.256$ | $0.0531$ |
| `BM-08` | Trial $+3\text{ D}, R=25\text{ cm}, N=75\text{ cm}$ | $+3.00000$ | $-1.0000$ | $+4.000$ | $-1.00000$ | $1.414$ | $0.000$ | $0.000$ *(far limit $33.33\text{ cm}$)* |
| `BM-09` | Trial $+4\text{ D}, R=25\text{ cm}, e=0$ | $+4.00000$ | parallel | n/a | $0.00000$ | $0.000$ | $0.000$ | $0.000$ |
| `BM-10` | Trial $+5\text{ D}, R=25\text{ cm}, e=0$ | $+5.00000$ | $+1.0000$ | $-4.000$ | $+1.00000$ | $0.000$ | $-0.379$ | $0.0812$ |
| `BM-11` | $P=0, R=25\text{ cm}, E=0$ | $0.00000$ | $-0.2500$ | $+1.000$ | $-4.00000$ | $5.582$ | $0.000$ | $0.000$ |
| `BM-12a/b` | $E=-2\text{ D}, P=0$, relaxed ($50\text{ cm}$ / $\infty$) | $0.00000$ | $-0.50$ / $\parallel$ | $+1$ / n/a | $-2$ / $0$ | $0.000$ | $0$ / $-0.794$ | $0$ / $0.1670$ |
| `BM-13a/b` | $E=+2\text{ D}, P=0, \infty$ (auto / relaxed) | $0.00000$ | parallel | n/a | $0.00000$ | $2.866$ / $0$ | $0$ / $+0.746$ | $0$ / $0.1568$ |
| `BM-15` | Bifocal $E=-2\text{ D}, N_{\text{uncorr}}=25\text{ cm}$ | $0.00000$ | $-0.2500$ | $+1.000$ | $-4.00000$ | $2.766$ | $0.000$ | $0.000$ *($\text{ADD}=+2\text{ D}$)* |
| `BM-16a/b` | $E=-2\text{ D}, \infty$, $p=4\text{ mm} \to 2\text{ mm}$ | $0.00000$ | parallel | n/a | $0.00000$ | $0.000$ | $-0.794$ | $0.1670 \to 0.0835$ |
| `BP-04a/b` | Presbyope $E=0, A_{\text{max}}=1\text{ D}$ at $25\text{ cm}$ | $0$ / $+3.29374$ | $-0.25$ / $-1.416$ | $+1$ / $+5.66$ | $-4$ / $-0.706$ | $1.000$ | $+1.327$ / $0$ | $0.2609$ / $0$ |
| `ED-01` | Corneal singularity $v = e = 12\text{ mm}$ | $+87.53501$ | $+0.0120$ | $-0.050$ | singular | $0.000$ | n/a | $18.1330$ *(direct ray)* |
| `D5` | Same blur pair at $25\text{ cm}$: Hyp ($E=+2, A_{\text{max}}=4$) vs Presb ($E=0, A_{\text{max}}=1.3081$) | $0.00000$ | $-0.2500$ | $+1.000$ | $-4.00000$ | $4.000$ / $1.308$ | $+1.184$ / $+1.232$ | **$0.2434$ vs $0.2434$** *(identical!)* |

---

## 6. Class XII Refraction Bench and Optional Extensions

- **Snell's law:** $n_1 \sin\theta_1 = n_2 \sin\theta_2$ with local surface normal and total internal reflection guard when $(n_1/n_2)\sin\theta_1 > 1$.
- **Single spherical refracting surface:** $F = (n_2 - n_1)/r$. Example corneal front surface ($r \approx 7.8\text{ mm}$, $n_{\text{cornea}} \approx 1.376$): in air ($n_1=1.000$), $F \approx +48.2\text{ D}$; underwater ($n_1=1.333$), $F \approx +5.5\text{ D}$ (massive hyperopic defocus); a flat air swim mask restores an air–cornea interface (explicitly simplified scene omitting magnification/distortion at mask–water flat interface).
- **Thin lensmaker's equation in air:** $P = (n - 1)\left(\frac{1}{R_1} - \frac{1}{R_2}\right)$.
- **Two thin lenses in air:** In contact ($t = 0$): $P_{\text{eq}} = P_1 + P_2$. Separated by distance $t$: $P_{\text{eq}} = P_1 + P_2 - t P_1 P_2$ (compute image positions via principal planes or sequential ray trace).
- **Separate wave-optics diffraction extension:** First dark ring angular radius $\theta_{\text{diff}} = 1.22\lambda / D$ (rad) for circular aperture diameter $D$. Strictly separate from geometric blur $d_{\text{blur}}$; never add linearly to paraxial blur.

---

## 7. Spectral Response, Adaptation, and CVD Transform (Phase 3 Kernel)

- **Narrowband receptor drive ($400\text{–}700\text{ nm}$, energy basis):**
  $$Q_i(\lambda) = I \cdot \left(\frac{p}{p_{\text{ref}}}\right)^2 \cdot s_i(\lambda), \quad i \in \{L, M, S, \text{rod-proxy } V'\}$$
  For broadband spectra integrate $\sum S(\lambda) s_i(\lambda)\Delta\lambda$ and apply $(p/p_{\text{ref}})^2$ **once**. Return `null`/unavailable for $S$ above $615\text{ nm}$.
- **Illustrative response magnitude (explicitly labelled pedagogical model):**
  $$R_i = \frac{Q_i}{Q_i + H_i(t)}$$
  where half-saturation constant $H_i(t) > 0$ increases in bright light (bleaching/light adaptation) and decreases in darkness (dark adaptation) with faster cone exponential time constant ($\tau_{\text{cone}} \approx 2\text{ min}$) and slower rod recovery ($\tau_{\text{rod}} \approx 9\text{ min}$, generating a ~9–10 min rod–cone break and ~35 min full dark recovery on an accelerated display clock). Display local incremental contrast sensitivity $\propto Q_i H_i / (Q_i + H_i)^2$ separately from $R_i$ so rod saturation in bright light clearly conveys low incremental contrast.
- **Color Vision Deficiency (Machado 2009):** Linearize sRGB via IEC 61966-2-1, multiply by precomputed $3 \times 3$ matrix (interpolating linearly between adjacent `0.1`-step matrices in `data/derived/cvd-machado-fixtures.json`), clamp linear channels to $[0,1]$, re-encode sRGB.
