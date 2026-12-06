import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { outcomeOf } from './logic.ts';
import { resumeQuestion } from './question-resume.ts';

const options = [{ id: 'b' }, { id: 'key', correct: true }, { id: 'a' }];
test('a story miss uses stable option IDs, remains hidden, and uses the one remaining retry', () => {
  const state = resumeQuestion(options, ['old-id', 'key', 'a', 'a'], undefined, 'story');
  deepEqual(state, { wrong: ['a'], selected: null, status: 'answering' });
  equal(outcomeOf(state.wrong.length, 'story'), 'assisted');
});

test('exhausted story and check attempts reveal instead of allowing an extra go', () => {
  deepEqual(resumeQuestion(options, ['a', 'b'], undefined, 'story'),
    { wrong: ['a', 'b'], selected: 'b', status: 'revealed' });
  deepEqual(resumeQuestion(options, ['b'], undefined, 'check'),
    { wrong: ['b'], selected: 'b', status: 'revealed' });
});

test('an existing outcome stands, including v2 outcomes without usable attempt IDs', () => {
  deepEqual(resumeQuestion(options, ['old-id'], 'revealed', 'story'),
    { wrong: [], selected: null, status: 'revealed' });
  deepEqual(resumeQuestion(options, ['a'], 'assisted', 'story'),
    { wrong: ['a'], selected: 'key', status: 'right' });
  deepEqual(resumeQuestion(options, undefined, 'independent', 'check'),
    { wrong: [], selected: 'key', status: 'right' });
});

test('a fresh or stale-only log never preselects or reveals the correct target', () => {
  deepEqual(resumeQuestion(options, ['old-id'], undefined, 'check'),
    { wrong: [], selected: null, status: 'answering' });
});
