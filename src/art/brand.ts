// The app's logo, its icon, and the stamps a lesson ends with.
// The logo is "Orbit" (owner's choice, 30 Nov): a Kepler orbit seen at a tilt, a star at its focus and a
// planet on it. Its shapes come from src/art/orbit.ts, the same formulas the launch animation draws.
// No letters: the app has no final name yet.
import { LOGO_BOX, logoShapes } from './orbit.ts';
import { WHITE, svg, type Gold, type Tone } from './svg.ts';

const INK = '#1A1E25';
const BLUE = '#2E66DB'; // the course blue
const BLUE_ON_INK = '#6E9BFF';
const BLUE_DEEP = '#1F4FB8';
const GOLD = '#FFC531';

export type LogoColors = { ring: string; planet: string; star: string };

/** The logo's markup in its 100-unit box. */
export function logoBody(c: LogoColors): string {
  const { ring, planet, star } = logoShapes();
  return (
    `<path d="${ring}" fill="${c.ring}"/>` +
    `<circle cx="${star.x.toFixed(2)}" cy="${star.y.toFixed(2)}" r="${star.r}" fill="${c.star}"/>` +
    `<circle cx="${planet.x.toFixed(2)}" cy="${planet.y.toFixed(2)}" r="${planet.r}" fill="${c.planet}"/>`
  );
}

/** The logo alone on a transparent ground, cut to what it fills (headers, the splash screen). */
export const mark = (c: LogoColors) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_BOX.x} ${LOGO_BOX.y} ${LOGO_BOX.w} ${LOGO_BOX.h}" width="${LOGO_BOX.w}" height="${LOGO_BOX.h}" fill="none">${logoBody(c)}</svg>`;

/** The icon's grounds: white is the main one, ink is its twin for the phone's dark appearance. */
export type IconVariant = 'ink' | 'blue' | 'white';

export const iconColors: Record<IconVariant, LogoColors & { bg: string }> = {
  white: { bg: WHITE, ring: INK, planet: BLUE, star: GOLD },
  ink: { bg: INK, ring: WHITE, planet: BLUE_ON_INK, star: GOLD },
  blue: { bg: BLUE_DEEP, ring: WHITE, planet: GOLD, star: WHITE },
};

/** The centre of the logo as the eye takes it: between the middle of the orbit and the middle of its box. */
const CENTRE = { x: 50, y: 51.4 };
const placed = (k: number, body: string) => `<g transform="translate(${512 - CENTRE.x * k} ${512 - CENTRE.y * k}) scale(${k})">${body}</g>`;

/** The full square icon, 1024 × 1024, no transparency (iOS and the web). `scale` is pt per logo unit. */
export function appIcon(variant: IconVariant, opts: { background?: boolean; scale?: number } = {}): string {
  const c = iconColors[variant];
  return svg(1024, 1024, (opts.background === false ? '' : `<rect width="1024" height="1024" fill="${c.bg}"/>`) + placed(opts.scale ?? 7.5, logoBody(c)));
}

/** Android's one-colour icon: the logo as a white silhouette. */
export const appIconMono = () => svg(1024, 1024, placed(5, logoBody({ ring: WHITE, planet: WHITE, star: WHITE })));

// ── Stamps: how a lesson was finished. A symbol only; the words sit under it as real text. ──

/** A round stamp, 96 × 96: a thick disc with a dial of ticks and a mark in the centre. */
function disc(face: string, side: string, ring: string, ticks: string, centre: string): string {
  let dial = '';
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const r1 = i % 2 ? 37 : 35.5;
    const p = (rr: number) => `${(48 + rr * Math.cos(a)).toFixed(2)},${(45 + rr * Math.sin(a)).toFixed(2)}`;
    dial += `M${p(r1)} L${p(40)} `;
  }
  return (
    `<circle cx="48" cy="51" r="44" fill="${side}"/><circle cx="48" cy="45" r="44" fill="${face}"/>` +
    `<path d="${dial}" stroke="${ticks}" stroke-width="2" stroke-linecap="round"/>` +
    `<circle cx="48" cy="45" r="29" stroke="${ring}" stroke-width="3.4"/>` +
    centre
  );
}

const CHECK = (color: string) => `<path d="M34,46 L44,56 L63,35" stroke="${color}" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>`;

export type StampName = 'independent' | 'assisted' | 'revealed' | 'level';

/**
 * independent: the gold stamp (every Skill check answer right on the first try) ·
 * assisted: the level's colour · revealed: grey, an eye (the answer was shown) ·
 * level: a hexagon with the spark (the whole level is done).
 */
export function stamp(name: StampName, c: Tone, g: Gold, grey: Tone): string {
  if (name === 'independent') return svg(96, 96, disc(g.face, g.side, INK, g.lip, CHECK(INK)));
  if (name === 'assisted') return svg(96, 96, disc(c.face, c.side, WHITE, c.inner, CHECK(WHITE)));
  if (name === 'revealed') {
    const eye = `<path d="M30,45 Q48,29 66,45 Q48,61 30,45 Z" stroke="${WHITE}" stroke-width="4.5" stroke-linejoin="round"/><circle cx="48" cy="45" r="5.5" fill="${WHITE}"/>`;
    return svg(96, 96, disc(grey.face, grey.side, WHITE, grey.inner, eye));
  }
  const hex = (cy: number) => {
    let d = '';
    for (let i = 0; i < 6; i++) d += `${i ? 'L' : 'M'}${(48 + 40 * Math.cos((i * Math.PI) / 3 + Math.PI / 6)).toFixed(2)},${(cy + 40 * Math.sin((i * Math.PI) / 3 + Math.PI / 6)).toFixed(2)} `;
    return d + 'Z';
  };
  const star = 'M48,23 Q51,42 70,45 Q51,48 48,67 Q45,48 26,45 Q45,42 48,23 Z';
  return svg(
    96,
    96,
    `<path d="${hex(51)}" fill="${c.side}" stroke="${c.side}" stroke-width="6" stroke-linejoin="round"/><path d="${hex(45)}" fill="${c.face}" stroke="${c.face}" stroke-width="6" stroke-linejoin="round"/>` +
      `<circle cx="48" cy="45" r="30" stroke="${WHITE}" stroke-width="3.4"/><path d="${star}" fill="${g.face}"/>`,
  );
}
