// The 3D pictures of the Me tab: a column of blocks for each level of the course, and the streak as a stack of tiles.
import { Scene, paint } from './scene.ts';

/** The three faces of a solid. */
export type Faces = { top: string; left: string; right: string };

const colorsOf = (tones: Record<string, Faces>): Record<string, string> =>
  Object.fromEntries(Object.entries(tones).flatMap(([name, f]) => [[`${name}-top`, f.top], [`${name}-left`, f.left], [`${name}-right`, f.right]]));

/** One level: how many lessons it has and how many are done, its colour and the pale twin for what is left. */
export type Column = { total: number; done: number; tone: Faces; pale: Faces };

const SIDE = 30;
const BLOCK = 21; // height of one lesson's block
const GAP = 3; // between two blocks
const PLINTH = 46;

/**
 * One level as a column on its own plinth, a block for each lesson, from the bottom up: coloured when done, pale when
 * still to do. All six have the same width, so they stand in a row with their feet on one line.
 */
export function levelColumn(c: Column, slab: Faces): { xml: string; width: number; height: number } {
  const s = Scene();
  const edge = (PLINTH - SIDE) / 2;
  s.box(-edge, -edge, -9, PLINTH, PLINTH, 7, 'slab');
  for (let k = 0; k < c.total; k++) s.box(0, 0, k * (BLOCK + GAP), SIDE, SIDE, BLOCK, k < c.done ? 'tone' : 'pale');
  const d = s.svg('', 1);
  return { xml: paint(d, colorsOf({ slab, tone: c.tone, pale: c.pale })), width: d.box.width, height: d.box.height };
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
