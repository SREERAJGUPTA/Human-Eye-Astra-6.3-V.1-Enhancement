/**
 * Class XII Ray Optics Refraction Bench & Separate Optional Extensions (`src/exhibits/RefractionBench.ts`).
 *
 * Strictly grounded in `src/science/refraction.ts` (`PHYSICS.md` §Class XII & §Extensions):
 * - Snell's law with explicit local normal & Total Internal Reflection (TIR) lock.
 * - Single spherical refracting surface F = (n2 - n1) / r (underwater cornea vs flat air mask).
 * - Thin lensmaker's equation P = (n_lens / n_med - 1) * (1/R1 - 1/R2).
 * - Two thin lenses in contact (P1 + P2) and separated by t in air (P1 + P2 - t * P1 * P2).
 * - Optional extensions: Simple magnifier vs reading lens, and SEPARATE Wave-Optics diffraction
 *   scale (1.22 * lambda / D) never merged into geometric ray-optics blur.
 */

import {
  CORNEA_MEDIUM_PRESETS,
  computeCircularDiffraction,
  computeSimpleMagnifier,
  solveLensmaker,
  solveSingleSphericalSurface,
  solveSnellRefraction,
  solveTwoLensCombination,
} from '../science/index.js';
import type { OculisState } from '../core/state.js';

export function renderSnellSvg(n1: number, n2: number, incidence_deg: number): string {
  const res = solveSnellRefraction({ n1, n2, incidence_deg });
  const w = 520;
  const h = 230;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const len = 96;

  const rad1 = (res.incidence_deg * Math.PI) / 180;
  // Incident ray coming from upper-left toward (cx, cy)
  const ix = cx - Math.sin(rad1) * len;
  const iy = cy - Math.cos(rad1) * len;
  // Reflected ray going toward upper-right
  const rx = cx + Math.sin(rad1) * len;
  const ry = cy - Math.cos(rad1) * len;

  let refractEl = '';
  let angleLabel = '';
  if (!res.isTotalInternalReflection && res.refracted_deg !== null) {
    const rad2 = (res.refracted_deg * Math.PI) / 180;
    const tx = cx + Math.sin(rad2) * len;
    const ty = cy + Math.cos(rad2) * len;
    refractEl = `
      <line x1="${cx}" y1="${cy}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="#1F6B66" stroke-width="2.3"/>
      <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="3.2" fill="#1F6B66"/>
    `;
    angleLabel = `Refracted angle θ₂ = ${res.refracted_deg.toFixed(1)}°`;
  } else {
    angleLabel = `Total internal reflection (θ₁ > θc = ${res.criticalAngle_deg?.toFixed(1) ?? 'N/A'}°)`;
  }

  return `
    <svg viewBox="0 0 ${w} ${h}" class="refraction-svg" role="img" aria-label="Snell law refraction diagram with local surface normal">
      <rect x="0" y="0" width="${w}" height="${cy}" fill="#FFFCF8"/>
      <rect x="0" y="${cy}" width="${w}" height="${cy}" fill="rgba(53,126,121,0.11)"/>
      <line x1="0" y1="${cy}" x2="${w}" y2="${cy}" stroke="rgba(25,43,59,0.30)" stroke-width="1.3"/>

      <line x1="${cx}" y1="18" x2="${cx}" y2="${h - 18}" stroke="rgba(154,101,30,0.65)" stroke-width="1.2" stroke-dasharray="4 4"/>
      <text x="${cx + 8}" y="28" fill="#8A5A19" font-size="10.5" font-weight="600">Normal</text>

      <text x="16" y="24" fill="#526373" font-size="11">Medium 1 · n₁ = ${n1.toFixed(3)}</text>
      <text x="16" y="${h - 14}" fill="#526373" font-size="11">Medium 2 · n₂ = ${n2.toFixed(3)}</text>

      <line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${cx}" y2="${cy}" stroke="#9A651E" stroke-width="2.2"/>
      <circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="3.6" fill="#9A651E"/>

      <line x1="${cx}" y1="${cy}" x2="${rx.toFixed(1)}" y2="${ry.toFixed(1)}"
        stroke="${res.isTotalInternalReflection ? '#A65470' : 'rgba(82,99,115,0.40)'}"
        stroke-width="${res.isTotalInternalReflection ? '2.5' : '1.3'}"
        stroke-dasharray="${res.isTotalInternalReflection ? '' : '4 3'}"/>

      ${refractEl}

      <text x="${w - 16}" y="24" text-anchor="end" fill="#192B3B" font-size="11" font-weight="600">Incidence θ₁ = ${res.incidence_deg.toFixed(1)}°</text>
      <text x="${w - 16}" y="${h - 14}" text-anchor="end" fill="${res.isTotalInternalReflection ? '#A65470' : '#1F6B66'}" font-size="11" font-weight="600">${angleLabel}</text>
      ${
        res.criticalAngle_deg !== null
          ? `<text x="${w - 16}" y="42" text-anchor="end" fill="#526373" font-size="10">Critical angle θc = ${res.criticalAngle_deg.toFixed(1)}°</text>`
          : ''
      }
    </svg>
  `;
}

export function renderRefractionPanelHtml(state: OculisState): string {
  const snellSvg = renderSnellSvg(state.snellN1, state.snellN2, state.snellAngle_deg);

  const preset = CORNEA_MEDIUM_PRESETS[state.corneaMedium];
  const corneaSurf = solveSingleSphericalSurface(preset.n1, preset.n2, preset.radius_m);
  const airSurf = solveSingleSphericalSurface(1.0, 1.376, 0.0078);
  const powerDrop = airSurf.power_D - corneaSurf.power_D;

  const lm = solveLensmaker({
    nLens: state.lensmakerN,
    R1_m: state.lensmakerR1_m,
    R2_m: state.lensmakerR2_m,
  });

  const combo = solveTwoLensCombination(state.comboP1_D, state.comboP2_D, state.comboSep_m);

  return `
    <div class="refraction-grid">
      <div class="refraction-block">
        <h3>Snell's law and total internal reflection</h3>
        <p class="muted-copy">Rays bend toward the local normal when entering a higher-index medium (n₁ sin θ₁ = n₂ sin θ₂). When travelling from higher to lower index past the critical angle, total internal reflection occurs.</p>
        <div class="segmented-row" role="group" aria-label="Snell medium presets">
          <button type="button" class="seg-btn" data-snell-preset="air-cornea">Air to cornea</button>
          <button type="button" class="seg-btn" data-snell-preset="water-cornea">Water to cornea</button>
          <button type="button" class="seg-btn" data-snell-preset="glass-air">Glass to air (TIR)</button>
        </div>
        ${snellSvg}
        <div class="control-grid-3">
          <label class="ctrl-field">
            <span>Index n₁ <strong class="num">${state.snellN1.toFixed(3)}</strong></span>
            <input type="range" min="1.000" max="1.700" step="0.005" value="${state.snellN1}" data-bind="snellN1" />
          </label>
          <label class="ctrl-field">
            <span>Index n₂ <strong class="num">${state.snellN2.toFixed(3)}</strong></span>
            <input type="range" min="1.000" max="1.700" step="0.005" value="${state.snellN2}" data-bind="snellN2" />
          </label>
          <label class="ctrl-field">
            <span>Incidence θ₁ <strong class="num">${state.snellAngle_deg.toFixed(0)}°</strong></span>
            <input type="range" min="0" max="85" step="1" value="${state.snellAngle_deg}" data-bind="snellAngle_deg" />
          </label>
        </div>
      </div>

      <div class="refraction-block">
        <h3>Single spherical surface: why underwater vision blurs</h3>
        <p class="muted-copy">At a single curved boundary, optical power is F = (n₂ - n₁) / r. The cornea's front surface (r = 7.8 mm, n = 1.376) loses most of its refractive jump when water replaces air. A flat diving mask restores an air gap in front of the cornea (simplified front-surface model).</p>
        <div class="segmented-row" role="group" aria-label="Cornea external medium">
          <button type="button" class="seg-btn ${state.corneaMedium === 'air' ? 'is-active' : ''}" data-cornea-medium="air">Air (normal)</button>
          <button type="button" class="seg-btn ${state.corneaMedium === 'water' ? 'is-active' : ''}" data-cornea-medium="water">Bare eye underwater</button>
          <button type="button" class="seg-btn ${state.corneaMedium === 'airMask' ? 'is-active' : ''}" data-cornea-medium="airMask">Flat air mask</button>
        </div>
        <div class="metric-strip">
          <div>
            <span class="metric-label">External index n₁</span>
            <span class="metric-val num">${preset.n1.toFixed(3)}</span>
          </div>
          <div>
            <span class="metric-label">Front-surface power F</span>
            <span class="metric-val num">${corneaSurf.power_D >= 0 ? '+' : ''}${corneaSurf.power_D.toFixed(1)} D</span>
          </div>
          <div>
            <span class="metric-label">Power lost vs air</span>
            <span class="metric-val num">${powerDrop.toFixed(1)} D</span>
          </div>
        </div>
      </div>

      <div class="refraction-block">
        <h3>Thin lensmaker's equation</h3>
        <p class="muted-copy">Surface curvature and glass index determine thin-lens power: P = (n - 1)(1/R₁ - 1/R₂) in air. Positive R₁ and negative R₂ produce a converging biconvex lens; negative R₁ and positive R₂ produce a diverging biconcave lens.</p>
        <div class="control-grid-3">
          <label class="ctrl-field">
            <span>Glass index n <strong class="num">${state.lensmakerN.toFixed(2)}</strong></span>
            <input type="range" min="1.35" max="1.75" step="0.01" value="${state.lensmakerN}" data-bind="lensmakerN" />
          </label>
          <label class="ctrl-field">
            <span>Front radius R₁ <strong class="num">${(state.lensmakerR1_m * 100).toFixed(0)} cm</strong></span>
            <input type="range" min="-0.80" max="0.80" step="0.05" value="${state.lensmakerR1_m}" data-bind="lensmakerR1_m" />
          </label>
          <label class="ctrl-field">
            <span>Back radius R₂ <strong class="num">${(state.lensmakerR2_m * 100).toFixed(0)} cm</strong></span>
            <input type="range" min="-0.80" max="0.80" step="0.05" value="${state.lensmakerR2_m}" data-bind="lensmakerR2_m" />
          </label>
        </div>
        <div class="metric-strip">
          <div>
            <span class="metric-label">Computed power P</span>
            <span class="metric-val num">${lm.power_D >= 0 ? '+' : ''}${lm.power_D.toFixed(2)} D</span>
          </div>
          <div>
            <span class="metric-label">Focal length f</span>
            <span class="metric-val num">${lm.focalLength_m === null ? 'Infinity' : `${(lm.focalLength_m * 100).toFixed(1)} cm`}</span>
          </div>
          <div>
            <span class="metric-label">Action</span>
            <span class="metric-val">${lm.power_D > 0.01 ? 'Converging' : lm.power_D < -0.01 ? 'Diverging' : 'Zero power'}</span>
          </div>
        </div>
      </div>

      <div class="refraction-block">
        <h3>Two thin lenses: in contact vs separated</h3>
        <p class="muted-copy">In contact (t = 0), thin-lens powers add simply as P₁ + P₂. Separating the lenses by distance t in air introduces the cross term P_eq = P₁ + P₂ - t · P₁ · P₂ and shifts the back focal length.</p>
        <div class="control-grid-3">
          <label class="ctrl-field">
            <span>Lens 1 P₁ <strong class="num">${state.comboP1_D >= 0 ? '+' : ''}${state.comboP1_D.toFixed(2)} D</strong></span>
            <input type="range" min="-10" max="10" step="0.5" value="${state.comboP1_D}" data-bind="comboP1_D" />
          </label>
          <label class="ctrl-field">
            <span>Lens 2 P₂ <strong class="num">${state.comboP2_D >= 0 ? '+' : ''}${state.comboP2_D.toFixed(2)} D</strong></span>
            <input type="range" min="-10" max="10" step="0.5" value="${state.comboP2_D}" data-bind="comboP2_D" />
          </label>
          <label class="ctrl-field">
            <span>Separation t <strong class="num">${(state.comboSep_m * 100).toFixed(1)} cm</strong></span>
            <input type="range" min="0" max="0.25" step="0.005" value="${state.comboSep_m}" data-bind="comboSep_m" />
          </label>
        </div>
        <div class="metric-strip">
          <div>
            <span class="metric-label">Contact sum (P₁ + P₂)</span>
            <span class="metric-val num">${(state.comboP1_D + state.comboP2_D).toFixed(2)} D</span>
          </div>
          <div>
            <span class="metric-label">Equivalent power P_eq</span>
            <span class="metric-val num">${combo.equivalentPower_D >= 0 ? '+' : ''}${combo.equivalentPower_D.toFixed(2)} D</span>
          </div>
          <div>
            <span class="metric-label">Back focal length</span>
            <span class="metric-val num">${combo.backFocalLength_m === null ? 'Afocal' : `${(combo.backFocalLength_m * 100).toFixed(1)} cm`}</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderExtensionsPanelHtml(state: OculisState): string {
  const magPower = Math.max(0.5, Math.abs(state.trialPower_D) > 0.5 ? Math.abs(state.trialPower_D) : 8.0);
  const mag = computeSimpleMagnifier(magPower, 0.25);

  const diffCurrent = computeCircularDiffraction(state.wavelength_nm, state.pupil_m);
  const diff1mm = computeCircularDiffraction(state.wavelength_nm, 0.001);
  const diff4mm = computeCircularDiffraction(state.wavelength_nm, 0.004);

  // Separate wave-optics curve: Airy angular radius (arcmin) vs pupil diameter (1..7 mm)
  const w = 520;
  const h = 170;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const maxArcmin = 3.0;
  const mapX = (mm: number) => padL + ((mm - 1) / 6) * pw;
  const mapY = (am: number) => padT + (1 - Math.min(maxArcmin, am) / maxArcmin) * ph;

  const pts: string[] = [];
  for (let mm = 1.0; mm <= 7.01; mm += 0.2) {
    const d = computeCircularDiffraction(state.wavelength_nm, mm / 1000);
    pts.push(`${mapX(mm).toFixed(1)},${mapY(d.angularRadius_arcmin).toFixed(1)}`);
  }
  const curMm = state.pupil_m * 1000;

  return `
    <div class="refraction-grid">
      <div class="refraction-block">
        <h3>Simple magnifier vs reading glasses</h3>
        <p class="muted-copy">Both use a positive converging lens, yet their optical job differs. Reading glasses place a virtual image of a page at your eye's near point N (often +1.5 D to +3.5 D). A simple magnifier (+8 D to +20 D) lets you bring an object well inside your normal 25 cm near point so it subtends a larger visual angle.</p>
        <div class="metric-strip">
          <div>
            <span class="metric-label">Evaluated positive lens</span>
            <span class="metric-val num">+${mag.P_D.toFixed(2)} D</span>
          </div>
          <div>
            <span class="metric-label">Relaxed eye (M = D₀·P)</span>
            <span class="metric-val num">${mag.angularMagnificationRelaxed.toFixed(2)}×</span>
          </div>
          <div>
            <span class="metric-label">Near accommodated (1 + D₀·P)</span>
            <span class="metric-val num">${mag.angularMagnificationNear.toFixed(2)}×</span>
          </div>
        </div>
        <p class="muted-copy">Try adjusting Trial Lens Power in Free Bench (for example +10 D) to inspect both virtual image placement and angular magnification.</p>
      </div>

      <div class="refraction-block">
        <h3>Separate wave-optics limit: circular aperture diffraction</h3>
        <p class="muted-copy">Geometric ray optics predicts zero blur at an infinitesimal pinhole. Real light is a wave: passing through a circular pupil of diameter D creates an Airy diffraction pattern of angular radius θ = 1.22 · λ / D. This wave effect is tracked separately and never mixed into the geometric defocus model.</p>
        <svg viewBox="0 0 ${w} ${h}" class="refraction-svg" role="img" aria-label="Wave-optics diffraction Airy radius versus pupil diameter">
          ${[0, 1, 2, 3].map((v) => `
            <line x1="${padL}" y1="${mapY(v).toFixed(1)}" x2="${w - padR}" y2="${mapY(v).toFixed(1)}" stroke="rgba(25,43,59,0.09)"/>
            <text x="${padL - 8}" y="${(mapY(v) + 3).toFixed(1)}" text-anchor="end" fill="#526373" font-size="10">${v}'</text>
          `).join('')}
          <polyline points="${pts.join(' ')}" fill="none" stroke="#1F6B66" stroke-width="2.2"/>
          <circle cx="${mapX(curMm).toFixed(1)}" cy="${mapY(diffCurrent.angularRadius_arcmin).toFixed(1)}" r="4.5" fill="#A65470" stroke="#FFFFFF" stroke-width="1.4"/>
          ${[1, 2, 3, 4, 5, 6, 7].map((mm) => `
            <text x="${mapX(mm).toFixed(1)}" y="${h - 10}" text-anchor="middle" fill="#526373" font-size="10">${mm} mm</text>
          `).join('')}
          <text x="${w - padR}" y="14" text-anchor="end" fill="#526373" font-size="10">λ = ${state.wavelength_nm.toFixed(0)} nm · Airy radius (arcmin)</text>
        </svg>
        <div class="metric-strip">
          <div>
            <span class="metric-label">Current pupil (${curMm.toFixed(1)} mm)</span>
            <span class="metric-val num">${diffCurrent.angularRadius_arcmin.toFixed(2)}' (${diffCurrent.retinalAiryDiameter_um.toFixed(1)} µm)</span>
          </div>
          <div>
            <span class="metric-label">At 4 mm pupil</span>
            <span class="metric-val num">${diff4mm.angularRadius_arcmin.toFixed(2)}'</span>
          </div>
          <div>
            <span class="metric-label">At 1 mm pinhole</span>
            <span class="metric-val num">${diff1mm.angularRadius_arcmin.toFixed(2)}'</span>
          </div>
        </div>
      </div>
    </div>
  `;
}
