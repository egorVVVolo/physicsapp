import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PUCK_FACE, PUCK_H, PUCK_W } from '../art/puck.ts';
import { mapMetrics, TITLE_GAP } from './layout.ts';
import { DETENT_W, NEXT_CHIP_H, NEXT_CHIP_INSET, NEXT_CHIP_W, STEPPER_W, STEPPER_H, nextChipPlacement, stepperPlacement } from './nextChipLayout.ts';

test('at phone widths the whole return target fits beside a centred puck, above its title', () => {
  for (const width of [320, 360, 390]) {
    for (const room of [220, 324, 500]) {
      const focusY = mapMetrics(width, room).line;
      const { top } = nextChipPlacement(true, focusY, 170);
      assert.equal(typeof top, 'number');
      assert.ok(top! >= focusY - PUCK_FACE);
      assert.ok(top! + NEXT_CHIP_H < focusY - PUCK_FACE + PUCK_H + TITLE_GAP);
      assert.ok(NEXT_CHIP_INSET + NEXT_CHIP_W < (width - PUCK_W) / 2);
    }
  }
  assert.ok(NEXT_CHIP_W >= 44 && NEXT_CHIP_H >= 44);
});

test('a wide map keeps the return target next to the bottom dock', () => {
  assert.deepEqual(nextChipPlacement(false, 420, 170), { bottom: 170 });
});

test('both step targets stay beside the puck and clear of the drawing, stops and long titles', () => {
  for (const width of [320, 360, 390, 430, 768]) {
    for (const scale of [1, 1.15, 1.45]) {
      for (const room of [220, 324, 500]) {
        const { line } = mapMetrics(width, room, scale);
        const placement = stepperPlacement(width, line, 560);
        assert.ok(placement);
        const { top, right } = placement;
        assert.ok(top >= line - PUCK_FACE);
        assert.ok(top + STEPPER_H <= line - PUCK_FACE + PUCK_H);
        assert.ok(width - right - STEPPER_W > width / 2 + DETENT_W / 2);
        assert.ok(right >= NEXT_CHIP_INSET);
      }
    }
  }
  assert.ok(STEPPER_W - 2 >= 44 && (STEPPER_H - 2) / 2 >= 44);
  assert.equal(stepperPlacement(275, 200, 560), null);
});
