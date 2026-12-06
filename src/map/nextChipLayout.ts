import { PUCK_FACE, PUCK_H } from '../art/puck.ts';

export const NEXT_CHIP_W = 56;
export const NEXT_CHIP_H = 60;
export const NEXT_CHIP_INSET = 16;

/** On a single-column map, use the empty side of the puck, not the text band below it. */
export function nextChipPlacement(compact: boolean, focusY: number, dockBottom: number) {
  return compact
    ? { top: focusY - PUCK_FACE + (PUCK_H - NEXT_CHIP_H) / 2 }
    : { bottom: dockBottom };
}
