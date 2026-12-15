import { PUCK_FACE, PUCK_H } from '../art/puck.ts';
import { touch } from '../theme/tokens.ts';

export const NEXT_CHIP_W = 56;
export const NEXT_CHIP_H = 60;
export const NEXT_CHIP_INSET = 16;
export const STEPPER_W = 48;
export const STEPPER_H = touch * 2 + 2; // two full targets inside the border
export const DETENT_W = 148;

/** Leave both the artwork and the title clear, even with large type. */
function besidePuck(focusY: number, height: number) {
  return focusY - PUCK_FACE + (PUCK_H - height) / 2;
}

export function stepperPlacement(width: number, focusY: number, column: number) {
  const right = Math.max(20, (width - column) / 2);
  if ((width - DETENT_W) / 2 < right + STEPPER_W + 2) return null;
  return { top: besidePuck(focusY, STEPPER_H), right };
}

/** On a single-column map, use the empty side of the puck, not the text band below it. */
export function nextChipPlacement(compact: boolean, focusY: number, dockBottom: number) {
  return compact
    ? { top: besidePuck(focusY, NEXT_CHIP_H) }
    : { bottom: dockBottom };
}
