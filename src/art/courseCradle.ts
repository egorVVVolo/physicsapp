// The map's key becomes a Newton's cradle. Its six bobs follow the course
// palette, not completion state: the real tally lives beside the course name.
import { levelColors, puckTones } from '../theme/tokens.ts';
import { ball, cyl, shadow, svg } from './svg.ts';

const topics = ['motion', 'forces', 'momentum-moments', 'energy', 'fluids', 'materials'] as const;
const centres = topics.map((_, i) => 118 + i * 40);
const pivotY = 44, length = 99;
const angle = Math.PI * .335;
const releaseX = centres[0] - length * Math.sin(angle);
const releaseY = pivotY + length * Math.cos(angle);

export const CRADLE_W = 424;
export const CRADLE_H = 292;

export function courseCradle(dark: boolean) {
  const t = puckTones('motion', dark, 'next');
  const steel = dark ? '#9CACCA' : '#546887';
  const bevel = dark ? '#637799' : '#344A6D';
  const wire = dark ? '#A6BCDA' : '#8292AB';
  const deck = dark ? '#304668' : '#DFECFF';
  const shade = dark ? '#1B304F' : '#B9CFF3';
  const body =
    shadow(221, 242, 188, 45, t.shadow) +
    cyl(220, 216, 188, 44, 18, t.rim, t.right) +
    `<path d="M32 216v18A188 44 0 0 0 312 272.38v-18Z" fill="${t.front}"/>` +
    `<path d="M32 216v18A188 44 0 0 0 145 274.35v-18Z" fill="${t.left}"/>` +
    shadow(220, 216, 188, 44, t.rim) +
    shadow(220, 216, 173, 37, t.groove) +
    shadow(220, 218, 172, 35, deck) +
    centres.slice(1).map(x => shadow(x, 218, 18, 5, shade)).join('');

  // Two parallel bent rails: a separate front and rear wire support each bob.
  const rail = (dx: number, dy: number, front: boolean) => {
    const path = 'M84 216V63Q84 44 103 44H333Q352 44 352 63V216';
    const foot = (x: number) => cyl(x, 212, 13, 4, 5, t.key, t.front);
    return `<g transform="translate(${dx} ${dy})">
      ${foot(84)}${foot(352)}
      <g fill="none" stroke-linecap="round">
        <path d="${path}" stroke="${bevel}" stroke-width="11"/>
        <path d="${path}" transform="translate(-1 -2)" stroke="${steel}" stroke-width="8"/>
        <path d="${path}" transform="translate(-2 -4)" stroke="${front ? '#D1E0F5' : '#A4B7D1'}" stroke-width="2.5"/>
      </g>
      ${centres.map(x => `<rect x="${x - 3}" y="37" rx="2" width="6" height="14" fill="${bevel}"/>`).join('')}
    </g>`;
  };
  const bobs = topics.map((id, i) => {
    const tone = levelColors[id];
    const x = i === 0 ? releaseX : centres[i];
    const y = i === 0 ? releaseY : pivotY + length;
    return `<path d="M${centres[i] + 10} 34L${x} ${y}L${centres[i] - 10} 54" stroke="${wire}" stroke-width="1.8" fill="none"/>` +
      ball(x, y, 20, tone.face, tone.side);
  }).join('');
  const arc = `<path d="M${releaseX} ${releaseY}A${length} ${length} 0 0 0 ${centres[0]} ${pivotY + length}" stroke="${t.rim}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 8" fill="none"/>`;
  return svg(CRADLE_W, CRADLE_H, body + rail(10, -10, false) + arc + bobs + rail(-10, 10, true));
}
