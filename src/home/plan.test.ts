import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { readyRefs } from '../session/progress.ts';
import { homePlan, lessonPosition, nextClockChange } from './plan.ts';

const all = readyRefs.map(({ r }) => r.id);
function plan(done: string[], started: string[]) {
  return homePlan({ finished: new Set(done), started: new Set(started) });
}

test('Home chooses one unfinished lesson in course order, never a cover, replay or missing lesson', () => {
  assert.deepEqual(plan([], []), { kind: 'lesson', lessonId: 'average-speed' });
  assert.deepEqual(plan([], ['position-graph']), { kind: 'lesson', lessonId: 'position-graph' });
  assert.deepEqual(plan(['average-speed'], ['average-speed', 'retired']), { kind: 'lesson', lessonId: 'distance-direction' });
  assert.deepEqual(plan(['average-speed'], ['velocity-graph', 'position-graph', 'average-speed']), { kind: 'lesson', lessonId: 'position-graph' });
});

test('completed course uses a separate check for new practice availability', () => {
  assert.deepEqual(plan(all, ['average-speed']), { kind: 'complete' });
});
test('the first screen shows authored time, then the actual saved chapter or step', () => {
  const first = lessons['average-speed'];
  assert.deepEqual(lessonPosition(first, undefined), { action: 'Start', line: 'About 7 min' });
  assert.deepEqual(lessonPosition(first, { index: 0, finished: false }), { action: 'Start', line: 'About 7 min' });
  assert.match(lessonPosition(first, { index: 3, finished: false }).line, /^Step 4 of \d+$/);
  const force = lessons['f-ma'];
  const index = force.story.findIndex(screen => screen.id === force.chapters[1].from);
  assert.deepEqual(lessonPosition(force, { index, finished: false }), { action: 'Continue', line: 'Chapter 2 of 3' });
});

test('refresh the greeting and streak at each local boundary, including the first day of a year', () => {
  for (const [hour, next] of [[0, 5], [4, 5], [5, 12], [11, 12], [12, 18], [17, 18], [18, 24], [23, 24]]) {
    assert.equal(nextClockChange(new Date(2026, 11, 31, hour, 59, 59, 850)), new Date(2026, 11, 31, next).getTime());
  }
});
