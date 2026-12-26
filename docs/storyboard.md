# Pedagogical Storyboard and Interactive Lesson Specification

**Core Guiding Question:** *Where do the rays entering the eye appear to come from?*

Oculis Atelier V3 organizes six interactive acts, a signed spectacle & refraction laboratory, six replayable challenges, and five discoveries around a single unifying optical principle: **spectacles do not alter the eyeball; they shift the apparent source (virtual image) of incoming light into the eye's clear focusing range.**

---

## 1. Launch Sequence and Entry Routes

- **Opening Shot (First Paint, `0–18%`):** Pure `#000000` dark theatre. The warm hazel right iris (`01 iris.png` / procedural pupil & subtle corneal specular) fills the right half of the frame while quiet matte ivory (`#FAF5EC`) Fraunces typography on the left asks **"What do your glasses change?"** followed by *"Can you keep the crane and tower sharp together?"*
- **Two Immediate First-Paint Entries (Zero Scroll Lock, Zero Autoplay Audio):**
  1. **Follow the light** (~6-minute guided route, skippable, native scroll or explicit Next/Prev step buttons feeding one progress value, state preserved across views).
  2. **Open the lab** (one-action jump straight to the Spectacle Bench, usable immediately on a classroom projector).
- **Direct Interactive Hook:** Tapping/selecting either the vermilion origami crane ($R = 25\text{ cm}$) or the distant courtyard clock tower ($R = \infty$) immediately evaluates **both** scene layers under the **same** achieved ocular accommodation $A_{\text{ach}}$ (`0.000 mm` blur on focused subject, `0.318 mm` blur on the other at $p = 4\text{ mm}$). Clicking **"Why is it blurred?"** aligns three synchronized views of that exact instant:
  1. **Signed external construction** (object, spectacle lens, dashed virtual back-projection, matte-gold apparent source, signed ruler).
  2. **Optical section of the eye** (magnified schematic separated by a visible scale break, showing ciliary ring, lens profile, physical rays terminating at the retina, and dotted extrapolation only when focus lies behind the retina).
  3. **Retinal irradiance vs. conceptual perception** (real inverted retinal spread vs. explicitly labelled conceptual perception report — never a sharp mini-image at the wrong location and never a cartoon brain rotating a screen).

---

## 2. Six-Act Guided Route and Exploded Choreography

| Act & Scroll Band | Visitor Action | Prediction Prompt | Observable Consequence | Why Explanation (Plain First) | Model Limit & Fallback |
|---|---|---|---|---|---|
| **Act 1 · The Opening (`0–18% → 36%`)** | Adjust brightness, lock pupil diameter (`2–7 mm`), orbit and section the 3D right globe. | *"If the opening grows wider, does the focus point move?"* | Iris aperture expands/contracts while lens power stays fixed; limbus aligns to procedural globe and orbits to superior right-eye section. | *"The opening grew. More light entered. Focus stayed fixed."* Introduces **iris** (muscular ring) vs **pupil** (empty opening). | Decouples near-triad miosis intentionally for teaching; omits diffraction/aberrations. Low-power: static `01`/`02` plates + Canvas aperture. |
| **Act 2 · Find Focus (`36–58%`)** | Switch focus between crane (`25 cm`), `50 cm`, `2 m`, and tower (`∞`). Freeze accommodation and scrub distance. Also inspect the **Exploded View** (`EXPLODED.md`). | *"Can one fixed lens keep both the crane and tower sharp at once?"* | Ciliary ring narrows, zonular tension relaxes, lens rounds (`A` climbs `0 → 5.582 D`), rays converge on retina while tower blurs (`0.318 mm`). | Cornea provides fixed base power (`43 D`); crystalline lens varies power (`19 D + A`) to keep the image on the fixed retina (`b = 19.019 mm`). | Paraxial two-plane design fixture; `EXPLODED.md` schematic disassembly explicitly separated from accommodation. |
| **Act 3 · Repair the Focus (Core Lab Entry)** | Select a model eye or enter user values (`F`, `N`, `R`, `P`, `e`), predict lens sign, place lens, step through Reveal (`Predict → Lens → Back-project → Apparent source → Eye → Freeze/Compare`). | *"Will a diverging (−) or converging (+) lens move the apparent source into the clear range?"* | Apparent source slides along signed ruler to `F` or `N`; focus meets retina; toggle **Compare** with lens removed. | Myopia needs diverging (`−`) lens to bring `∞` closer to `F`; receded near point needs converging (`+`) lens to push `R` back to `N`. | Ideal spherical thin lens; partial data (`F` or `N` alone) leaves undetermined eye state explicitly labelled; no clinical advice. |
| **Act 4 · The Receiving Surface (`58–75% → 91%`)** | Trace numbered wingtip (`1`) and beak (`2`) through vertical then horizontal meridian; enter posterior wall (`scale-break` caption); cut to `15 fundus.png` and `16 retinal-detail.png` → live procedural retinal layers; toggle **Show relative response**. | *"Where does an upper-right wingtip land on the retina?"* | Marker `1` lands lower-left (`1′`); light traverses ganglion/bipolar layers to reach outer segments against RPE; outer segments hyperpolarize & reduce glutamate release; ON bipolars depolarize, OFF bipolars hyperpolarize, RGCs spike. | Two transverse optical meridians invert the real irradiance pattern 180°. False-colour overlay stays OFF until user toggle and always displays **"False colour · cells do not emit light."** | Simplified cone circuit; explicitly discloses omitted rod → rod-bipolar → AII amacrine relays; never animate glow on `16 retinal-detail.png`. |
| **Act 5 · The Last Colour** | Sweep narrowband probe (`400–700 nm`) at fixed radiant energy, lower illumination (`photopic → mesopic → scotopic`), scrub accelerated dark/light adaptation timeline (`0–40 min` accelerated). | *"If blue-green (`510 nm`) and red (`630 nm`) match in daylight, which looks brighter at dusk?"* | Numeric CIE S/M/L and rod-proxy ($V'$) traces update (`S` marked unavailable `>615 nm`); `510 nm` gains `157.5×` relative scotopic luminance; rod sensitivity recovers slowly after ~9–10 min rod–cone break; bright-light rod saturation displays low incremental contrast cue. | Cones peak at `555 nm` ($V$); rods peak at `507 nm` ($V'$) and dominate in dim light, reducing colour discrimination while boosting blue-green relative brightness (never claim rods "see blue"). | CIE 2° LMS vs peripheral rod proxy distinction explicitly stated; courtyard RGB preview labelled illustrative approximation; no pixel-to-wavelength inversion. |
| **Act 6 · What Reaches the Brain (`91–100%`)** | Toggle left/right visual field markers through paired eyes (`05_visual-hemifields.svg` logic), compare Machado 2009 CVD presets (`Normal`, `Protanopia`, `Deuteranopia`, optional `Tritanopia` + severity), explore **20-second reversible object-to-cortex trace** (explanatory time only). | *"Which hemisphere receives objects on your left?"* | Nasal fibres cross at optic chiasm; temporal fibres stay ipsilateral; left hemifield routes to right optic tract → right LGN → right V1. | Cortex interprets retinotopic neural patterns and spatial cues; no internal 180° screen exists. | CVD simulation operates in linear sRGB as one perceptual approximation; UI controls remain unshifted. |

### Exploded View Sequence (`EXPLODED.md`, Accessible From Act 2)
1. Start assembled with procedural 3D globe matching `05 globe.png`, optical axis pinned; offer **Explode**, **Reassemble**, **Step**, slider, and direct 8-part list.
2. Release Cornea (`07`) → Iris (`08`, open transparent pupil); fade aqueous volume in assembled section.
3. Reveal Ciliary body & zonules (`09`) with Crystalline lens (`10` procedural translucent mesh proxy) seated together first; allow schematic separation with explicit *"Schematic disassembly — not accommodation"* note.
4. Show vitreous volume, fade it, then separate Retina (`11` procedural cup proxy) → Choroid (`12`) → Sclera (`13`) inner-to-outer; reveal Optic nerve (`14`) at the nasal disc exit with note that coats are normally attached.
5. Click posterior wall for explicit editorial cut to Fundus (`15`) → Retinal section (`16`) → live procedural cells. Free orbit disables automatically while showing 2D cutouts and returns to 3D meshes before rotating.

---

## 3. Spectacle Bench, Refraction Bench, and Three Depth Modes

### Live Inputs, Bounds, Keyboard Paths, and Reset
Every numeric input accepts **cm**, **m**, or **signed dioptres (D)** with unit badges, keyboard typing, slider (`ArrowLeft/Right` coarse, `Shift+Arrow` or stepper `±0.25 D` / `±1 cm` fine), explicit **Infinity (`∞`)** toggle, and **`0 D` (No lens)** reset button. Invalid or conflicting inputs (`R ≤ 0`, `R ≤ e`, `E = 0` with finite `F`, negative amplitude `E + 1/N < 0`, positive `E` forced into real `F`) preserve the **last valid diagram** alongside an inline non-blocking warning explaining the conflict. **Reset** deterministically restores default scene, focus, pupil (`4 mm`), adaptation clock (`t = 0`), and comparison state.

| Lab Mode | Live Inputs | Calculated Readouts | Reveal Steps (No Timed Transitions) | Model Limits Disclosed |
|---|---|---|---|---|
| **Distance** | Far point $F$ (`cm`/`m`), Target (`∞` or finite $R$), Vertex $e$ (`0` default or `12 mm`), Optional $E$/preset | Lens type (diverging/none), signed $P$ (D), $f$ (m), virtual image $v$ (m), apparent distance $e-v$, residual defocus (if eye known) | 1. Predict sign → 2. Place lens → 3. Back-project outgoing rays → 4. Mark apparent source at $F$ → 5. Trace into eye → 6. Freeze & Compare uncorrected | $F$ alone fixes $E = -1/F$ but leaves $N$ and $A_{\max}$ undetermined; hyperopia cannot enter the real $F$ field. |
| **Reading** | Near point $N$ (`cm`/`m`), $N$-type toggle (**Uncorrected** default vs **Through distance glasses**), Reading distance $R$, Vertex $e$, Optional $E$ or Distance Power $P_{\text{dist}}$ | Lens type, boundary power $P$, focal length $f$, virtual image $v$, magnification $m$, near $\text{ADD}$ (if $P_{\text{dist}}$ known), clear-range check ($R_{\text{near}}, R_{\text{far}}$) | Same 6 user-paced steps + **Clear-Range Bar** showing that extra plus shrinks far clarity (`BM-08` $+3\text{ D}$ cuts far limit to `33.3 cm`) | $N$ alone cannot diagnose hyperopia vs presbyopia; internal eye marked `'undetermined'` unless $E$ or preset chosen; equality flagged as zero-reserve boundary. |
| **Free Bench** | Trial power $P$ (`−10` to `+10 D` slider, typed decimals unrestricted with range note), Working distance $R$ (`cm`/`m`/`∞`), Vertex $e$, Eye preset (`Emmetrope`, `Myope −2 D`, `Hyperope +2 D`, `Presbyope A_max=1 D`, `Bifocal E=−2 D`, or `Isolated Lens Only`), Pupil $p$ (`2–7 mm`), Accommodation (`Auto` / `Manual Freeze`) | Outgoing class (`diverging`, `parallel`, `converging`), $v$, $m$, crossing relation (`before cornea`, `singularity`, `intercepted by eye`), $Q$, external demand vs lens-plane $A$, $\Delta z$, retinal blur diameter, clear interval | Includes **Isolated Lens Screen Test** (removes eye to demonstrate that a virtual image cannot be caught on a screen while a real focus at $+5\text{ D}$ can be caught at $+1.00\text{ m}$). | Disables singular vergence readout at $v = e$ with descriptive explanation and falls back to direct ray heights; never silently rounds or clamps exact rational answers. |
| **Class XII Refraction Bench** *(separate tab)* | Refractive indices $n_1, n_2$, radius $r$, surface radii $R_1, R_2$, lens separation $t$, Water vs Air Mask preset | Snell angle $\theta_2$ (with TIR guard), single-surface $F = (n_2-n_1)/r$, lensmaker $P$, equivalent $P_{\text{eq}} = P_1 + P_2 - t P_1 P_2$ | Step through local surface normal, corneal power drop underwater (`48.2 D → 5.5 D`), and flat air-mask restoration | Explicitly simplified water-mask scene (omits water–glass magnification); principal planes or sequential rays used for positions. |
| **Optional Extensions** *(unlock after focus)* | Magnifier vs reading lens toggle; Aperture diameter $D$ + wavelength $\lambda$ wave-diffraction toggle | Linear size vs angular magnification; geometric blur vs circular diffraction angle $1.22\lambda/D$ | Side-by-side comparison separating geometric ray optics from wave diffraction | Explicitly marked optional enrichment; geometric blur and diffraction are never naively added. |

### Three Depth Modes (Shared Student State)
1. **Concept (Class X):** Everyday language, lens sign/type, virtual apparent source, qualitative focus & clear-range status.
2. **Graph (Class XI Bridge):** Live plot of $1/R$ ($\text{m}^{-1}$) vs external demand, slope readout, cm vs m conversion audit, exact rational vs rounded `0.25 D` step error, and clear-interval sweep showing why equal cm steps give unequal dioptre steps.
3. **Derivation (Class XII):** Full signed substitution ($u = -(R-e)$, $P = 1/v - 1/u$, $Q = B/(1-eB)$, $W(x)$ cornea-to-lens transfer, internal vs external accommodation units).

---

## 4. Six Testable, Replayable Challenges

**Mode Rule:** Free exploration is always ungated. **Challenge Mode** gates the worked solution behind a learner prediction using the live numeric state, then provides signed steps, units, and misconception-specific feedback:

| # | Challenge | Task & Live Values | Prediction Gate | Misconception-Specific Feedback |
|---|---|---|---|---|
| **1** | **Predict the Sign** | Given a defective eye (`F = 80 cm` or `N = 75 cm`, randomized valid variants), choose Diverging (`−`), Converging (`+`), or Zero (`0 D`). | Must select sign before lens placement unlocks. | Catches *"plus fixes far blur"* (shows `+` moves focus further in front of retina) and *"minus magnifies near text."* |
| **2** | **Find the Power** | Compute exact signed power $P$ (D) for `F = 50 cm` (`e = 0` or `12 mm`) or `N = 75 cm, R = 25 cm` (`+8/3 D` / `+2.847 D`). | Numeric + sign entry (`±0.05 D` tolerance or exact fraction). | Catches **cm-with-dioptre mixing** (off by $100\times$), **missing sign** (`+2 D` vs `-2 D`), and **forgetting vertex offset $e$**. |
| **3** | **Locate the Virtual Image** | Given trial power (`+2 D`, `+3 D`, `+4 D`, `+5 D`) at `R = 25 cm`, place/type the apparent source `v` or tag `Parallel` / `Intercepted real focus`. | Must place marker or select class (`Parallel` / `Real`). | Catches believing `+4 D` gives a finite virtual image, or believing `+5 D` still makes an upright virtual image. |
| **4** | **Estimate the Far Point** | Given an unlabeled myopic blur and trial power slider, find the minimum negative power restoring relaxed infinity focus and infer `F` (and note why `N` remains undetermined). | Enter inferred `F` (cm) + check *"Is near point determined?"* | Catches **over-minusing** (eye accommodates to mask excess minus!) and assuming `F` determines `N`. |
| **5** | **Near ADD vs. Total Power** | Bifocal scenario (`E = −2 D`, `N_uncorr = 25 cm` or `N_corr = 50 cm` at `R = 25 cm`): distinguish distance power (`−2 D`), total near power (`0 D`), and incremental `ADD` (`+2 D`). | Enter both Total Near Power and `ADD`. | Catches **subtracting distance power twice** when `N` was measured through distance glasses, or confusing `ADD = +2 D` with `P_near = +2 D`. |
| **6** | **Identify the Retinal Quadrant** | Crane wingtip `1` placed in a named object quadrant (e.g., upper-right); predict retinal quadrant under the stated **anterior → posterior** viewing convention. | Select retinal quadrant (`UL / UR / LL / LR`). | Catches **single-axis inversion only** (vertical flip without horizontal flip) and **viewpoint-from-behind confusion**. |

---

## 5. Five Discoveries (Visible Route in Experiments)

1. **The Vanishing Bead (Blind Spot):** Right eye open / left comfortably covered (reversible); fixate cross, move bead rightward (keyboard arrows + slider + size/spacing controls + optional line through bead for perceptual filling-in). Bead **remains drawn continuously** throughout (never artificially hidden). Paired schematic shows the ~15° nasal disc → ~15° temporal field projection. No timed disappearance or clinical score.
2. **The Tiny Aperture (Depth of Field vs. Light):** Lock a slightly defocused eye (e.g., `E = −2 D`, `A = 0`, `∞`) and narrow pupil `4 mm → 2 mm` side-by-side against normal aperture: geometric blur halves (`0.167 → 0.084 mm`) while retinal illuminance drops to one quarter (`(2/4)² = 0.25`). Discloses diffraction is omitted (`1.22λ/D` available in separate extension).
3. **The Missing Star (Foveal vs. Peripheral Sampling):** Simulated dark-adapted retina with keyboard-operable **model fixation offset** (explicitly labelled a model, not webcam gaze tracking): direct foveal fixation places a faint dim star on the rod-free cone-dense foveola (`0.35 mm`), whereas slight eccentric fixation shifts it onto the rod-rich parafovea (`~15°` ring), increasing rod-proxy detection.
4. **The Twilight Race (Purkinje Shift):** Equalize `510 nm` and `630 nm` patches by photopic weighting ($E_{630}/E_{510} = 1.898$), hold radiant energy fixed, and lower illumination. Displays numeric symbols & values showing `510 nm` rises to **`157.5×`** the scotopic luminance of `630 nm` as colour discrimination fades (explicitly avoiding *"rods see blue"*).
5. **Same Blur, Different Cause (Hyperopia vs. Presbyopia):** Start at `R = 25 cm` comparing two eyes with **identical `0.243 mm` residual blur** (Hyperope `E = +2 D, A_max = 4.0 D` vs Presbyope `E = 0 D, A_max = 1.308 D`). Pull target to `∞` with accommodation **locked at `A = 0`**: Presbyope snaps sharp (`0.000 mm`) while Hyperope stays blurred (`0.157 mm`, focus `+0.746 mm` behind retina). Then unlock **Auto** accommodation to reveal how the hyperope masks `+2 D` by consuming `2.866 D` of lens reserve (leaving only `1.134 D`).

---

## 6. Teacher / Projector Mode

- Single-click toggle in top chrome (keyboard shortcut + accessible button).
- Large-type single optical readout (`tabular-nums`), high-contrast lines (`≥ 4.5:1` text, `≥ 3:1` graphics), direct **Compare A/B**, **Freeze**, **Undo**, **Replay**, **Step Reveal**, and **Reset**.
- Zero timed transitions; instructor advances every optical construction step manually.
