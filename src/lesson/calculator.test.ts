import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, calculatorStart, pressCalculator, type CalculatorState } from './calculator.ts';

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

const press = (keys: string[], state: CalculatorState = calculatorStart) => keys.reduce(pressCalculator, state);

test('takes the square root of the group and leaves the direction to the learner', () => {
  assert.equal(calculate('−√(100 + 2 × 2 × −11)'), '-7.483314774');
  assert.equal(calculate('2 × √(√(81)) + 6'), '12');
  assert.equal(calculate('√(0)'), '0');
});

test('rejects invalid roots, missing previous results, intermediate overflow and long expressions', () => {
  for (const expression of ['√(-1)', '√(4', '√2', '√()', 'Ans', '4Ans', '1e308 × 10', '1 ÷ (1e308 × 10)', '1e309', '2'.repeat(81)]) {
    assert.equal(calculate(expression), null, expression);
  }
  assert.equal(calculate('1.7976931348623157e308'), String(Number.MAX_VALUE));
  assert.equal(press(['Ans']), calculatorStart, 'nothing to recall before a valid computation');
  assert.ok(press(['1', '÷', '0', '=']).failed);
  assert.ok(!press(['1', '÷', '0', '=']).canUseAns);
  assert.equal(press(Array.from({ length: 85 }, () => '1')).expression.length, 80);
});

test('carries unrounded Ans and keeps it available after clearing the expression', () => {
  const third = press(['1', '÷', '3', '=']);
  assert.equal(third.result, '0.3333333333');
  assert.ok(third.canUseAns);
  assert.equal(press(['×', '3', '='], third).result, '1');
  assert.equal(press(['AC', '3', '×', 'Ans', '='], third).result, '1');
  const time = press(['√(', '2', '×', '(', '.', '8', '−', '.', '2', '5', ')', '÷', '9', '.', '8', '1', ')', '=']);
  assert.equal(time.result, '0.3348588943');
  const range = press(['×', '2', '.', '4', '0', '='], time);
  assert.equal(range.result, '0.8036613464');
  assert.equal(press(['AC', 'Ans', '−', '0', '.', '8', '0', '3', '6', '6', '1', '3', '4', '6', '4', '='], range).result,
    String(Number((Math.sqrt(2 * (.8 - .25) / 9.81) * 2.4 - 0.8036613464).toPrecision(10))));
});

test('repeating Equals and editing its expression never rebind a previous result', () => {
  const six = press(['2', '=', '×', '3', '=']);
  assert.equal(six.expression, 'Ans×3');
  assert.equal(six.result, '6');
  assert.equal(press(['=', '='], six).result, '6');
  assert.equal(press(['⌫', '4', '='], six).result, '8');
  assert.equal(press(['×', '4', '='], six).result, '24');
  assert.equal(press(['√(', 'Ans', ')', '='], six).result, '2.449489743');
});

test('an error does not replace Ans; key tokens can be erased without leaving corrupt text', () => {
  const failed = press(['2', '=', '÷', '0', '=']);
  assert.equal(failed.result, null);
  assert.equal(failed.failed, true);
  assert.equal(failed.canUseAns, true);
  assert.equal(press(['⌫', '2', '='], failed).result, '1');
  assert.equal(press(['AC', 'Ans', '='], failed).result, '2');
  assert.equal(press(['AC', '√(', 'Ans', '⌫', '⌫'], failed).expression, '');
  assert.equal(press(['AC', '1e309', 'sin', '7'], failed).expression, '7');
});
