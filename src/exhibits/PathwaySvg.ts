/**
 * Interactive Paired-Eye Visual Pathway & 20-Second Reversible Trace SVG (`src/exhibits/PathwaySvg.ts`).
 *
 * Restyled for Sakura Atelier Light (#FFFCF8 porcelain ground):
 * - Superior view (looking down from above; viewer-left = subject-left).
 * - Left visual hemifield (restrained teal #1F6B66) -> left nasal + right temporal hemiretinas
 *   -> nasal crosses at chiasm -> right optic tract -> right LGN -> right V1.
 * - Right visual hemifield (deep Sakura rose #A65470) -> left temporal + right nasal hemiretinas
 *   -> nasal crosses at chiasm -> left optic tract -> left LGN -> left V1.
 */

export interface PathwayRenderOptions {
  readonly activeHemifield: 'both' | 'left' | 'right';
  readonly traceProgress: number;
  readonly reducedMotion: boolean;
}

const TRACE_STAGES: readonly { at: number; title: string; detail: string }[] = [
  { at: 0.0, title: 'Visual field', detail: 'Light leaves the object in the left or right visual hemifield.' },
  { at: 0.22, title: 'Optical inversion', detail: 'Each lens projects the left field onto the left nasal and right temporal hemiretinas.' },
  { at: 0.44, title: 'Phototransduction & RGCs', detail: 'Photoreceptors hyperpolarize, reducing glutamate; ganglion cells fire spikes along optic nerves.' },
  { at: 0.64, title: 'Optic chiasm', detail: 'Only nasal retinal fibres cross to the opposite side; temporal fibres stay uncrossed.' },
  { at: 0.82, title: 'Optic tract & LGN', detail: 'Each optic tract carries the entire opposite visual hemifield to the thalamus (LGN).' },
  { at: 0.96, title: 'Visual cortex (V1)', detail: 'Cortex organizes retinotopic neural maps and spatial cues; no internal picture flip occurs.' },
];

export function getTraceStageInfo(progress: number): { title: string; detail: string; seconds: number } {
  const p = Math.max(0, Math.min(1, progress));
  let cur = TRACE_STAGES[0];
  for (const s of TRACE_STAGES) {
    if (p >= s.at) cur = s;
  }
  return { title: cur.title, detail: cur.detail, seconds: p * 20 };
}

export function renderPathwaySvg(opts: PathwayRenderOptions): string {
  const lx = 235;
  const rx = 445;
  const ey = 178;
  const er = 42;
  const cx = 340;
  const chY = 286;
  const lgnY = 348;
  const v1Y = 414;

  const showLeft = opts.activeHemifield === 'both' || opts.activeHemifield === 'left';
  const showRight = opts.activeHemifield === 'both' || opts.activeHemifield === 'right';
  const opL = showLeft ? '1' : '0.18';
  const opR = showRight ? '1' : '0.18';

  const p = opts.traceProgress;
  const pulseY = 74 + p * (420 - 74);
  const colL = '#1F6B66';
  const colR = '#A65470';

  return `
    <svg viewBox="0 0 680 468" class="pathway-svg" role="img" aria-label="Paired eyes showing partial crossing at the optic chiasm and contralateral visual cortex projection">
      <text x="20" y="22" fill="#526373" font-size="11">Superior view (looking down from above · viewer-left = subject-left)</text>

      <!-- Visual hemifield arcs -->
      <path d="M 88 76 Q 212 52 336 62" stroke="${colL}" stroke-width="4.5" fill="none" stroke-linecap="round" opacity="${opL}"/>
      <path d="M 344 62 Q 468 52 592 76" stroke="${colR}" stroke-width="4.5" fill="none" stroke-linecap="round" opacity="${opR}"/>
      <line x1="335" y1="62" x2="345" y2="62" stroke="#192B3B" stroke-width="1.6"/>
      <line x1="340" y1="57" x2="340" y2="67" stroke="#192B3B" stroke-width="1.6"/>
      <text x="208" y="47" text-anchor="middle" fill="${colL}" font-size="11.5" font-weight="700" opacity="${opL}">Left visual field</text>
      <text x="472" y="47" text-anchor="middle" fill="${colR}" font-size="11.5" font-weight="700" opacity="${opR}">Right visual field</text>
      <text x="340" y="47" text-anchor="middle" fill="#192B3B" font-size="10.5" font-weight="600">Fixation</text>

      <!-- Eye globes -->
      ${[
        { x: lx, label: 'Left eye', leftCol: colR, rightCol: colL, discX: lx + 14 },
        { x: rx, label: 'Right eye', leftCol: colR, rightCol: colL, discX: rx - 14 },
      ]
        .map(
          (e) => `
        <circle cx="${e.x}" cy="${ey}" r="${er}" fill="#FFF9F0" stroke="rgba(25,43,59,0.40)" stroke-width="1.6"/>
        <path d="M ${e.x - 20} ${ey - 37} Q ${e.x} ${ey - 52} ${e.x + 20} ${ey - 37}" fill="rgba(53,126,121,0.12)" stroke="rgba(25,43,59,0.42)" stroke-width="1.3"/>
        <ellipse cx="${e.x}" cy="${ey - 24}" rx="13" ry="5" fill="rgba(53,126,121,0.16)" stroke="rgba(25,43,59,0.48)" stroke-width="1.2"/>
        <path d="M ${e.x - 37} ${ey - 13} A 39 39 0 0 0 ${e.x - 2} ${ey + 39}" fill="none" stroke="${e.leftCol}" stroke-width="4" stroke-linecap="round" opacity="${opR}"/>
        <path d="M ${e.x + 2} ${ey + 39} A 39 39 0 0 0 ${e.x + 37} ${ey - 13}" fill="none" stroke="${e.rightCol}" stroke-width="4" stroke-linecap="round" opacity="${opL}"/>
        <circle cx="${e.discX}" cy="${ey + 37}" r="3.4" fill="#9A651E"/>
      `,
        )
        .join('')}

      <!-- Dashed optical rays crossing through lenses onto matching hemiretinas -->
      <line x1="165" y1="64" x2="${lx + 26}" y2="${ey + 30}" stroke="${colL}" stroke-width="1.35" stroke-dasharray="4 3" opacity="${opL}"/>
      <line x1="165" y1="64" x2="${rx + 36}" y2="${ey - 10}" stroke="${colL}" stroke-width="1.35" stroke-dasharray="4 3" opacity="${opL}"/>
      <line x1="515" y1="64" x2="${rx - 26}" y2="${ey + 30}" stroke="${colR}" stroke-width="1.35" stroke-dasharray="4 3" opacity="${opR}"/>
      <line x1="515" y1="64" x2="${lx - 36}" y2="${ey - 10}" stroke="${colR}" stroke-width="1.35" stroke-dasharray="4 3" opacity="${opR}"/>

      <text x="${lx - 52}" y="${ey - 4}" text-anchor="end" fill="#192B3B" font-size="11.5" font-weight="700">Left eye</text>
      <text x="${lx - 52}" y="${ey + 16}" text-anchor="end" fill="${colR}" font-size="10" font-weight="600">Temporal</text>
      <text x="${lx + 48}" y="${ey + 16}" text-anchor="start" fill="${colL}" font-size="10" font-weight="600">Nasal</text>

      <text x="${rx + 52}" y="${ey - 4}" text-anchor="start" fill="#192B3B" font-size="11.5" font-weight="700">Right eye</text>
      <text x="${rx - 48}" y="${ey + 16}" text-anchor="end" fill="${colR}" font-size="10" font-weight="600">Nasal</text>
      <text x="${rx + 52}" y="${ey + 16}" text-anchor="start" fill="${colL}" font-size="10" font-weight="600">Temporal</text>

      <!-- Neural axons -->
      <path d="M ${lx - 22} ${ey + 35} C ${lx - 14} 252, 268 268, 294 ${chY} C 264 312, 232 324, 232 ${lgnY}" stroke="${colR}" stroke-width="2.5" fill="none" opacity="${opR}"/>
      <path d="M ${rx - 12} ${ey + 39} C 402 248, 370 268, ${cx} ${chY} C 304 308, 254 324, 248 ${lgnY}" stroke="${colR}" stroke-width="2.5" fill="none" opacity="${opR}"/>
      <path d="M 232 ${lgnY + 12} C 210 382, 208 398, 236 ${v1Y}" stroke="${colR}" stroke-width="2.4" fill="none" opacity="${opR}"/>
      <path d="M 248 ${lgnY + 12} C 254 380, 260 398, 256 ${v1Y}" stroke="${colR}" stroke-width="2.4" fill="none" opacity="${opR}"/>

      <path d="M ${rx + 22} ${ey + 35} C ${rx + 14} 252, 412 268, 386 ${chY} C 416 312, 448 324, 448 ${lgnY}" stroke="${colL}" stroke-width="2.5" fill="none" opacity="${opL}"/>
      <path d="M ${lx + 12} ${ey + 39} C 278 248, 310 268, ${cx} ${chY} C 376 308, 426 324, 432 ${lgnY}" stroke="${colL}" stroke-width="2.5" fill="none" opacity="${opL}"/>
      <path d="M 448 ${lgnY + 12} C 470 382, 472 398, 444 ${v1Y}" stroke="${colL}" stroke-width="2.4" fill="none" opacity="${opL}"/>
      <path d="M 432 ${lgnY + 12} C 426 380, 420 398, 424 ${v1Y}" stroke="${colL}" stroke-width="2.4" fill="none" opacity="${opL}"/>

      <ellipse cx="${cx}" cy="${chY}" rx="26" ry="12" fill="none" stroke="#9A651E" stroke-width="1.3" stroke-dasharray="3 2"/>
      <rect x="${cx - 42}" y="${chY - 30}" width="84" height="16" rx="6" fill="#FFFCF8" fill-opacity="0.93"/>
      <text x="${cx}" y="${chY - 18}" text-anchor="middle" fill="#8A5A19" font-size="11" font-weight="700">Optic chiasm</text>
      <rect x="${cx - 58}" y="${chY + 14}" width="116" height="15" rx="6" fill="#FFFCF8" fill-opacity="0.93"/>
      <text x="${cx}" y="${chY + 25}" text-anchor="middle" fill="#526373" font-size="10">Only nasal fibres cross</text>

      <ellipse cx="240" cy="${lgnY + 2}" rx="22" ry="11" fill="#F4EFE6" stroke="rgba(25,43,59,0.40)" stroke-width="1.3"/>
      <text x="208" y="${lgnY + 6}" text-anchor="end" fill="#192B3B" font-size="11" font-weight="600">Left LGN</text>

      <ellipse cx="440" cy="${lgnY + 2}" rx="22" ry="11" fill="#F4EFE6" stroke="rgba(25,43,59,0.40)" stroke-width="1.3"/>
      <text x="472" y="${lgnY + 6}" text-anchor="start" fill="#192B3B" font-size="11" font-weight="600">Right LGN</text>

      <path d="M 180 ${v1Y + 4} Q 245 ${v1Y + 32} 316 ${v1Y + 14}" fill="none" stroke="${colR}" stroke-width="3.2" stroke-linecap="round" opacity="${opR}"/>
      <text x="246" y="${v1Y + 38}" text-anchor="middle" fill="${colR}" font-size="11.5" font-weight="700">Left V1 (right field)</text>

      <path d="M 364 ${v1Y + 14} Q 435 ${v1Y + 32} 500 ${v1Y + 4}" fill="none" stroke="${colL}" stroke-width="3.2" stroke-linecap="round" opacity="${opL}"/>
      <text x="434" y="${v1Y + 38}" text-anchor="middle" fill="${colL}" font-size="11.5" font-weight="700">Right V1 (left field)</text>

      ${p > 0.005 ? `
        <line x1="68" y1="${pulseY.toFixed(1)}" x2="612" y2="${pulseY.toFixed(1)}" stroke="#9A651E" stroke-width="1.3" stroke-dasharray="4 4" opacity="0.82"/>
        <circle cx="68" cy="${pulseY.toFixed(1)}" r="4" fill="#9A651E"/>
        <text x="612" y="${(pulseY - 6).toFixed(1)}" text-anchor="end" fill="#8A5A19" font-size="10" font-weight="600">Trace ${(p * 20).toFixed(1)} s / 20 s</text>
      ` : ''}
    </svg>
  `;
}
