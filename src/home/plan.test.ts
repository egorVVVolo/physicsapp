import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { bankOf } from '../practice/bank.ts';
import { emptyMemory, recordAnswers } from '../practice/memory.ts';
import { readyRefs } from '../session/progress.ts';
import { homePlan, lessonPosition, nextClockChange } from './plan.ts';

const today = '2026-12-06';
const all = readyRefs.map(({ r }) => r.id);
function plan(done: string[], started: string[], memory = emptyMemory(), registered = done) {
  return homePlan({ finished: new Set(done), started: new Set(started), registeredFinished: new Set(registered), memory }, today);
}

test('Home chooses one unfinished lesson in course order, never a cover, replay or missing lesson', () => {
  assert.deepEqual(plan([], []), { kind: 'lesson', lessonId: 'average-speed' });
  assert.deepEqual(plan([], ['position-graph']), { kind: 'lesson', lessonId: 'position-graph' });
  assert.deepEqual(plan(['average-speed'], ['average-speed', 'retired']), { kind: 'lesson', lessonId: 'distance-direction' });
  assert.deepEqual(plan(['average-speed'], ['velocity-graph', 'position-graph', 'average-speed']), { kind: 'lesson', lessonId: 'position-graph' });
});

test('overdue questions never replace the unfinished or new lesson', () => {
  const done = ['average-speed', 'distance-direction'];
  const old = recordAnswers(emptyMemory(), bankOf(done).map(it => ({ key: it.key, outcome: 'independent' })), [], '2026-10-01');
  assert.deepEqual(plan(done, ['velocity-graph'], old), { kind: 'lesson', lessonId: 'velocity-graph' });
  assert.deepEqual(plan(done, [], old), { kind: 'lesson', lessonId: 'position-graph' });
});

test('completed course offers practice only when its route can actually play a set', () => {
  assert.deepEqual(plan(all, ['average-speed']), { kind: 'complete', practiceAvailable: true });
  assert.deepEqual(plan(all, [], emptyMemory(), []), { kind: 'complete', practiceAvailable: false });
  const answers = bankOf(all).map(it => ({ key: it.key, outcome: 'independent' as const }));
  const caughtUp = recordAnswers(recordAnswers(emptyMemory(), answers, [], '2026-12-05'), answers, [], today);
  assert.deepEqual(plan(all, [], caughtUp), { kind: 'complete', practiceAvailable: false });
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
