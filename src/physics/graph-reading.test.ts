import assert from 'node:assert/strict';
import test from 'node:test';
import { readGraphValue, toggleSign } from './graph-reading.ts';

test('graph entries accept signed decimals, not a coerced zero, a partial value or pasted units', () => {
  for (const [raw, expected] of [['−3', -3], [' +3,5 ', 3.5], ['-.25', -0.25], ['0', 0], ['-6.', -6]] as const) {
    assert.equal(readGraphValue(raw), expected);
  }
  for (const raw of ['', '-', '  ', '0x6', '1e5', '− 3', '3 m/s', '6s', '3.2.1', 'Infinity']) {
    assert.equal(readGraphValue(raw), undefined);
  }
});

test('the phone sign key works before or after digits and recognises a pasted plus or Unicode minus', () => {
  assert.equal(toggleSign(''), '-');
  assert.equal(toggleSign('-'), '');
  assert.equal(toggleSign('−3'), '3');
  assert.equal(toggleSign(' +3,5 '), '-3,5');
  assert.equal(toggleSign('6'), '-6');
});
