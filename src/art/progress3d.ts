// The two 3D pictures of the Me tab: the course as columns on one slab, and the streak as a stack of tiles.
import { iso, scene, type Solid } from './scene.ts';

/** One level: how many lessons it has and how many are done, its colour and the pale twin for what is left. */
export type Column = { total: number; done: number; tone: Solid; pale: Solid };

const UNIT = 11; // height of one lesson
const SIDE = 28;
const STEP = SIDE + 12;

/**
 * The course as columns: full height = the lessons of a level, the coloured part = done, the pale part = left.
 * `centres` are the columns' middles as fractions of the picture's width, to tell which one was tapped.
 */
export function levelColumns(columns: Column[], slab: Solid): { xml: string; width: number; height: number; centres: number[] } {
  const s = scene();
  s.box(-14, -14, -7, columns.length * STEP + 14, SIDE + 28, 7, slab);
  columns.forEach((c, i) => {
    const x = i * STEP;
    if (c.done > 0) s.box(x, 0, 0, SIDE, SIDE, c.done * UNIT, c.tone);
    if (c.done < c.total) s.box(x, 0, c.done * UNIT, SIDE, SIDE, (c.total - c.done) * UNIT, c.pale);
  });
  const art = s.done();
  const centres = columns.map((_, i) => (iso([i * STEP + SIDE / 2, SIDE / 2, 0])[0] - art.x0) / art.width);
  return { xml: art.xml, width: art.width, height: art.height, centres };
}

/** More days than this still show as this many tiles; the number beside the stack says the rest. */
export const STACK_MAX = 10;

/** The streak as a stack of tiles, one per day in a row. With no run: one tile in the `none` tone. */
export function streakStack(days: number, gold: Solid, none: Solid): { xml: string; width: number; height: number } {
  const s = scene();
  const n = Math.max(1, Math.min(days, STACK_MAX));
  for (let k = 0; k < n; k++) s.box(0, 0, k * 7, 30, 30, 5.5, days > 0 ? gold : none);
  return s.done(3);
}
