import assert from 'node:assert/strict';
import test from 'node:test';
import { curveEstimates, curveDisplacement, curveVelocity, stripReading, stripArea, stripEstimateReading } from './velocity-curve.ts';

test('the curve crosses zero at two seconds and matches the sample velocities', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(curveVelocity), [4, 3, 0, -5, -12]);
});

test('two-second strips contribute positive four and negative twelve metres', () => {
  assert.deepEqual(curveEstimates(2), { above: 4, below: -12, net: -8 });
});

test('one-second strips give a closer signed estimate without treating negative area as distance', () => {
  const fine = curveEstimates(1);
  assert.deepEqual(fine, { above: 5, below: -11, net: -6 });
  assert.equal(curveDisplacement, -16 / 3);
  assert.ok(Math.abs(fine.net - curveDisplacement) < Math.abs(curveEstimates(2).net - curveDisplacement));
});

test('strip midpoints identify the direction of error on both sides of zero', () => {
  assert.deepEqual(stripReading(0, 2), { time: 1, line: 2, curve: 3 });
  assert.deepEqual(stripReading(2, 2), { time: 3, line: -6, curve: -5 });
  for (const width of [1, 2] as const) {
    for (let from = 0; from < 4; from += width) {
      const reading = stripReading(from, width);
      assert.ok(reading.line < reading.curve);
    }
    assert.ok(curveEstimates(width).net < curveDisplacement);
  }
});

test('the worked estimate uses four 1 s trapezia, not the exact integral or two coarse strips', () => {
  assert.deepEqual([0, 1, 2, 3].map(from => stripArea(from, 1)), [3.5, 1.5, -2.5, -8.5]);
  assert.equal(stripEstimateReading(-6), 'correct');
  assert.equal(stripEstimateReading(-8), 'coarse');
  assert.equal(stripEstimateReading(16), 'distance');
  assert.equal(stripEstimateReading(6), 'sign');
  assert.equal(stripEstimateReading(5), 'above');
  assert.equal(stripEstimateReading(-11), 'below');
  assert.equal(stripEstimateReading(-5.33), 'curve');
  assert.equal(stripEstimateReading(-5.9), 'other');
});
