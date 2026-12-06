import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bankOf } from '../practice/bank.ts';
import { emptyMemory, recordAnswers } from '../practice/memory.ts';
import { nextInputOf } from '../practice/next.ts';
import { readyRefs } from '../session/progress.ts';
import { homePlan } from './plan.ts';

const today = '2026-12-06';
function plan(finished: string[], started: string[], mem = emptyMemory()) {
  return homePlan(nextInputOf({ finished: new Set(finished), started: new Set(started), lastRuns: {}, mem }, today), today);
}

test('Home resumes a lesson selected out of order instead of starting the first unfinished one', () => {
  assert.deepEqual(plan([], ['position-graph']), { lessonId: 'position-graph', priority: undefined });
  // Independent of the order the saved records loaded; completed replays are not new work.
  assert.equal(plan(['average-speed'], ['velocity-graph', 'position-graph', 'average-speed']).lessonId, 'position-graph');
});

test('urgent review stays first without taking the unfinished lesson out of Home', () => {
  const done = ['average-speed', 'distance-direction'];
  const old = recordAnswers(emptyMemory(), bankOf(done).map(it => ({ key: it.key, outcome: 'independent' })), [], '2026-10-01');
  const result = plan(done, ['velocity-graph'], old);
  assert.equal(result.priority?.kind, 'review');
  assert.equal(result.lessonId, 'velocity-graph');
});

test('Home still starts the first new lesson or shows the all-done card', () => {
  assert.equal(plan([], []).lessonId, 'average-speed');
  assert.equal(plan(['average-speed'], ['average-speed']).lessonId, 'distance-direction');
  assert.equal(plan(readyRefs.map(x => x.r.id), []).lessonId, undefined);
});
