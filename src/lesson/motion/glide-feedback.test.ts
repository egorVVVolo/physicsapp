import assert from 'node:assert/strict';
import test from 'node:test';
import { glideCheck, readGlideChoice } from './glide-feedback.ts';

test('the glide distinguishes the first, additional and cumulative distances', () => {
  assert.deepEqual(glideCheck.interval, [1, 3]);
  assert.deepEqual(glideCheck.choices, [2, 4, 6]);
  assert.equal(glideCheck.total, glideCheck.first + glideCheck.extra);
  assert.equal(glideCheck.formula, '2 s × 2 m/s = 4 m');
});

test('both distractors give a different diagram cue without revealing the result', () => {
  assert.deepEqual(readGlideChoice('2'), { kind: 'retry', clue: 'Not quite. 2 m covers 0–1 s. Use the marked interval.' });
  assert.deepEqual(readGlideChoice('6'), { kind: 'retry', clue: 'Not quite. 6 m includes the first second. Use the marked interval.' });
  assert.deepEqual(readGlideChoice('4'), { kind: 'verified' });
  assert.equal(readGlideChoice(undefined), undefined);
  assert.equal(readGlideChoice('0'), undefined);
});
