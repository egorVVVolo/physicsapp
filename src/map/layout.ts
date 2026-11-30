// The maths of the course map (version 5, prototypes/v5-map.html), kept apart from the drawing so it can be tested.
// All pucks stand in one line down the middle. As you scroll, rows sit on the surface of an imagined drum: away from
// the focus line they bunch up, tilt and fade. Pale traces at ±30° run behind them and bend by the same formula.

export const ROW = 316; // height of one lesson row, pt
export const PLATE = 100; // room a level's name plate takes
const AFTER_LEVEL = 64; // room for the last title before the next level's plate
export const DRUM_R = 440; // radius of the imagined drum
/** The lesson in focus stands this far down the part of the map the bottom card does not cover. */
export const FOCUS_AT = 0.6;

export type MapItem =
  | { kind: 'plate'; level: number; y: number }
  | { kind: 'lesson'; level: number; index: number; y: number };

/** The stretch of the map that belongs to a level: its traces take the level's colour. */
export type Band = { level: number; from: number; to: number };

/**
 * Where everything stands. `counts`: lessons in each level. `visible`: height of the map above the bottom card.
 * A lesson's `y` is the centre of its puck; a plate's `y` its middle. `end` is where the last band stops, and the map
 * goes on far enough below it for the last lesson to reach the focus line.
 */
export function mapLayout(counts: number[], visible: number, under: number): { items: MapItem[]; bands: Band[]; end: number; height: number } {
  const items: MapItem[] = [];
  const bands: Band[] = [];
  let y = Math.round(visible * FOCUS_AT) - ROW + 40;
  counts.forEach((n, level) => {
    const from = y;
    items.push({ kind: 'plate', level, y: y + 31 });
    y += PLATE;
    for (let index = 0; index < n; index++) {
      items.push({ kind: 'lesson', level, index, y: y + ROW - 46 });
      y += ROW;
    }
    y += AFTER_LEVEL;
    bands.push({ level, from, to: y });
  });
  return { items, bands, end: y, height: Math.round(y + visible * 0.45 + under) };
}

/** How far to scroll so that a point of the map stands on the focus line. */
export const scrollFor = (y: number, visible: number) => y - visible * FOCUS_AT;
/** The point of the map on the focus line at this scroll. */
export const focusAt = (scroll: number, visible: number) => scroll + visible * FOCUS_AT;

/** The index of the point nearest to `y`; `ys` is in rising order and not empty. */
export function nearest(ys: number[], y: number): number {
  'worklet';
  let best = 0;
  for (let i = 1; i < ys.length; i++) if (Math.abs(ys[i] - y) < Math.abs(ys[best] - y)) best = i;
  return best;
}

/**
 * The drum: a row `delta` pt from the focus line sits at angle θ = delta / R on a cylinder of radius R. It is drawn at
 * R·sin θ (so `shift` moves it there), turned by `tilt` radians, and fades with the angle.
 */
export function drum(delta: number): { shift: number; tilt: number; fade: number } {
  'worklet';
  const a = Math.max(-1.4, Math.min(1.4, delta / DRUM_R));
  return { shift: DRUM_R * Math.sin(a) - delta, tilt: -a, fade: 1 - 0.62 * Math.pow(Math.abs(Math.sin(a)), 1.3) };
}

// ── The light pull to the middle ──────────────────────────────────────────────────────────

/** The map pulls only when it has been still this long (ms)… */
export const PULL_AFTER = 220;
/** …and a puck is nearer to the focus line than this. */
const PULL_WITHIN = 90;
export const PULL_MS = 450;

/** Where a still map should glide to, or null: no puck near enough, or already there. */
export function pullTarget(scroll: number, lessonYs: number[], visible: number): number | null {
  const to = scrollFor(lessonYs[nearest(lessonYs, focusAt(scroll, visible))], visible);
  const off = Math.abs(to - scroll);
  return off > 1 && off < PULL_WITHIN ? to : null;
}

/** The glide's progress after the fraction `k` of its time: a gentle cubic ease-out. */
export const pullEase = (k: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);

// ── The traces behind the rows ────────────────────────────────────────────────────────────

/** A pale path in map coordinates with a node at its end; `level` gives its colour. */
export type Trace = { points: [number, number][]; level: number; top: number; bottom: number };

/** A small seeded random generator (mulberry32): the same map every time. */
function random(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SLOPE = Math.tan(Math.PI / 6); // the same ±30° as the edges in the drawings

/** One trace every 118 pt: in from the left or the right edge, two to four legs turning up and down. */
export function layTraces(width: number, height: number, bands: Band[]): Trace[] {
  const r = random(7);
  const out: Trace[] = [];
  for (let y = 40; y < height; y += 118) {
    let x = r() < 0.5 ? -30 : width + 30;
    let at = y + r() * 60;
    const dir = x < 0 ? 1 : -1;
    let turn = r() < 0.5 ? 1 : -1;
    const points: [number, number][] = [[x, at]];
    const legs = 2 + Math.floor(r() * 3);
    for (let k = 0; k < legs; k++) {
      const run = 50 + r() * 130;
      x += dir * run;
      at += turn * run * SLOPE;
      points.push([x, at]);
      turn = -turn;
      if (x < -40 || x > width + 40) break;
    }
    // a path that ends above the first level takes its colour, one below the end the last level's
    const band = bands.find((b) => at < b.to) ?? bands[bands.length - 1];
    const ys = points.map((p) => p[1]);
    out.push({ points, level: band.level, top: Math.min(...ys), bottom: Math.max(...ys) });
  }
  return out;
}

/** The traces that can show on a screen `view` pt tall at this scroll, with a margin for the drum's bunching. */
export function tracesInView(traces: Trace[], scroll: number, view: number): [number, number] {
  'worklet';
  let first = 0;
  while (first < traces.length && traces[first].bottom < scroll - 300) first++;
  let last = first;
  while (last < traces.length && traces[last].top <= scroll + view + 300) last++;
  return [first, last];
}

/**
 * A trace as it shows on screen: its path (each leg in ten steps, every point bent by the drum), the node at its end
 * and how strong it is. `flat` (reduced motion) leaves it straight and full.
 */
export function bendTrace(points: [number, number][], scroll: number, visible: number, flat: boolean): { d: string; x: number; y: number; opacity: number } {
  'worklet';
  const focus = scroll + visible * FOCUS_AT;
  const bend = (y: number) => (flat ? y - scroll : focus - scroll + DRUM_R * Math.sin(Math.max(-1.45, Math.min(1.45, (y - focus) / DRUM_R))));
  let d = '';
  let top = points[0][1];
  let bottom = points[0][1];
  for (let k = 1; k < points.length; k++) {
    const x0 = points[k - 1][0];
    const y0 = points[k - 1][1];
    const x1 = points[k][0];
    const y1 = points[k][1];
    top = Math.min(top, y1);
    bottom = Math.max(bottom, y1);
    for (let i = k === 1 ? 0 : 1; i <= 10; i++) {
      const u = i / 10;
      d += `${d ? 'L' : 'M'}${(x0 + (x1 - x0) * u).toFixed(1)} ${bend(y0 + (y1 - y0) * u).toFixed(1)}`;
    }
  }
  const mid = (top + bottom) / 2;
  const opacity = flat ? 1 : 1 - 0.55 * Math.abs(Math.sin(Math.max(-1.45, Math.min(1.45, (mid - focus) / DRUM_R))));
  const end = points[points.length - 1];
  return { d, x: end[0], y: bend(end[1]), opacity };
}
