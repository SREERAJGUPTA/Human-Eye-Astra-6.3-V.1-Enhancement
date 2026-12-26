/**
 * Interactive CIE Spectral Sensitivity & Biphasic Adaptation SVG Renderers (`src/exhibits/SpectralCanvas.ts`).
 *
 * Restyled for Sakura Atelier Light (#FFFCF8 porcelain ground, high WCAG AA contrast):
 * - Grounded in `data/derived/spectral-fixtures.json` (CIE 2006 2-deg LMS, V, V').
 * - S-cone curve terminates cleanly at 615 nm with explicit unavailability cue.
 * - Permanent channel symbols (S, V' rod, M, L) so colour is never the sole cue.
 */

import {
  S_CONE_MAX_NM,
  SPECTRAL_GRID,
  SPECTRAL_MAX_NM,
  SPECTRAL_MIN_NM,
  evaluateAdaptation,
  wavelengthToApproxSrgb,
  type AdaptationDirection,
  type ReceptorResponseResult,
} from '../science/index.js';

export function renderSpectralCurvesSvg(
  wavelength_nm: number,
  receptor: ReceptorResponseResult,
): string {
  const w = 580;
  const h = 238;
  const padL = 44;
  const padR = 18;
  const padT = 24;
  const padB = 34;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const mapX = (nm: number) =>
    padL + ((nm - SPECTRAL_MIN_NM) / (SPECTRAL_MAX_NM - SPECTRAL_MIN_NM)) * pw;
  const mapY = (val: number) => padT + (1 - Math.max(0, Math.min(1.05, val))) * ph;

  const poly = (getter: (row: (typeof SPECTRAL_GRID)[number]) => number | null): string => {
    const pts: string[] = [];
    for (const row of SPECTRAL_GRID) {
      const v = getter(row);
      if (v !== null) {
        pts.push(`${mapX(row.nm).toFixed(1)},${mapY(v).toFixed(1)}`);
      }
    }
    return pts.join(' ');
  };

  const curX = mapX(wavelength_nm);
  const [sr, sg, sb] = wavelengthToApproxSrgb(wavelength_nm);
  const swatchHex = `rgb(${Math.round(sr * 255)}, ${Math.round(sg * 255)}, ${Math.round(sb * 255)})`;

  return `
    <svg viewBox="0 0 ${w} ${h}" class="spectral-svg" role="img" aria-label="CIE 2006 2-degree LMS cone fundamentals and scotopic rod proxy V-prime across 400 to 700 nm">
      ${[0, 0.25, 0.5, 0.75, 1.0].map((v) => `
        <line x1="${padL}" y1="${mapY(v).toFixed(1)}" x2="${w - padR}" y2="${mapY(v).toFixed(1)}" stroke="rgba(25,43,59,0.08)"/>
        <text x="${padL - 8}" y="${(mapY(v) + 3).toFixed(1)}" text-anchor="end" fill="#526373" font-size="10">${v.toFixed(2)}</text>
      `).join('')}

      <!-- S-cone cutoff boundary at 615 nm -->
      <line x1="${mapX(S_CONE_MAX_NM).toFixed(1)}" y1="${padT}" x2="${mapX(S_CONE_MAX_NM).toFixed(1)}" y2="${h - padB}" stroke="rgba(107,76,154,0.36)" stroke-dasharray="3 3"/>
      <text x="${(mapX(S_CONE_MAX_NM) + 5).toFixed(1)}" y="${padT + 12}" fill="#526373" font-size="9.5">S unavailable &gt; 615 nm</text>

      <!-- Photopic V(lambda) quiet reference -->
      <polyline points="${poly((r) => r.V)}" fill="none" stroke="rgba(154,101,30,0.38)" stroke-width="1.35" stroke-dasharray="4 3"/>

      <!-- Scotopic V'(lambda) rod proxy (deep slate-navy) -->
      <polyline points="${poly((r) => r.Vprime)}" fill="none" stroke="#42586E" stroke-width="2.1"/>

      <!-- S, M, L CIE 2006 2-deg energy cone fundamentals -->
      <polyline points="${poly((r) => r.S)}" fill="none" stroke="#6B4C9A" stroke-width="2.2"/>
      <polyline points="${poly((r) => r.M)}" fill="none" stroke="#1F6B66" stroke-width="2.2"/>
      <polyline points="${poly((r) => r.L)}" fill="none" stroke="#A65470" stroke-width="2.2"/>

      <!-- Direct curve peak symbols -->
      <text x="${mapX(442).toFixed(1)}" y="${(mapY(1.0) - 6).toFixed(1)}" text-anchor="middle" fill="#6B4C9A" font-size="11" font-weight="700">S</text>
      <text x="${mapX(507).toFixed(1)}" y="${(mapY(1.0) - 6).toFixed(1)}" text-anchor="middle" fill="#42586E" font-size="11" font-weight="700">V′ (rod)</text>
      <text x="${mapX(543).toFixed(1)}" y="${(mapY(1.0) - 6).toFixed(1)}" text-anchor="middle" fill="#1F6B66" font-size="11" font-weight="700">M</text>
      <text x="${mapX(572).toFixed(1)}" y="${(mapY(1.0) - 6).toFixed(1)}" text-anchor="middle" fill="#A65470" font-size="11" font-weight="700">L</text>

      <!-- Live probe cursor -->
      <line data-spec-line x1="${curX.toFixed(1)}" y1="${padT}" x2="${curX.toFixed(1)}" y2="${h - padB}" stroke="#9A651E" stroke-width="1.5"/>
      <circle data-spec-l cx="${curX.toFixed(1)}" cy="${mapY(receptor.sample.L).toFixed(1)}" r="4.2" fill="#A65470" stroke="#FFFFFF" stroke-width="1.4"/>
      <circle data-spec-m cx="${curX.toFixed(1)}" cy="${mapY(receptor.sample.M).toFixed(1)}" r="4.2" fill="#1F6B66" stroke="#FFFFFF" stroke-width="1.4"/>
      <circle data-spec-s cx="${curX.toFixed(1)}" cy="${mapY(receptor.sample.S ?? 0).toFixed(1)}" r="4.2" fill="#6B4C9A" stroke="#FFFFFF" stroke-width="1.4" style="display:${receptor.sample.S !== null ? 'inline' : 'none'}"/>
      <circle data-spec-v cx="${curX.toFixed(1)}" cy="${mapY(receptor.sample.Vprime).toFixed(1)}" r="4.2" fill="#42586E" stroke="#FFFFFF" stroke-width="1.4"/>
      <rect data-spec-swatch x="${(curX - 8).toFixed(1)}" y="${h - padB + 2}" width="16" height="5" rx="2" fill="${swatchHex}" stroke="rgba(25,43,59,0.25)" stroke-width="0.6"/>

      <line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="rgba(25,43,59,0.28)"/>
      ${[400, 450, 500, 550, 600, 650, 700].map((nm) => `
        <text x="${mapX(nm).toFixed(1)}" y="${h - 10}" text-anchor="middle" fill="#526373" font-size="10.5">${nm} nm</text>
      `).join('')}
    </svg>
  `;
}

export function renderAdaptationCurveSvg(
  timeMin: number,
  direction: AdaptationDirection,
): string {
  const w = 580;
  const h = 164;
  const padL = 44;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const mapX = (t: number) => padL + (t / 40) * pw;
  const mapY = (logGain: number) => padT + (1 - Math.max(0, Math.min(5, logGain)) / 5) * ph;

  const conePts: string[] = [];
  const rodPts: string[] = [];
  for (let t = 0; t <= 40; t += 1) {
    const st = evaluateAdaptation(t, direction);
    conePts.push(`${mapX(t).toFixed(1)},${mapY(st.coneLogSensitivity).toFixed(1)}`);
    rodPts.push(`${mapX(t).toFixed(1)},${mapY(st.rodLogSensitivity).toFixed(1)}`);
  }

  const cur = evaluateAdaptation(timeMin, direction);
  const curX = mapX(cur.timeMin);

  return `
    <svg viewBox="0 0 ${w} ${h}" class="adaptation-svg" role="img" aria-label="Accelerated dark and light adaptation sensitivity recovery over 40 minutes">
      ${[0, 2, 4].map((g) => `
        <line x1="${padL}" y1="${mapY(g).toFixed(1)}" x2="${w - padR}" y2="${mapY(g).toFixed(1)}" stroke="rgba(25,43,59,0.08)"/>
        <text x="${padL - 8}" y="${(mapY(g) + 3).toFixed(1)}" text-anchor="end" fill="#526373" font-size="10">+${g}</text>
      `).join('')}

      ${direction === 'bright_to_dark' ? `
        <line x1="${mapX(9.5).toFixed(1)}" y1="${padT}" x2="${mapX(9.5).toFixed(1)}" y2="${h - padB}" stroke="rgba(154,101,30,0.45)" stroke-dasharray="3 3"/>
        <text x="${(mapX(9.5) + 5).toFixed(1)}" y="${padT + 11}" fill="#8A5A19" font-size="9.5" font-weight="600">Rod-cone break (~9-10 min)</text>
      ` : ''}

      <polyline points="${conePts.join(' ')}" fill="none" stroke="#A65470" stroke-width="2.1"/>
      <polyline points="${rodPts.join(' ')}" fill="none" stroke="#1F6B66" stroke-width="2.1"/>

      <line data-adapt-line x1="${curX.toFixed(1)}" y1="${padT}" x2="${curX.toFixed(1)}" y2="${h - padB}" stroke="#9A651E" stroke-width="1.5"/>
      <circle data-adapt-cone cx="${curX.toFixed(1)}" cy="${mapY(cur.coneLogSensitivity).toFixed(1)}" r="4.2" fill="#A65470" stroke="#FFFFFF" stroke-width="1.3"/>
      <circle data-adapt-rod cx="${curX.toFixed(1)}" cy="${mapY(cur.rodLogSensitivity).toFixed(1)}" r="4.2" fill="#1F6B66" stroke="#FFFFFF" stroke-width="1.3"/>

      <line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="rgba(25,43,59,0.28)"/>
      ${[0, 10, 20, 30, 40].map((t) => `
        <text x="${mapX(t).toFixed(1)}" y="${h - 8}" text-anchor="middle" fill="#526373" font-size="10">${t} min</text>
      `).join('')}
      <text x="${w - padR}" y="${padT + 11}" text-anchor="end" fill="#526373" font-size="9.5">Cones (rose) · Rods (teal) · log₁₀ gain</text>
    </svg>
  `;
}

/** Fast in-place SVG cursor update (avoids rebuilding SVG DOM tree on pointer move / slider scrub!). */
export function updateSpectralCurvesDom(
  host: HTMLElement,
  wavelength_nm: number,
  receptor: ReceptorResponseResult,
): void {
  const line = host.querySelector<SVGLineElement>('[data-spec-line]');
  if (!line) {
    host.innerHTML = renderSpectralCurvesSvg(wavelength_nm, receptor);
    return;
  }
  const padL = 44;
  const pw = 580 - 44 - 18;
  const padT = 24;
  const ph = 238 - 24 - 34;
  const curX = (padL + ((wavelength_nm - SPECTRAL_MIN_NM) / (SPECTRAL_MAX_NM - SPECTRAL_MIN_NM)) * pw).toFixed(1);
  const mapY = (val: number) => (padT + (1 - Math.max(0, Math.min(1.05, val))) * ph).toFixed(1);

  line.setAttribute('x1', curX);
  line.setAttribute('x2', curX);

  const setDot = (sel: string, val: number | null) => {
    const el = host.querySelector<SVGCircleElement>(sel);
    if (!el) return;
    if (val === null) {
      el.style.display = 'none';
    } else {
      el.style.display = 'inline';
      el.setAttribute('cx', curX);
      el.setAttribute('cy', mapY(val));
    }
  };
  setDot('[data-spec-l]', receptor.sample.L);
  setDot('[data-spec-m]', receptor.sample.M);
  setDot('[data-spec-s]', receptor.sample.S);
  setDot('[data-spec-v]', receptor.sample.Vprime);

  const swatch = host.querySelector<SVGRectElement>('[data-spec-swatch]');
  if (swatch) {
    const [sr, sg, sb] = wavelengthToApproxSrgb(wavelength_nm);
    swatch.setAttribute('x', (Number(curX) - 8).toFixed(1));
    swatch.setAttribute('fill', `rgb(${Math.round(sr * 255)}, ${Math.round(sg * 255)}, ${Math.round(sb * 255)})`);
  }
}

export function updateAdaptationCurveDom(
  host: HTMLElement,
  timeMin: number,
  direction: AdaptationDirection,
): void {
  const line = host.querySelector<SVGLineElement>('[data-adapt-line]');
  if (!line || host.dataset.adaptDir !== direction) {
    host.dataset.adaptDir = direction;
    host.innerHTML = renderAdaptationCurveSvg(timeMin, direction);
    return;
  }
  const padL = 44;
  const pw = 580 - 44 - 18;
  const padT = 18;
  const ph = 164 - 18 - 30;
  const cur = evaluateAdaptation(timeMin, direction);
  const curX = (padL + (cur.timeMin / 40) * pw).toFixed(1);
  const mapY = (g: number) => (padT + (1 - Math.max(0, Math.min(5, g)) / 5) * ph).toFixed(1);

  line.setAttribute('x1', curX);
  line.setAttribute('x2', curX);
  const coneDot = host.querySelector<SVGCircleElement>('[data-adapt-cone]');
  const rodDot = host.querySelector<SVGCircleElement>('[data-adapt-rod]');
  if (coneDot) {
    coneDot.setAttribute('cx', curX);
    coneDot.setAttribute('cy', mapY(cur.coneLogSensitivity));
  }
  if (rodDot) {
    rodDot.setAttribute('cx', curX);
    rodDot.setAttribute('cy', mapY(cur.rodLogSensitivity));
  }
}
