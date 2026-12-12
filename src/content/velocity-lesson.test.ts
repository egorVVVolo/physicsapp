import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from './lessons.ts';
import { parseProgress, startState } from '../session/logic.ts';

const lesson = lessons['velocity-graph'];

test('the velocity lesson models the graph before asking learners to construct and critique it', () => {
  assert.deepEqual(lesson.story.map(screen => screen.id), ['air-track', 'brake-slope', 'sketch-velocity', 'turn', 'area-reasoning']);
  assert.ok(lesson.story.some(screen => screen.kind === 'spotError'));
  // After a miss only the heading remains. The puck is also at rest at 4 s.
  const prediction = lesson.story.find(screen => screen.id === 'turn');
  assert.ok(prediction?.kind === 'lab');
  assert.match(prediction.title, /8\s+s/);
});

test('revision 5 checkpoints resume at the equivalent screen', () => {
  const snapshot = { v: 2, lessonId: lesson.id, revision: 5, state: { ...startState, index: 2 }, updatedAt: 1 };
  assert.equal(parseProgress(JSON.stringify(snapshot), lesson)?.state.index, 3);
  assert.equal(parseProgress(JSON.stringify({ ...snapshot, state: { ...startState, index: 5 } }), lesson)?.state.index, 7);
});
