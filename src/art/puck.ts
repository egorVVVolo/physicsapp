// The map's puck, our own: a squat machined disc seen from above, in flat tones (no gradients). Three facets on its
// side give the depth; on top lies a groove with one arc for each chapter of the lesson (they light up as chapters are
// done); in the middle stands a raised key. The key says the state: a white check (done), a gold one (every Skill
// check answer right on your own), a ball resting on it (the next lesson), a padlock (locked). Plain data, no React.

export const PUCK_W = 132;
export const PUCK_H = 94;
/** The centre of the key's top face, from the puck's top edge. */
export const PUCK_FACE = 36;

export type PuckLook = 'gold' | 'done' | 'next' | 'open' | 'locked';

/** The tones of one puck: its rim and the two other facets of its side, the groove, the key, its side and its edge light. */
export type PuckTones = {
  rim: string;
  front: string;
  left: string;
  right: string;
  groove: string;
  /** An arc of a chapter still to do, and of a chapter done. */
  arc: string;
  lit: string;
  key: string;
  keySide: string;
  keyEdge: string;
  /** The ball or the check on the key. */
  mark: string;
  /** The flat shadow under the disc. */
  shadow: string;
};

const CX = 66;
/** The centre of the disc's top face, and its radii. */
const CY = 43;
const RX = 56;
const RY = 30;
/** How tall the disc's side is. */
const SIDE = 14;
const KEY = { rx: 31, ry: 16.5 };

const n = (v: number) => v.toFixed(2).replace(/\.?0+$/, '');
const rad = (deg: number) => (deg * Math.PI) / 180;
const at = (deg: number, rx: number, ry: number, cy: number) => `${n(CX + rx * Math.cos(rad(deg)))} ${n(cy + ry * Math.sin(rad(deg)))}`;
const arc = (a0: number, a1: number, rx: number, ry: number, cy: number) => `M${at(a0, rx, ry, cy)}A${rx} ${ry} 0 0 1 ${at(a1, rx, ry, cy)}`;
const ellipse = (cx: number, cy: number, rx: number, ry: number, paint: string) => `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" ${paint}/>`;

/** The side of an ellipse's front half between two angles (0° right, 90° nearest the viewer), `h` tall. */
const facet = (a0: number, a1: number, h: number, color: string) =>
  `<path d="M${at(a0, RX, RY, CY)}A${RX} ${RY} 0 0 1 ${at(a1, RX, RY, CY)}L${at(a1, RX, RY, CY + h)}A${RX} ${RY} 0 0 0 ${at(a0, RX, RY, CY + h)}Z" fill="${color}" stroke="${color}" stroke-width=".5"/>`;

/** The arcs of the groove: `count` equal ones with gaps, the first just right of twelve o'clock, going clockwise. */
function chapterArcs(count: number, done: number, t: PuckTones): string {
  const GAP = 24;
  const span = 360 / Math.max(1, count);
  return Array.from({ length: Math.max(1, count) }, (_, i) => {
    const from = -90 + i * span + GAP / 2;
    const color = i < done ? t.lit : t.arc;
    return `<path d="${arc(from, from + span - GAP, 44, 23.5, CY)}" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round"/>`;
  }).join('');
}

function mark(look: PuckLook, y: number, t: PuckTones): string {
  if (look === 'done' || look === 'gold')
    return `<path d="M${CX - 12} ${n(y + 0.5)}l8 5.6 16-11" fill="none" stroke="${t.mark}" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (look === 'next')
    // a ball resting on the key: its shadow, the ball, a flat light patch
    return (
      ellipse(CX + 2, y + 3.5, 11, 4.2, `fill="${t.keySide}" fill-opacity=".28"`) +
      `<circle cx="${CX}" cy="${n(y - 6)}" r="10.5" fill="${t.mark}"/>` +
      ellipse(CX - 3.4, y - 9.6, 3.6, 2.7, `fill="#FFFFFF" fill-opacity=".55"`)
    );
  if (look === 'locked')
    return (
      `<path d="M${CX - 5.5} ${n(y - 2)}v-3.5a5.5 5.5 0 0 1 11 0v3.5" fill="none" stroke="${t.mark}" stroke-width="3.2" stroke-linecap="round"/>` +
      `<rect x="${CX - 9}" y="${n(y - 3)}" width="18" height="11.5" rx="3.5" fill="${t.mark}"/>`
    );
  return ellipse(CX, y, 9, 4.8, `fill="${t.mark}"`);
}

/** `chapters`: how many arcs and how many of them are lit. A locked puck's key hardly stands up. */
export function puckArt(look: PuckLook, t: PuckTones, chapters: { done: number; total: number } = { done: 0, total: 3 }): string {
  const rise = look === 'locked' ? 3.5 : 9;
  const top = CY - rise + 2;
  const body =
    // the shadow it throws
    ellipse(CX, CY + SIDE + 4, RX + 2, RY - 1, `fill="${t.shadow}"`) +
    // the disc: the bottom edge, then three facets of the side, lit from the left
    ellipse(CX, CY + SIDE, RX, RY, `fill="${t.right}"`) +
    `<rect x="${CX - RX}" y="${CY}" width="${RX * 2}" height="${SIDE}" fill="${t.right}"/>` +
    facet(56, 132, SIDE, t.front) +
    facet(132, 180, SIDE, t.left) +
    ellipse(CX, CY, RX, RY, `fill="${t.rim}"`) +
    // the groove with the chapters in it
    ellipse(CX, CY, 44, 23.5, `fill="none" stroke="${t.groove}" stroke-width="8.5"`) +
    chapterArcs(chapters.total, chapters.done, t) +
    // the key
    ellipse(CX, CY + 2, KEY.rx, KEY.ry, `fill="${t.keySide}"`) +
    `<rect x="${CX - KEY.rx}" y="${n(top)}" width="${KEY.rx * 2}" height="${n(CY + 2 - top)}" fill="${t.keySide}"/>` +
    ellipse(CX, top, KEY.rx, KEY.ry, `fill="${t.key}"`) +
    `<path d="${arc(158, 262, KEY.rx - 4, KEY.ry - 2.6, top)}" fill="none" stroke="${t.keyEdge}" stroke-width="2.4" stroke-linecap="round"/>` +
    mark(look, top, t);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PUCK_W} ${PUCK_H}">${body}</svg>`;
}
