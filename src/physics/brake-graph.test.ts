import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brakeGraph } from './velocity-puck.ts';

test('the velocity graph has positive height while its slope is negative', () => {
  assert.deepEqual(brakeGraph.height, { time: 3, velocity: 2 });
  assert.deepEqual(brakeGraph.slope, { from: 2, to: 4, rise: -4, run: 2, acceleration: -2 });
  assert.deepEqual(brakeGraph.area, { from: 0, to: 4, displacement: 8 });
});
