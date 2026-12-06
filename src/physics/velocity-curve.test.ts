import assert from 'node:assert/strict';
import test from 'node:test';
import { curveEstimates, curveDisplacement, curveVelocity } from './velocity-curve.ts';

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
