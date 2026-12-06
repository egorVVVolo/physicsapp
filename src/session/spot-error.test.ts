import assert from 'node:assert/strict';
import test from 'node:test';
import { outcomeOf } from './logic.ts';
import { resumeSpotError } from './spot-error.ts';

const lines = [
  { id: 'reading' },
  { id: 'velocity', wrong: true },
  { id: 'return' },
];

test('resuming a spot-error hint restores the contextual hint for the last wrong pick', () => {
  const state = resumeSpotError(lines, ['return'], undefined, 'story');
  assert.deepEqual(state, { missed: ['return'], selected: 'return', status: 'retry' });
  assert.equal(outcomeOf(state.missed.length, 'story'), 'assisted');
});

test('completed spot-error feedback is restored without granting another attempt', () => {
  assert.deepEqual(resumeSpotError(lines, ['return'], 'assisted', 'story'), {
    missed: ['return'], selected: 'velocity', status: 'right',
  });
  assert.deepEqual(resumeSpotError(lines, ['return', 'reading'], 'revealed', 'story'), {
    missed: ['return', 'reading'], selected: 'reading', status: 'revealed',
  });
  assert.equal(resumeSpotError(lines, undefined, 'independent', 'story').status, 'right');
});

test('an interrupted exhausted attempt is revealed, with an outcome to persist on Continue', () => {
  assert.deepEqual(resumeSpotError(lines, ['outdated', 'return', 'reading'], undefined, 'story'), {
    missed: ['return', 'reading'], selected: 'reading', status: 'revealed',
  });
  assert.equal(resumeSpotError(lines, ['reading'], undefined, 'check').status, 'revealed');
  assert.equal(resumeSpotError(lines, undefined, undefined, 'story').status, 'answering');
});
