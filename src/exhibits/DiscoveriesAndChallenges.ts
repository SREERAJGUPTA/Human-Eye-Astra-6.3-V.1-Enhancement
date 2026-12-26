/**
 * Six Replayable Physics Challenges & Five Built-In Discoveries (`src/exhibits/DiscoveriesAndChallenges.ts`).
 *
 * Strictly enforces PHYSICS.md & Oculis-Blueprint.md §05–§06:
 * - Prediction gating applies ONLY inside Challenge mode (never blocks Free Bench).
 * - All 5 Discoveries live openly inside Experiments (zero hidden Easter-egg gating):
 *   1. Vanishing Bead (Physiological Blind Spot): left/right eye reversible, bead drawn CONTINUOUSLY
 *      (never hidden by code), adjustable size/spacing, continuous line filling-in toggle, disc diagram.
 *   2. Tiny Aperture (Pinhole): side-by-side 4 mm vs 2 mm locked defocused eye (0.5x blur, 0.25x light)
 *      plus wave diffraction limit disclosure.
 *   3. Missing Star (Averted Vision): keyboard-operable model fixation offset (0 deg foveola vs 10 deg parafovea),
 *      explicitly stating no webcam or eye tracking is used.
 *   4. Twilight Race (Purkinje 510 nm vs 630 nm): exact CIE V / V' math (157.5x scotopic shift) with non-colour symbols.
 *   5. Same Blur, Different Cause: exact matched 0.243 mm blur at 25 cm (Hyperope E=+2, Amax=4 vs Presbyope E=0, Amax=1.3081),
 *      pull to infinity locked A=0 to separate, then unlock Auto to show accommodation masking.
 */

import {
  EYE_PRESETS,
  computeTwilightRace,
  evaluateCoupledEye,
  wavelengthToApproxSrgb,
  type IlluminationRegime,
} from '../science/index.js';
import { store } from '../core/state.js';

export interface ChallengeItem {
  readonly id: string;
  readonly title: string;
  readonly prompt: string;
  readonly choices: readonly { id: string; label: string }[];
  readonly correctId: string;
  readonly explanation: string;
  readonly misconceptionHint: string;
  readonly applyToBench: () => void;
}

export const CHALLENGES: readonly ChallengeItem[] = [
  {
    id: 'c1-sign',
    title: 'Predict the lens sign',
    prompt:
      'A myopic eye has an uncorrected far point at 50 cm and wants to view a distant clock tower at infinity. Which spectacle lens moves the apparent source from infinity to 50 cm in front of the eye?',
    choices: [
      { id: 'diverging', label: 'Diverging lens (negative power, P < 0)' },
      { id: 'converging', label: 'Converging lens (positive power, P > 0)' },
      { id: 'zero', label: 'Flat glass (0 D) plus more accommodation' },
    ],
    correctId: 'diverging',
    explanation:
      'Parallel light from infinity (1/u = 0) must diverge after the lens as if coming from v = -0.50 m. Using 1/v - 1/u = P gives P = 1/(-0.50) - 0 = -2.00 D (diverging). Accommodation can only add positive power, so it cannot reduce myopia.',
    misconceptionHint:
      'Check the sign of 1/v: the virtual image sits in front of the eye at v = -0.50 m, so 1/v is negative. A converging lens would focus parallel rays in front of the retina even earlier.',
    applyToBench: () => {
      store.dispatch({ type: 'SOLVE_DISTANCE_FROM_FAR_POINT', F_m: 0.5, R_m: 'infinity' });
      store.dispatch({ type: 'SET_PATCH', patch: { compareUncorrected: true, rayStep: 10 } });
    },
  },
  {
    id: 'c2-power',
    title: 'Find the exact power',
    prompt:
      'A hyperopic or presbyopic eye has an uncorrected near point at 100 cm (1.00 m) and wants to read clearly at 25 cm (0.25 m) with thin-lens contact (e = 0). What spectacle power is required?',
    choices: [
      { id: 'p-3', label: '-3.00 D' },
      { id: 'p+3', label: '+3.00 D' },
      { id: 'p+4', label: '+4.00 D' },
    ],
    correctId: 'p+3',
    explanation:
      'With u = -0.25 m and v = -1.00 m, thin-lens Cartesian substitution gives P = 1/(-1.00) - 1/(-0.25) = -1.00 + 4.00 = +3.00 D (converging).',
    misconceptionHint:
      'Remember both u = -0.25 m and v = -1.00 m sit on the object side (negative). Subtracting 1/u adds +4.00 D, and adding 1/v = -1.00 D leaves +3.00 D.',
    applyToBench: () => {
      store.dispatch({ type: 'SET_PATCH', patch: { vertexDistance_m: 0, nearPointBasis: 'uncorrected' } });
      store.dispatch({ type: 'SOLVE_READING_FROM_NEAR_POINT', N_m: 1.0, R_m: 0.25 });
    },
  },
  {
    id: 'c3-virtual',
    title: 'Locate the virtual image',
    prompt:
      'A page sits 25 cm in front of a +2.67 D reading lens (e = 0). Where does the virtual apparent source form for the eye behind the lens?',
    choices: [
      { id: 'farther', label: '75 cm in front of the lens (farther away, erect, virtual)' },
      { id: 'closer', label: '15 cm in front of the lens (closer, reduced, virtual)' },
      { id: 'behind', label: '75 cm behind the lens (real, inverted)' },
    ],
    correctId: 'farther',
    explanation:
      '1/v = P + 1/u = +2.6667 + (-4.00) = -1.3333 D, so v = -0.75 m. Because the object lies inside the focal length (f = +37.5 cm), the lens forms an erect virtual image farther out at 75 cm where the eye can accommodate comfortably.',
    misconceptionHint:
      'A converging reading lens held closer than its focal length never projects a real image on the retina by itself; it reduces ray divergence so rays appear to come from farther back on the object side.',
    applyToBench: () => {
      store.dispatch({ type: 'SET_PATCH', patch: { vertexDistance_m: 0, nearPointBasis: 'uncorrected' } });
      store.dispatch({ type: 'SOLVE_READING_FROM_NEAR_POINT', N_m: 0.75, R_m: 0.25 });
    },
  },
  {
    id: 'c4-farpoint',
    title: 'Estimate the far point and check what is unknown',
    prompt:
      'A student wears a -2.50 D distance lens (e = 0) that restores clear vision at infinity. What can we determine from this single number alone?',
    choices: [
      { id: 'f40-n-unknown', label: 'Far point F = 40 cm; near point N remains undetermined without accommodation capacity' },
      { id: 'f40-n25', label: 'Far point F = 40 cm and near point N must equal 25 cm' },
      { id: 'f250-n-unknown', label: 'Far point F = 250 cm; near point N is undetermined' },
    ],
    correctId: 'f40-n-unknown',
    explanation:
      'From P = -1/F, F = -1/(-2.50) = 0.40 m (40 cm). However, the near point N depends on the eye\'s internal accommodation reserve A_max, which is never specified by a distance prescription alone.',
    misconceptionHint:
      'F = 1 / |P| in metres, not centimetres. Also remember: a young myope and an older myope can share the exact same -2.50 D distance lens while having very different near points.',
    applyToBench: () => {
      store.dispatch({ type: 'SOLVE_DISTANCE_FROM_FAR_POINT', F_m: 0.4, R_m: 'infinity' });
    },
  },
  {
    id: 'c5-add',
    title: 'Compare near ADD vs total reading power',
    prompt:
      'A person wears -2.00 D distance glasses. Through those distance glasses, their closest sharp focus is 50 cm. To read at 25 cm (e = 0), what are their near ADD and total reading lens power?',
    choices: [
      { id: 'add2-total0', label: 'ADD = +2.00 D, total reading power = 0.00 D (taking glasses off works!)' },
      { id: 'add2-total2', label: 'ADD = +2.00 D, total reading power = +2.00 D' },
      { id: 'add4-total2', label: 'ADD = +4.00 D, total reading power = +2.00 D' },
    ],
    correctId: 'add2-total0',
    explanation:
      'Through distance glasses, the eye lacks 1/0.25 - 1/0.50 = +2.00 D at near, so ADD = +2.00 D. Adding ADD to the -2.00 D distance prescription yields P_near = -2.00 + 2.00 = 0.00 D. That is why a -2.00 D myope with mild presbyopia can often read at 25 cm simply by removing their distance glasses.',
    misconceptionHint:
      'Do not confuse the incremental near ADD (+2.00 D relative to the distance glasses) with the total spectacle lens power P_near = P_dist + ADD.',
    applyToBench: () => {
      store.dispatch({
        type: 'SET_PATCH',
        patch: {
          vertexDistance_m: 0,
          nearPointBasis: 'distance_corrected',
          distancePowerForAdd_D: -2.0,
        },
      });
      store.dispatch({ type: 'SOLVE_READING_FROM_NEAR_POINT', N_m: 0.5, R_m: 0.25 });
    },
  },
  {
    id: 'c6-quadrant',
    title: 'Identify the inverted retinal quadrant',
    prompt:
      'On the origami crane in front of you, wingtip marker 1 sits upper-right and beak marker 2 sits lower-left. Where do those two points land on the retina?',
    choices: [
      { id: 'inv180', label: 'Wingtip 1 lands lower-left; beak 2 lands upper-right (180-degree rotation)' },
      { id: 'vflip', label: 'Wingtip 1 lands lower-right; beak 2 lands upper-left (vertical flip only)' },
      { id: 'upright', label: 'Wingtip 1 stays upper-right; beak 2 stays lower-left' },
    ],
    correctId: 'inv180',
    explanation:
      'Chief rays pass straight through the optical centre in BOTH vertical and horizontal meridians, inverting up-down and left-right together (a full 180-degree rotation on the retina). The visual cortex maps these signals directly rather than flipping an internal picture back.',
    misconceptionHint:
      'A spherical ocular lens inverts both top-to-bottom AND left-to-right simultaneously, not just vertically.',
    applyToBench: () => {
      store.dispatch({ type: 'SET_PATCH', patch: { showWhyAligned: true, primaryTarget: 'near' } });
    },
  },
];

// ============================================================================
// Interactive Discoveries Controller (all 5 visible in Experiments)
// ============================================================================

export class DiscoveriesController {
  private container: HTMLElement;
  private blindEye: 'right' | 'left' = 'right';
  private blindSpacing = 0.54; // 0.30..0.78 of strip width
  private blindBeadSize = 14;
  private blindContinuousLine = false;

  private pinholeDiaMm = 2.0;
  private starFixationDeg = 0; // 0 = direct foveola, 12 = averted parafoveal vision
  private twilightRegime: IlluminationRegime = 'photopic';

  private causeDistance: 'near' | 'infinity' = 'near';
  private causeAutoAccomm = false;

  // Challenge progress state (prediction-gated ONLY inside Challenge mode)
  private activeChallengeIdx = 0;
  private selectedAnswers = new Map<string, string>();
  private revealedChallenges = new Set<string>();

  constructor(container: HTMLElement) {
    this.container = container;
    this.bindEvents();
  }

  render(): void {
    const ch = CHALLENGES[this.activeChallengeIdx];
    const picked = this.selectedAnswers.get(ch.id) ?? null;
    const isRevealed = this.revealedChallenges.has(ch.id);
    const isCorrect = picked === ch.correctId;

    // Discovery 2: Tiny Aperture live physics
    const ref4 = evaluateCoupledEye({
      R_m: 'infinity',
      P_D: 0,
      eye: EYE_PRESETS.myope2D,
      mode: 'manual',
      manualA_D: 0,
      pupil_m: 0.004,
    });
    const testP = evaluateCoupledEye({
      R_m: 'infinity',
      P_D: 0,
      eye: EYE_PRESETS.myope2D,
      mode: 'manual',
      manualA_D: 0,
      pupil_m: this.pinholeDiaMm / 1000,
    });
    const blur4Mm = ref4.ok && ref4.value.blurDiameter_m ? ref4.value.blurDiameter_m * 1000 : 0.318;
    const blurTestMm = testP.ok && testP.value.blurDiameter_m ? testP.value.blurDiameter_m * 1000 : 0.159;
    const blurRatio = blurTestMm / blur4Mm;
    const fluxRatio = (this.pinholeDiaMm / 4) ** 2;

    // Discovery 4: Twilight Race live CIE math
    const photopicW =
      this.twilightRegime === 'photopic' ? 1.0 : this.twilightRegime === 'mesopic' ? 0.5 : 0.0;
    const race = computeTwilightRace(510, 630, photopicW);
    const [rA, gA, bA] = wavelengthToApproxSrgb(510);
    const [rB, gB, bB] = wavelengthToApproxSrgb(630);
    // Display luminance scaling showing equal brightness in photopic vs 510 nm winning dramatically in scotopic
    const lumA = this.twilightRegime === 'photopic' ? 0.78 : this.twilightRegime === 'mesopic' ? 0.66 : 0.58;
    const lumB =
      this.twilightRegime === 'photopic'
        ? 0.78
        : this.twilightRegime === 'mesopic'
          ? 0.24
          : 0.06;
    const patchAColor =
      this.twilightRegime === 'scotopic'
        ? `rgb(${Math.round(lumA * 210)}, ${Math.round(lumA * 222)}, ${Math.round(lumA * 232)})`
        : `rgb(${Math.round(rA * 255 * lumA)}, ${Math.round(gA * 255 * lumA)}, ${Math.round(bA * 255 * lumA)})`;
    const patchBColor =
      this.twilightRegime === 'scotopic'
        ? `rgb(${Math.round(lumB * 210)}, ${Math.round(lumB * 222)}, ${Math.round(lumB * 232)})`
        : `rgb(${Math.round(rB * 255 * lumB)}, ${Math.round(gB * 255 * lumB)}, ${Math.round(bB * 255 * lumB)})`;

    // Discovery 5: Same Blur Different Cause live physics
    const targetR: number | 'infinity' = this.causeDistance === 'near' ? 0.25 : 'infinity';
    const mode = this.causeDistance === 'near' ? 'auto' : this.causeAutoAccomm ? 'auto' : 'manual';
    const hypRes = evaluateCoupledEye({
      R_m: targetR,
      P_D: 0,
      eye: EYE_PRESETS.discovery5Hyperope,
      mode,
      manualA_D: 0,
      pupil_m: 0.004,
    });
    const presRes = evaluateCoupledEye({
      R_m: targetR,
      P_D: 0,
      eye: EYE_PRESETS.discovery5Presbyope,
      mode,
      manualA_D: 0,
      pupil_m: 0.004,
    });
    const hypBlur = hypRes.ok && hypRes.value.blurDiameter_m !== null ? hypRes.value.blurDiameter_m * 1000 : 0;
    const presBlur = presRes.ok && presRes.value.blurDiameter_m !== null ? presRes.value.blurDiameter_m * 1000 : 0;
    const hypA = hypRes.ok && hypRes.value.A_lens_achieved_D !== null ? hypRes.value.A_lens_achieved_D : 0;
    const presA = presRes.ok && presRes.value.A_lens_achieved_D !== null ? presRes.value.A_lens_achieved_D : 0;

    // Discovery 3: Missing Star foveola vs parafovea physics
    // Rod-free foveola covers ~0..1.5 deg eccentricity; rod density rises steeply beyond 2.5 deg, peaking ~10-20 deg.
    const ecc = Math.abs(this.starFixationDeg);
    const rodSensitivity =
      ecc < 1.2 ? 0.0 : Math.min(1, Math.pow((ecc - 1.2) / 8.0, 0.72));
    const starVisibleOpacity = 0.05 + rodSensitivity * 0.88;

    this.container.innerHTML = `
      <div class="challenges-block">
        <div class="section-subhead">
          <h3>Predict before you reveal</h3>
          <p class="muted-copy">Test your optical reasoning across six replayable scenarios. Prediction locks apply only inside these challenges; the main Optical Bench always stays free to explore.</p>
        </div>

        <div class="challenge-tabs" role="tablist" aria-label="Optical challenges">
          ${CHALLENGES.map(
            (item, idx) => `
            <button type="button" role="tab" aria-selected="${idx === this.activeChallengeIdx}" class="seg-btn ${idx === this.activeChallengeIdx ? 'is-active' : ''}" data-challenge-idx="${idx}">
              ${item.title}
            </button>
          `,
          ).join('')}
        </div>

        <div class="challenge-stage">
          <p class="challenge-prompt">${ch.prompt}</p>
          <div class="challenge-choices" role="radiogroup" aria-label="${ch.title}">
            ${ch.choices
              .map(
                (c) => `
              <button type="button" class="choice-btn ${picked === c.id ? 'is-selected' : ''} ${isRevealed && c.id === ch.correctId ? 'is-correct' : ''} ${isRevealed && picked === c.id && c.id !== ch.correctId ? 'is-wrong' : ''}" data-choice-id="${c.id}">
                <span class="choice-radio" aria-hidden="true"></span>
                <span>${c.label}</span>
              </button>
            `,
              )
              .join('')}
          </div>

          <div class="challenge-actions">
            <button type="button" class="btn-primary" data-action="check-challenge" ${!picked ? 'disabled' : ''}>
              ${isRevealed ? 'Verified' : 'Check prediction'}
            </button>
            ${
              isRevealed
                ? `<button type="button" class="btn-secondary" data-action="load-challenge-bench">Inspect in Optical Bench</button>
                   <button type="button" class="btn-secondary" data-action="reset-challenge">Try again</button>`
                : ''
            }
          </div>

          ${
            isRevealed
              ? `<div class="challenge-feedback ${isCorrect ? 'fb-ok' : 'fb-warn'}" role="status">
                  <p><strong>${isCorrect ? 'Correct prediction.' : 'Not quite.'}</strong> ${ch.explanation}</p>
                  ${!isCorrect ? `<p class="muted-copy">${ch.misconceptionHint}</p>` : ''}
                </div>`
              : ''
          }
        </div>
      </div>

      <div class="discoveries-grid">
        <!-- Discovery 1: Vanishing Bead (Physiological Blind Spot) -->
        <article class="discovery-item discovery-wide" id="disc-blindspot">
          <div class="disc-head">
            <h3>The vanishing bead (physiological blind spot)</h3>
            <p class="muted-copy">Cover one eye and stare steadily at the cross from about 35 cm away while sliding the bead or gently moving closer. The bead stays drawn continuously on screen (never hidden by code). When its image falls on the photoreceptor-free optic disc (nasal retina, temporal visual field), it vanishes and the cortex fills the gap with the background or line.</p>
          </div>
          <div class="disc-toolbar">
            <div class="segmented-row" role="group" aria-label="Eye tested for blind spot">
              <button type="button" class="seg-btn ${this.blindEye === 'right' ? 'is-active' : ''}" data-blind-eye="right">Test right eye (cover left)</button>
              <button type="button" class="seg-btn ${this.blindEye === 'left' ? 'is-active' : ''}" data-blind-eye="left">Test left eye (cover right)</button>
            </div>
            <label class="toggle-inline">
              <input type="checkbox" ${this.blindContinuousLine ? 'checked' : ''} data-blind-line />
              <span>Draw continuous line through bead (perceptual filling-in)</span>
            </label>
          </div>

          <canvas class="blindspot-canvas" id="blindspot-canvas" height="160" aria-label="Blind spot fixation cross and continuously drawn bead"></canvas>

          <div class="control-grid-2">
            <label class="ctrl-field">
              <span>Cross-to-bead spacing <strong class="num">${Math.round(this.blindSpacing * 100)}%</strong></span>
              <input type="range" min="0.28" max="0.80" step="0.01" value="${this.blindSpacing}" data-blind-spacing />
            </label>
            <label class="ctrl-field">
              <span>Bead diameter <strong class="num">${this.blindBeadSize} px</strong></span>
              <input type="range" min="8" max="26" step="1" value="${this.blindBeadSize}" data-blind-size />
            </label>
          </div>
          <p class="disc-note">Anatomical map: ${this.blindEye === 'right' ? 'Right eye stares at left cross; bead sits in right (temporal) visual field, landing on the nasal optic disc.' : 'Left eye stares at right cross; bead sits in left (temporal) visual field, landing on the nasal optic disc.'} No webcam or gaze tracking is used.</p>
        </article>

        <!-- Discovery 2: Tiny Aperture (Pinhole) -->
        <article class="discovery-item" id="disc-pinhole">
          <h3>The tiny aperture (pinhole sharpening vs brightness)</h3>
          <p class="muted-copy">Lock a -2.00 D myopic eye at infinity with zero accommodation. Shrinking the pupil from 4 mm to 2 mm cuts geometric retinal blur in half, while cutting collected light to one quarter ((p/p₀)²).</p>
          <div class="pinhole-compare">
            <div class="pinhole-box">
              <span class="metric-label">Reference 4.0 mm pupil</span>
              <div class="pinhole-disc" style="width:${Math.round(blur4Mm * 140)}px; height:${Math.round(blur4Mm * 140)}px; opacity:0.9;"></div>
              <span class="num">${blur4Mm.toFixed(3)} mm blur · 100% light</span>
            </div>
            <div class="pinhole-box">
              <span class="metric-label">Test ${this.pinholeDiaMm.toFixed(1)} mm pupil</span>
              <div class="pinhole-disc" style="width:${Math.round(blurTestMm * 140)}px; height:${Math.round(blurTestMm * 140)}px; opacity:${(0.28 + 0.62 * Math.min(1, fluxRatio)).toFixed(2)};"></div>
              <span class="num">${blurTestMm.toFixed(3)} mm blur (${(blurRatio * 100).toFixed(0)}%) · ${(fluxRatio * 100).toFixed(0)}% light</span>
            </div>
          </div>
          <label class="ctrl-field">
            <span>Test aperture diameter <strong class="num">${this.pinholeDiaMm.toFixed(1)} mm</strong></span>
            <input type="range" min="1.5" max="6.0" step="0.1" value="${this.pinholeDiaMm}" data-pinhole-dia />
          </label>
          <p class="disc-note">Wave-optics limit: below roughly 1.5 mm, circular diffraction (1.22 · λ / D) starts spreading light out again, so an ultra-tiny pinhole cannot become infinitely sharp.</p>
        </article>

        <!-- Discovery 3: Missing Star (Averted Vision) -->
        <article class="discovery-item" id="disc-star">
          <h3>The missing star (averted vision)</h3>
          <p class="muted-copy">The central foveola contains cones only (0 rods). Under dim scotopic starlight, a faint star can disappear when you look straight at it (0°), yet reappear when you avert gaze 8° to 12° onto rod-rich parafoveal retina.</p>
          <div class="starfield-stage" role="img" aria-label="Model fixation control showing faint star visibility at ${ecc.toFixed(1)} degrees eccentricity">
            <div class="star-cross" style="left:${(50 + this.starFixationDeg * 2.4).toFixed(1)}%;" aria-hidden="true">+</div>
            <div class="star-dot" style="opacity:${starVisibleOpacity.toFixed(2)};" aria-hidden="true"></div>
            <span class="star-caption-left">Faint star (fixed)</span>
            <span class="star-caption-right">Model fixation: ${ecc.toFixed(1)}° ${ecc < 1.5 ? '(rod-free foveola)' : '(rod-rich parafovea)'}</span>
          </div>
          <label class="ctrl-field">
            <span>Model fixation offset <strong class="num">${this.starFixationDeg >= 0 ? '+' : ''}${this.starFixationDeg.toFixed(1)}°</strong></span>
            <input type="range" min="-15" max="15" step="0.5" value="${this.starFixationDeg}" data-star-offset />
          </label>
          <p class="disc-note">Model fixation control only · keyboard arrow keys work on the slider · no webcam or eye tracking is used.</p>
        </article>

        <!-- Discovery 4: Twilight Race (Purkinje Shift) -->
        <article class="discovery-item" id="disc-twilight">
          <h3>The twilight race (Purkinje shift)</h3>
          <p class="muted-copy">Two monochromatic patches (510 nm blue-green and 630 nm red-orange) are energy-balanced to identical photopic luminance under CIE V(λ). As vision shifts from cones to rods (CIE V′(λ)), 510 nm outshines 630 nm by 157.5×.</p>
          <div class="segmented-row" role="group" aria-label="Twilight illumination regime">
            <button type="button" class="seg-btn ${this.twilightRegime === 'photopic' ? 'is-active' : ''}" data-twilight="photopic">Photopic (cones)</button>
            <button type="button" class="seg-btn ${this.twilightRegime === 'mesopic' ? 'is-active' : ''}" data-twilight="mesopic">Mesopic (qualitative)</button>
            <button type="button" class="seg-btn ${this.twilightRegime === 'scotopic' ? 'is-active' : ''}" data-twilight="scotopic">Scotopic (rods)</button>
          </div>
          <div class="twilight-swatches">
            <div class="twilight-patch" style="background:${patchAColor};">
              <span class="patch-symbol">● 510 nm</span>
              <span class="patch-val num">Rel. ${race.effectiveRatio_A_over_B.toFixed(1)}×</span>
            </div>
            <div class="twilight-patch" style="background:${patchBColor};">
              <span class="patch-symbol">■ 630 nm</span>
              <span class="patch-val num">Rel. 1.0×</span>
            </div>
          </div>
          <p class="disc-note">Exact CIE ratios at equal photopic energy (E₆₃₀/E₅₁₀ = ${race.equalPhotopicEnergyRatio_B_over_A.toFixed(3)}): Photopic V ratio = 1.00× · Scotopic V′ ratio = ${race.scotopicRatio_A_over_B.toFixed(1)}×.${race.isMesopicQualitativeBlend ? ' Mesopic brightness display is a qualitative blend.' : ''}</p>
        </article>

        <!-- Discovery 5: Same Blur, Different Cause -->
        <article class="discovery-item discovery-wide" id="disc-cause">
          <h3>Same blur, different cause (hyperopia vs presbyopia)</h3>
          <p class="muted-copy">At a 25 cm reading page, a young +2.00 D hyperope (A_max = 4.00 D) and an emmetropic presbyope (E = 0.00 D, A_max = 1.31 D) produce the exact same 0.243 mm retinal blur! Move the target to infinity with accommodation locked at 0 D to expose the difference, then unlock Auto to watch the hyperope mask their error.</p>
          <div class="disc-toolbar">
            <div class="segmented-row" role="group" aria-label="Same blur target distance">
              <button type="button" class="seg-btn ${this.causeDistance === 'near' ? 'is-active' : ''}" data-cause-dist="near">Reading page (25 cm)</button>
              <button type="button" class="seg-btn ${this.causeDistance === 'infinity' ? 'is-active' : ''}" data-cause-dist="infinity">Distant tower (∞)</button>
            </div>
            ${
              this.causeDistance === 'infinity'
                ? `<label class="toggle-inline">
                    <input type="checkbox" ${this.causeAutoAccomm ? 'checked' : ''} data-cause-auto />
                    <span>Unlock Auto accommodation at infinity (observe hyperopic masking)</span>
                  </label>`
                : ''
            }
          </div>
          <div class="cause-compare">
            <div class="cause-col">
              <strong>Young hyperope (E = +2.00 D · A_max = 4.00 D)</strong>
              <span class="num">Retinal blur: ${hypBlur.toFixed(3)} mm · Effort A = ${hypA.toFixed(2)} D</span>
              <span class="muted-copy">${
                this.causeDistance === 'near'
                  ? 'Uses full 4.00 D reserve, still 2.00 D short of the 6.00 D demand.'
                  : this.causeAutoAccomm
                    ? 'Uses +2.00 D of accommodation at infinity to mask hyperopia (0.000 mm blur).'
                    : 'With A locked at 0 D, relaxed focus lands behind retina (0.318 mm blur).'
              }</span>
              <button type="button" class="btn-secondary" data-load-cause="hyperope">Load hyperope in Bench</button>
            </div>
            <div class="cause-col">
              <strong>Emmetropic presbyope (E = 0.00 D · A_max = 1.31 D)</strong>
              <span class="num">Retinal blur: ${presBlur.toFixed(3)} mm · Effort A = ${presA.toFixed(2)} D</span>
              <span class="muted-copy">${
                this.causeDistance === 'near'
                  ? 'Eye is relaxed-sharp at distance, yet stiffened lens reaches only 1.31 D at 25 cm.'
                  : 'Relaxed eye focuses parallel rays directly on the retina with zero accommodation effort (0.000 mm blur).'
              }</span>
              <button type="button" class="btn-secondary" data-load-cause="presbyope">Load presbyope in Bench</button>
            </div>
          </div>
        </article>
      </div>
    `;

    this.drawBlindSpotCanvas();
  }

  private drawBlindSpotCanvas(): void {
    const canvas = this.container.querySelector<HTMLCanvasElement>('#blindspot-canvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.max(300, rect.width || 620);
    const cssH = 160;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Museum cardstock warm porcelain background (high contrast, zero dark rectangle!)
    ctx.fillStyle = '#FFFCF8';
    ctx.fillRect(0, 0, cssW, cssH);

    const cy = cssH * 0.5;
    const margin = Math.max(36, cssW * 0.10);
    const span = cssW - margin * 2;
    const leftX = margin + span * (0.5 - this.blindSpacing * 0.5);
    const rightX = margin + span * (0.5 + this.blindSpacing * 0.5);

    const crossX = this.blindEye === 'right' ? leftX : rightX;
    const beadX = this.blindEye === 'right' ? rightX : leftX;

    if (this.blindContinuousLine) {
      ctx.strokeStyle = 'rgba(53, 126, 121, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(margin * 0.4, cy);
      ctx.lineTo(cssW - margin * 0.4, cy);
      ctx.stroke();
    }

    ctx.strokeStyle = '#192B3B';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(crossX - 11, cy);
    ctx.lineTo(crossX + 11, cy);
    ctx.moveTo(crossX, cy - 11);
    ctx.lineTo(crossX, cy + 11);
    ctx.stroke();

    // Continuously drawn deep Sakura-rose bead (NEVER hidden or faded by script!)
    ctx.fillStyle = '#A65470';
    ctx.beginPath();
    ctx.arc(beadX, cy, this.blindBeadSize * 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#526373';
    ctx.font = '500 11px "Manrope Variable", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Stare here', crossX, cy + 44);
    ctx.fillText('Continuously drawn bead', beadX, cy + 44);

    ctx.restore();
  }

  private bindEvents(): void {
    this.container.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;

      const tab = target.closest<HTMLElement>('[data-challenge-idx]');
      if (tab) {
        this.activeChallengeIdx = Number(tab.dataset.challengeIdx) || 0;
        this.render();
        return;
      }

      const choice = target.closest<HTMLElement>('[data-choice-id]');
      if (choice) {
        const ch = CHALLENGES[this.activeChallengeIdx];
        this.selectedAnswers.set(ch.id, choice.dataset.choiceId!);
        this.render();
        return;
      }

      const actionBtn = target.closest<HTMLElement>('[data-action]');
      if (actionBtn) {
        const ch = CHALLENGES[this.activeChallengeIdx];
        const act = actionBtn.dataset.action;
        if (act === 'check-challenge' && this.selectedAnswers.has(ch.id)) {
          this.revealedChallenges.add(ch.id);
          this.render();
        } else if (act === 'reset-challenge') {
          this.selectedAnswers.delete(ch.id);
          this.revealedChallenges.delete(ch.id);
          this.render();
        } else if (act === 'load-challenge-bench') {
          ch.applyToBench();
          document.getElementById('focus')?.scrollIntoView({ behavior: store.getState().reducedMotion ? 'auto' : 'smooth' });
        }
        return;
      }

      const blindEyeBtn = target.closest<HTMLElement>('[data-blind-eye]');
      if (blindEyeBtn) {
        this.blindEye = blindEyeBtn.dataset.blindEye === 'left' ? 'left' : 'right';
        this.render();
        return;
      }

      const twBtn = target.closest<HTMLElement>('[data-twilight]');
      if (twBtn) {
        this.twilightRegime = twBtn.dataset.twilight as IlluminationRegime;
        this.render();
        return;
      }

      const causeBtn = target.closest<HTMLElement>('[data-cause-dist]');
      if (causeBtn) {
        this.causeDistance = causeBtn.dataset.causeDist === 'infinity' ? 'infinity' : 'near';
        if (this.causeDistance === 'near') this.causeAutoAccomm = false;
        this.render();
        return;
      }

      const loadCause = target.closest<HTMLElement>('[data-load-cause]');
      if (loadCause) {
        const isHyp = loadCause.dataset.loadCause === 'hyperope';
        store.dispatch({ type: 'SET_EYE_PRESET', preset: isHyp ? 'discovery5Hyperope' : 'discovery5Presbyope' });
        store.dispatch({
          type: 'SET_PATCH',
          patch: {
            labMode: 'free',
            trialPower_D: 0,
            targetDistance_m: this.causeDistance === 'near' ? 0.25 : 'infinity',
            accommodationMode: this.causeDistance === 'near' ? 'auto' : this.causeAutoAccomm ? 'auto' : 'manual',
            manualA_D: 0,
          },
        });
        document.getElementById('focus')?.scrollIntoView({ behavior: store.getState().reducedMotion ? 'auto' : 'smooth' });
      }
    });

    this.container.addEventListener('input', (ev) => {
      const el = ev.target as HTMLInputElement | null;
      if (!el) return;
      if (el.hasAttribute('data-blind-spacing')) {
        this.blindSpacing = Number(el.value);
        this.drawBlindSpotCanvas();
        const label = el.closest('.ctrl-field')?.querySelector('strong');
        if (label) label.textContent = `${Math.round(this.blindSpacing * 100)}%`;
      } else if (el.hasAttribute('data-blind-size')) {
        this.blindBeadSize = Number(el.value);
        this.drawBlindSpotCanvas();
        const label = el.closest('.ctrl-field')?.querySelector('strong');
        if (label) label.textContent = `${this.blindBeadSize} px`;
      } else if (el.hasAttribute('data-pinhole-dia')) {
        this.pinholeDiaMm = Number(el.value);
        this.render();
      } else if (el.hasAttribute('data-star-offset')) {
        this.starFixationDeg = Number(el.value);
        this.render();
      }
    });

    this.container.addEventListener('change', (ev) => {
      const el = ev.target as HTMLInputElement | null;
      if (!el) return;
      if (el.hasAttribute('data-blind-line')) {
        this.blindContinuousLine = el.checked;
        this.drawBlindSpotCanvas();
      } else if (el.hasAttribute('data-cause-auto')) {
        this.causeAutoAccomm = el.checked;
        this.render();
      }
    });
  }
}
