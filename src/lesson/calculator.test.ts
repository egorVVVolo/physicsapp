import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from './calculator.ts';

test('calculates the average speed from a worked expression with grouped distances and times', () => {
  assert.equal(calculate('(0.8 − 0.2) ÷ (0.25 + 0.25)'), '1.2');
  assert.equal(calculate('2 + 3 × 4'), '14');
  assert.equal(calculate('−0,5 × (2 − 3)'), '0.5');
});

test('rejects unfinished expressions and division by zero', () => {
  for (const expression of ['2+', '1÷0', '(4+5', '2 3', '2abc3', '']) {
    assert.equal(calculate(expression), null, expression);
  }
});
