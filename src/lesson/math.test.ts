import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fraction, power, root, variable, type MathExpression } from './math.ts';

test('a signed numerator and its SI unit stay together above a dimensional denominator', () => {
  const expression = [[variable('a'), '=', fraction('−4 N', '2 kg')], ['= −2 m/s²']] satisfies MathExpression;
  assert.deepEqual(expression[0][2], { kind: 'fraction', numerator: '−4 N', denominator: '2 kg' });
  assert.equal(expression[1][0], '= −2 m/s²');
});

test('the projectile radicand remains inside the numerator and attaches both scripts without Unicode fallbacks', () => {
  const uy = variable('u', 'y');
  const uySquared = variable('u', 'y', '2');
  const g = variable('g');
  const radical = root([uySquared, ' + 2', g, variable('h')]);
  const times = fraction([uy, ' ± ', radical], [g]);
  assert.equal(radical.kind, 'root');
  assert.deepEqual((radical.radicand as readonly unknown[])[0], { kind: 'symbol', base: 'u', below: 'y', above: '2', italic: true });
  assert.deepEqual(times.numerator, [uy, ' ± ', radical]);
  assert.deepEqual(times.denominator, [g]);
});

test('a unit exponent is upright and a formula variable exponent keeps the variable italic', () => {
  assert.deepEqual(power('s', '2'), { kind: 'symbol', base: 's', above: '2' });
  assert.deepEqual(variable('t', undefined, '2'), { kind: 'symbol', base: 't', below: undefined, above: '2', italic: true });
});
