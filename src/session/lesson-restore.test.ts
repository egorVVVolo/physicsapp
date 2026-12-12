import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { itemsOf, parseProgress, startState } from './logic.ts';
import { writeResponseDraft } from './response-draft.ts';

function resume(id: string, step: string, saved: object) {
  const lesson = lessons[id];
  const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === step);
  assert.ok(index >= 0);
  const state = { ...startState, index, activeMs: 12000, ...saved };
  return parseProgress(JSON.stringify({ v: 2, lessonId: id, revision: lesson.progressRevision, updatedAt: 12345, state }), lesson);
}

test('bad optional drafts cannot reach a string-only text field or destroy other saved work', () => {
  const good = writeResponseDraft('A constant gradient.', false);
  for (const bad of [false, 0, 3, ['2'], null, {value: '1'}]) {
    const saved = resume('constant-acceleration', 'gate', {
      picks: { gate: bad, assume: good }, outcomes: { 'without-time': 'revealed' },
      wrong: { 'without-time': ['4'], base: [3] }, marks: { 'without-time': [0, 1] },
    });
    assert.ok(saved);
    assert.deepEqual(saved.state.picks, { assume: good });
    assert.deepEqual(saved.state.outcomes, { 'without-time': 'revealed' });
    assert.deepEqual(saved.state.wrong, { 'without-time': ['4'] });
    assert.deepEqual(saved.state.marks, { 'without-time': [0, 1] });
    assert.equal(saved.state.activeMs, 12000);
    assert.equal(saved.updatedAt, 12345);
    for (const [lesson, id] of [['position-graph', 'sled-tangent'], ['another-seat', 'frame-sign'], ['work', 'hook']]) {
      assert.deepEqual(resume(lesson, id, { picks: { [id]: bad } })?.state.picks, {});
    }
  }
});

test('a damaged grade cannot be unpacked in a lesson, silently re-scored or replaced on first tap', () => {
  for (const mark of [false, 2, '0/1', null, {value: 1}, [], [1], [1, 1, 1], ['0', '1'], [1.25, 2], [1, 0], [3, 2], [-1, 1]]) {
    assert.equal(resume('average-speed', 'challenge', {
      outcomes: { 'photo-speed-si': 'independent' }, marks: { 'photo-speed-si': mark },
    }), null);
  }
  for (const marks of [false, 42, '0/1', [[0, 1]]]) {
    assert.equal(resume('average-speed', 'challenge', {marks}), null);
  }
  for (const marks of [undefined, {}, { 'photo-speed-si': [1, 1] }]) {
    assert.deepEqual(resume('average-speed', 'challenge', {marks})?.state.marks, marks);
  }
  const partial = { 'stop-at-seven': [0, 1], 'sled-tangent': [1, 2] };
  assert.deepEqual(resume('position-graph', 'sled-tangent', {marks: partial})?.state.marks, partial);
});
