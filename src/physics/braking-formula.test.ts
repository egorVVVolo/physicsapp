import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateGateFormula, gateResponseHint } from './braking-formula.ts';

test('calculator evaluates the selected trial, not the expected answer', () => {
  assert.deepEqual(evaluateGateFormula('distance', { u: '8', a: '+2', s: '4' }), { kind: 'result', value: Math.sqrt(80), rounded: '8.9' });
  assert.deepEqual(evaluateGateFormula('distance', { u: '8', a: '−2', s: '4' }), { kind: 'result', value: Math.sqrt(48), rounded: '6.9' });
  assert.deepEqual(evaluateGateFormula('acceleration', { u: '8', a: '-2', t: '3' }), { kind: 'result', value: 2, rounded: '2.0' });
  assert.deepEqual(evaluateGateFormula('mean', { u: '8', s: '4', t: '0,5' }), { kind: 'result', value: 8, rounded: '8.0' });
});

test('missing and non-real trials never substitute the given values or an answer', () => {
  assert.deepEqual(evaluateGateFormula('distance', { u: '8', a: '-2' }), { kind: 'incomplete' });
  assert.deepEqual(evaluateGateFormula('distance', { u: '8', a: '-20', s: '4' }), { kind: 'non-real' });
  assert.deepEqual(evaluateGateFormula('mean', { u: '8', s: '4', t: '0' }), { kind: 'zero-denominator' });
});

test('feedback for using positive acceleration points to the axis without the answer', () => {
  const hint = gateResponseHint('8.9 m/s');
  assert.match(hint ?? '', /positive direction.*against it/);
  assert.doesNotMatch(hint ?? '', /6\.9|48/);
  assert.match(gateResponseHint('48 m/s') ?? '', /squared/);
});
