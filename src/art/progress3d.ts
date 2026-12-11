// The two 3D pictures of the Me tab: the course as columns on one slab, and the streak as a stack of tiles.
import { Scene, paint } from './scene.ts';

/** The three faces of a solid. */
export type Faces = { top: string; left: string; right: string };

const colorsOf = (tones: Record<string, Faces>): Record<string, string> =>
  Object.fromEntries(Object.entries(tones).flatMap(([name, f]) => [[`${name}-top`, f.top], [`${name}-left`, f.left], [`${name}-right`, f.right]]));

/** One level: how many lessons it has and how many are done, its colour and the pale twin for what is left. */
export type Column = { id?: string; total: number; done: number; tone: Faces; pale: Faces };

const KEY_HEIGHT = 65;
/** Small differences are part of the sculpture, not a grade or lesson count. */
const KEY_HEIGHT_BY_LEVEL: ReadonlyMap<string, number> = new Map([
  ['motion', 1.01], ['forces', .94], ['momentum-moments', 1.04],
  ['energy', .98], ['fluids', 1.06], ['materials', .96],
]);
const heightOf = (c: Column) => KEY_HEIGHT * (KEY_HEIGHT_BY_LEVEL.get(c.id ?? '') ?? 1);
const SIDE = 24;
const STEP = 56;
const MARGIN = 2; // the slab round the columns
const C30 = Math.cos(Math.PI / 6);

/** Where a column stands in the picture, in the drawing's units from its top left corner. */
export type ColumnPlace = {
  /** The column alone, in the frame of the whole picture, so it can be laid over the slab and moved. */
  xml: string;
  /** The place in the slab it stands on, in its level's colour: shows when the column is pulled up out of it. */
  socket: string;
  /** The middle of the column from left to right, and its left edge. */
  cx: number;
  left: number;
  /** Its highest and lowest points. */
  top: number;
  bottom: number;
  /** The middle of the face it stands on: what stays put when the column is set down somewhere else. */
  base: number;
};

/** The whole picture in pieces: the slab, and each column over it. */
export type Columns = {
  width: number;
  height: number;
  slab: string;
  columns: ColumnPlace[];
  /** From one column to the next, across; and how wide a column is. Part of each is behind the next one. */
  step: number;
  column: number;
};

/** Only the fill of each key carries completion. Empty topics retain their silhouette. */
function raise(s: ReturnType<typeof Scene>, c: Column, x: number) {
  const height = heightOf(c);
  const fraction = c.total > 0 ? Math.min(1, Math.max(0, c.done / c.total)) : 0;
  const fill = height * fraction;
  if (fill > 0) s.box(x, 0, 0, SIDE, SIDE, fill, 'tone');
  if (fill < height) s.box(x, 0, fill, SIDE, SIDE, height - fill, 'pale');
}

/** The course as columns on one slab, one behind the next. Drawn in pieces, so a column can be lifted by itself. */
export function levelColumns(columns: Column[], slab: Faces): Columns {
  const ground = (s: ReturnType<typeof Scene>) => s.slab(-MARGIN, -MARGIN, (columns.length - 1) * STEP + SIDE + MARGIN * 2, SIDE + MARGIN * 2, 'slab');
  // the frame of everything together
  const all = Scene();
  ground(all);
  columns.forEach((c, i) => raise(all, c, i * STEP));
  const bounds = all.svg('', 0).box;
  // The six projected centres share the six tap bands. Only pad enough
  // horizontally to keep the tray's outer hairline from being clipped.
  const box = { x: bounds.x - .4, y: bounds.y - 4, width: bounds.width + .8, height: bounds.height + 8 };
  const piece = (draw: (s: ReturnType<typeof Scene>) => void, tones: Record<string, Faces>) => {
    const s = Scene();
    draw(s);
    return paint({ ...s.svg(''), box }, colorsOf(tones));
  };
  return {
    width: box.width,
    height: box.height,
    slab: piece(ground, { slab }),
    columns: columns.map((c, i) => {
      const x = i * STEP;
      return {
        xml: piece((s) => raise(s, c, x), { tone: c.tone, pale: c.pale }),
        socket: piece((s) => s.poly([[x, 0, 0], [x + SIDE, 0, 0], [x + SIDE, SIDE, 0], [x, SIDE, 0]], '--tone-right'), { tone: c.tone }),
        cx: x * C30 - box.x,
        left: (x - SIDE) * C30 - box.x,
        top: x / 2 - heightOf(c) - box.y,
        bottom: x / 2 + SIDE - box.y,
        base: x / 2 + SIDE / 2 - box.y,
      };
    }),
    step: STEP * C30,
    column: SIDE * 2 * C30,
  };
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
