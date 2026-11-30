// The two 3D pictures of the Me tab: the course as columns on one slab, and the streak as a stack of tiles.
import { Scene, paint } from './scene.ts';

/** The three faces of a solid. */
export type Faces = { top: string; left: string; right: string };

const colorsOf = (tones: Record<string, Faces>): Record<string, string> =>
  Object.fromEntries(Object.entries(tones).flatMap(([name, f]) => [[`${name}-top`, f.top], [`${name}-left`, f.left], [`${name}-right`, f.right]]));

/** One level: how many lessons it has and how many are done, its colour and the pale twin for what is left. */
export type Column = { total: number; done: number; tone: Faces; pale: Faces };

const UNIT = 11; // height of one lesson
const SIDE = 28;
const STEP = SIDE + 12;

/** The course as columns: full height = the lessons of a level, the coloured part = done, the pale part = left. */
export function levelColumns(columns: Column[], slab: Faces): { xml: string; width: number; height: number } {
  const s = Scene();
  const tones: Record<string, Faces> = { slab };
  s.slab(-14, -14, columns.length * STEP + 14, SIDE + 28, 'slab');
  columns.forEach((c, i) => {
    const x = i * STEP;
    tones[`level${i}`] = c.tone;
    tones[`pale${i}`] = c.pale;
    if (c.done > 0) s.box(x, 0, 0, SIDE, SIDE, c.done * UNIT, `level${i}`);
    if (c.done < c.total) s.box(x, 0, c.done * UNIT, SIDE, SIDE, (c.total - c.done) * UNIT, `pale${i}`);
  });
  const d = s.svg('');
  return { xml: paint(d, colorsOf(tones)), width: d.box.width, height: d.box.height };
}

/** More days than this still show as this many tiles; the number beside the stack says the rest. */
export const STACK_MAX = 10;

/** The streak as a stack of tiles, one per day in a row. With no run: one tile in the `none` tone. */
export function streakStack(days: number, gold: Faces, none: Faces): { xml: string; width: number; height: number } {
  const s = Scene();
  const n = Math.max(1, Math.min(days, STACK_MAX));
  for (let k = 0; k < n; k++) s.box(0, 0, k * 7, 30, 30, 5.5, 'tile');
  const d = s.svg('', 3);
  return { xml: paint(d, colorsOf({ tile: days > 0 ? gold : none })), width: d.box.width, height: d.box.height };
}
