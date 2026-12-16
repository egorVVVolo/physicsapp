// The maths of the course map, kept apart from the drawing so it can be tested. All pucks stand in one line down the
// middle, each under its lesson's drawing. The map scrolls like any list: where a row stands is the scroll's own work,
// so nothing can lag behind the finger. The drum is only how a row looks away from the focus line: it shrinks, tips
// back and fades. (Moving the rows as well made the scroll shake: that shift arrived a frame late.)
import { PUCK_FACE, PUCK_H } from '../art/puck.ts';

/** Between a drawing and the top of its puck. */
export const ART_GAP = 4;
/** Between a puck and its title, and the room of a title (two lines at standard text size). */
export const TITLE_GAP = 4;
export const TITLE_H = 64;
/** From the centre of a puck's top face to the bottom of its title. */
export const BELOW = PUCK_H - PUCK_FACE + TITLE_GAP + TITLE_H;
/** Between one row's title and the next row's drawing, and the extra room where a new level begins. */
const ROW_GAP = 6;
export const LEVEL_GAP = 24;
/** Room left above the lesson in focus for the one before it to show: its title and most of its puck. */
const PEEK = 104;
const ART_MIN = 120;
/** Room kept over the drawing, where what scrolls up fades out under the level's plate. */
const HEAD = 18;
/** A drawing is not made smaller than this just to show the lesson before. */
const ART_BEFORE_PEEK = 176;
const ART_MAX = 240;

/** The sizes of the map for the room it has: the drawing's box, the height of a row, and where the focus line is. */
export type Metrics = { artW: number; artH: number; row: number; line: number; titleH: number; below: number; titleSize: number; titleLine: number; titleWidth: number };

/**
 * `visible`: height of the map above the bottom card. The lesson in focus stands just above the card, its drawing,
 * puck and title whole. Its drawing is big; where there is room to spare, the lesson before shows above it. `line` is
 * where the focused puck's top face then is.
 */
export function mapMetrics(width: number, visible: number, fontScale = 1, wide = false): Metrics {
  const scale = Math.max(1, Math.min(1.5, fontScale));
  const compact = width <= 375;
  const titleSize = wide ? 32 : compact ? 24 : 26;
  // Keep the enlarged glyphs inside their line boxes on normal viewports.
  // Very short split-screen views already give the entire picture to text.
  const roomyLarge = scale > 1.15 && visible >= 250;
  const titleLine = wide ? (roomyLarge ? 42 : 40) : compact ? (roomyLarge ? 31 : 28) : (roomyLarge ? 34 : 31);
  const titleWidth = wide ? 470 : 350;
  const measure = Math.min(titleWidth, width - 36) / scale;
  // The longest title can need a third line even at a modest increase on 320 pt.
  const titleLines = width < 320 && measure < 215 ? 4 : scale > 1.15 || (measure < 272 && scale > 1) ? 3 : 2;
  const titleH = Math.max(TITLE_H, Math.ceil(titleLines * titleLine * scale) + (roomyLarge || wide ? 6 : 2));
  const below = BELOW + titleH - TITLE_H;
  // Deeper glyph boxes spend the illustration budget first, even on a tall
  // screen where the artwork would otherwise sit at its fixed maximum.
  // This keeps the wheel pitch bounded without compressing the text or
  // changing a single-notch gesture on a familiar map.
  const baselineTitleH = Math.max(TITLE_H, Math.ceil(titleLines * (compact ? 28 : 31) * Math.min(scale, 1.45)) + 2);
  const textSpace = Math.max(0, titleH - baselineTitleH);
  const around = ART_GAP + PUCK_FACE + below;
  const room = Math.max(0, visible - around - 4);
  const whole = visible - around - HEAD;
  const artMin = Math.min(ART_MIN, room);
  // Preserve the full heading, puck and fixed action at accessibility sizes.
  const tallPhone = width > 375 && width <= 450;
  const grow = tallPhone ? Math.min(28, Math.max(0, (visible - 510) * 0.4)) : 0;
  const artH = room < 52 ? 0 : Math.round(Math.max(artMin, Math.min(ART_MAX + grow - textSpace, Math.max(whole - PEEK, Math.min(ART_BEFORE_PEEK - textSpace, whole)))));
  const artW = Math.round(Math.min(width - 32, artH * 1.3, grow > 0 ? 354 : 320));
  return { artH, artW, titleH, below, titleSize, titleLine, titleWidth, row: artH + around + ROW_GAP, line: Math.round(Math.max(artH + ART_GAP + PUCK_FACE, visible - below - 4)) };
}

export type MapItem = { level: number; index: number; y: number };

/**
 * Where every lesson stands. `counts`: lessons in each level. A lesson's `y` is the centre of its puck's top face.
 * The first lesson stands on the focus line with the map at its top, and the map goes on far enough for the last one
 * to reach the line. `under`: height of the bottom card, which covers the end of the map.
 */
export function mapLayout(counts: number[], m: Metrics, visible: number, under: number): { items: MapItem[]; height: number } {
  const items: MapItem[] = [];
  let y = m.line;
  counts.forEach((n, level) => {
    if (level > 0) y += LEVEL_GAP;
    for (let index = 0; index < n; index++) {
      items.push({ level, index, y });
      y += m.row;
    }
  });
  const last = items[items.length - 1].y;
  return { items, height: last - m.line + visible + under };
}

/** How far to scroll so that a point of the map stands on the focus line. */
export const scrollFor = (y: number, line: number) => y - line;

/** The index of the point nearest to `y`; `ys` is in rising order and not empty. */
export function nearest(ys: number[], y: number): number {
  'worklet';
  let best = 0;
  for (let i = 1; i < ys.length; i++) if (Math.abs(ys[i] - y) < Math.abs(ys[best] - y)) best = i;
  return best;
}

/** Keep a full neighbour in either direction. A row is still current up to
 * half the widest pitch; allow a further quarter-turn of travel while React
 * receives the new index. Tall windows can show more rows above than below. */
export function paintBand(m: Metrics, visible: number) {
  const reach = 0.75 * m.row + LEVEL_GAP / 2;
  return {
    above: Math.max(1, Math.floor((m.line + m.below + reach) / m.row)),
    below: Math.max(1, Math.floor((visible - m.line + PUCK_FACE + ART_GAP + m.artH + reach) / m.row)),
  };
}

/** No cusp at the focus line or hard stop at the edge of the drum. */
function smoothEdge(x: number) {
  'worklet';
  return x * x * (3 - 2 * x);
}

/** The pair of registration marks engages only as a puck seats in the drum.
 * It follows actual travel in either direction, never a delayed focus event. */
export function seatOf(delta: number, row: number): number {
  'worklet';
  return 1 - smoothEdge(Math.min(1, Math.abs(delta) / Math.min(96, row / 4)));
}

/** How far back a row tips at most, in radians. */
const TILT = 0.26;

/**
 * The drum: how a row `delta` pt from the focus line looks, by how many rows away it is. Full size and full strength
 * on the line; from one row away it is smaller and paler and stays so. `tilt` turns the puck and title away.
 */
export function drum(delta: number, row: number): { scale: number; tilt: number; fade: number } {
  'worklet';
  const a = Math.max(-1, Math.min(1, delta / row));
  const k = smoothEdge(Math.abs(a));
  return { scale: 1 - 0.12 * k, tilt: -a * TILT, fade: 1 - 0.45 * k };
}

// ── Coming to rest ────────────────────────────────────────────────────────────────────────

/** The scroll positions the map rests at: each one has a lesson whole, in focus. */
export const stops = (lessonYs: number[], line: number) => lessonYs.map((y) => scrollFor(y, line));

/**
 * For the browser, which cannot snap by itself: where a still map should glide to (the nearest stop), or null if it
 * is already there. On a phone the system's own scroll lands on the stops, in one movement.
 */
export function pullTarget(scroll: number, lessonYs: number[], line: number): number | null {
  const to = scrollFor(lessonYs[nearest(lessonYs, scroll + line)], line);
  return Math.abs(to - scroll) > 1 ? to : null;
}
