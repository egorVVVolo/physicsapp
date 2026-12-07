import test from 'node:test';
import assert from 'node:assert/strict';
import { columnTargets } from './columnTargets.ts';

for (const [width, step] of [
  [308, 39.2],
  [363, 46.2],
  [378, 48.1],
  [244, 31.0],
]) {
  test(`course columns have separate on-screen hit areas at ${width}pt`, () => {
    const centres = Array.from({ length: 6 }, (_, i) => width / 2 + (i - 2.5) * step);
    const boxes = columnTargets(centres, width, step);
    boxes.forEach(({ left, width: w }, i) => {
      assert.ok(left >= 0 && left + w <= width + 0.01);
      assert.ok(centres[i] >= left && centres[i] <= left + w, 'touching the visible centre opens its level');
      if (width >= 300) assert.ok(w >= 44);
      else assert.ok(w >= step);
      if (i) assert.ok(left >= boxes[i - 1].left + boxes[i - 1].width - 0.01);
    });
  });
}
