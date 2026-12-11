// The map's mechanical key. The socket, chapter track and cap share a projection;
// only the face of the cap is raised. No gradients or external SVG definitions.
export const PUCK_W = 132;
export const PUCK_H = 94;
export const PUCK_FACE = 36;

export type PuckLook = 'gold' | 'done' | 'next' | 'open' | 'locked';

export type PuckTones = {
  rim: string;
  front: string;
  left: string;
  right: string;
  groove: string;
  arc: string;
  lit: string;
  key: string;
  keySide: string;
  keyEdge: string;
  mark: string;
  shadow: string;
};

const CX = PUCK_W / 2;
const CY = 40;
const RADIUS = 55;
const DEPTH = 17;
const TRACK = 47.5;
const CAP = 31;
const SOCKET_Y = CY + 1.5;
const ry = (rx: number) => rx * 27 / RADIUS;
const n = (v: number) => Math.round(v * 1000) / 1000;
const ellipse = (y: number, rx: number, paint: string) =>
  `<ellipse cx="${CX}" cy="${y}" rx="${rx}" ry="${n(ry(rx))}" ${paint}/>`;

/** The visible side from the left edge up to x (measured from centre). Lay each
 * narrower facet over the full silhouette so no background leaks through a join. */
function side(rx: number, y: number, h: number, color: string, x = rx) {
  const endY = y + h + ry(rx) * Math.sqrt(1 - (x / rx) ** 2);
  return `<path d="M${CX - rx} ${y}v${h}A${rx} ${n(ry(rx))} 0 0 0 ${CX + x} ${n(endY)}V${y}Z" fill="${color}"/>`;
}

function chapterTrack(count: number, done: number, t: PuckTones) {
  // Story lessons have no chapters: one unbroken inset, never a fake progress segment.
  if (!count) return ellipse(CY, TRACK, `fill="none" stroke="${t.arc}" stroke-width="3"`);
  // A pale idle track must not look like the white chapters already completed.
  const unlit = done > 0 ? t.front : t.arc;
  const span = 2 * Math.PI / count;
  const r = ry(TRACK);
  const point = (a: number) => `${n(CX + TRACK * Math.cos(a))} ${n(CY + r * Math.sin(a))}`;
  // A fixed angle would give twice as much space at twelve o'clock as at three.
  const halfGap = (a: number) => Math.min(span / 4, 3.5 / Math.hypot(TRACK * Math.sin(a), r * Math.cos(a)));
  return Array.from({ length: count }, (_, i) => {
    const start = -Math.PI / 2 + i * span;
    const end = start + span;
    const from = start + halfGap(start);
    const to = end - halfGap(end);
    const d = `M${point(from)}A${TRACK} ${n(r)} 0 ${to - from > Math.PI ? 1 : 0} 1 ${point(to)}`;
    return `<path d="${d}" fill="none" stroke="${i < done ? t.lit : unlit}" stroke-width="${i < done ? 3.5 : 2.5}" stroke-linecap="round"/>`;
  }).join('');
}

function mark(look: PuckLook, color: string) {
  if (look === 'next') return `<ellipse cx="${CX}" cy="${PUCK_FACE}" rx="9.5" ry="6.5" fill="${color}"/>`;
  if (look === 'open') return `<ellipse cx="${CX}" cy="${PUCK_FACE}" rx="8" ry="5.25" fill="none" stroke="${color}" stroke-width="3"/>`;
  if (look === 'locked') return (
    `<path d="M${CX - 5.5} ${PUCK_FACE - 2}v-3a5.5 5.5 0 0 1 11 0v3" fill="none" stroke="${color}" stroke-width="3"/>` +
    `<rect x="${CX - 9}" y="${PUCK_FACE - 2}" width="18" height="11.5" rx="3" fill="${color}"/>`
  );
  const check = look === 'gold' ? 'M-14 0l6 5 11-11M-2 0l6 5 11-11' : 'M-10 0l7 6 14-12';
  return `<path d="${check}" transform="translate(${CX} ${PUCK_FACE})" fill="none" stroke="${color}" stroke-width="4.25" stroke-linecap="round" stroke-linejoin="round"/>`;
}

export function puckArt(look: PuckLook, t: PuckTones, chapters: { done: number; total: number } = { done: 0, total: 0 }): string {
  const body =
    ellipse(CY + DEPTH + 4, RADIUS, `fill="${t.shadow}"`) +
    side(RADIUS, CY, DEPTH, t.right) +
    side(RADIUS, CY, DEPTH, t.front, 29) +
    side(RADIUS, CY, DEPTH, t.left, -15) +
    ellipse(CY, RADIUS, `fill="${t.rim}" stroke="${t.keySide}" stroke-width="1.25"`) +
    chapterTrack(chapters.total, chapters.done, t) +
    ellipse(SOCKET_Y, 39, `fill="${t.groove}"`) +
    side(CAP, PUCK_FACE, SOCKET_Y - PUCK_FACE, t.keySide) +
    ellipse(PUCK_FACE, CAP, `fill="${t.key}" stroke="${t.keyEdge}" stroke-width="1.4"`) +
    mark(look, t.mark);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PUCK_W} ${PUCK_H}">${body}</svg>`;
}
