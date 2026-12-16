import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { itemsOf, parseProgress, startState, type LessonState } from '../session/logic.ts';
import { readyRefs } from '../session/progress.ts';
import { homePlan, lessonPosition, nextClockChange } from './plan.ts';

const all = readyRefs.map(({ r }) => r.id);
function plan(done: string[], started: string[]) {
  return homePlan({ finished: new Set(done), started: new Set(started), saved: {} });
}

test('Home keeps legacy drafts in course order and never picks a cover, replay or missing lesson', () => {
  assert.deepEqual(plan([], []), { kind: 'lesson', lessonId: 'average-speed' });
  assert.deepEqual(plan([], ['position-graph']), { kind: 'lesson', lessonId: 'position-graph' });
  assert.deepEqual(plan(['average-speed'], ['average-speed', 'retired']), { kind: 'lesson', lessonId: 'distance-direction' });
  assert.deepEqual(plan(['average-speed'], ['velocity-graph', 'position-graph', 'average-speed']), { kind: 'lesson', lessonId: 'position-graph' });
});

test('Home resumes the most recently saved unfinished lesson, not the earliest draft', () => {
  const saved = {
    'average-speed': { index: 4, finished: false, updatedAt: 4000 },
    'position-graph': { index: 3, finished: false, updatedAt: 2000 },
    'velocity-graph': { index: 2, finished: false, updatedAt: 3000 },
  };
  const state = { started: new Set(Object.keys(saved)), finished: new Set(['average-speed']), saved };
  assert.deepEqual(homePlan(state), { kind: 'lesson', lessonId: 'velocity-graph' });
  assert.deepEqual(homePlan({ ...state, saved: { ...saved,
    'position-graph': { ...saved['position-graph'], updatedAt: 3000 },
  } }), { kind: 'lesson', lessonId: 'position-graph' });
  assert.deepEqual(homePlan({ ...state, saved: { ...saved,
    'velocity-graph': { ...saved['velocity-graph'], updatedAt: Number.NaN },
  } }), { kind: 'lesson', lessonId: 'position-graph' });
});

test('completed course uses a separate check for new practice availability', () => {
  assert.deepEqual(plan(all, ['average-speed']), { kind: 'complete' });
});
test('the first screen shows authored time, then names the actual story activity or chapter', () => {
  const first = lessons['average-speed'];
  assert.deepEqual(lessonPosition(first, undefined), { action: 'Start', line: 'About 7 min' });
  assert.deepEqual(lessonPosition(first, { index: 0, finished: false }), { action: 'Start', line: 'About 7 min' });
  assert.equal(lessonPosition(first, { index: 1, finished: false }).line, 'Experiment');
  assert.equal(lessonPosition(first, { index: 4, finished: false }).line, 'Lesson practice');
  const force = lessons['f-ma'];
  const index = force.story.findIndex(screen => screen.id === force.chapters[1].from);
  assert.deepEqual(lessonPosition(force, { index, finished: false }), { action: 'Continue', line: 'Chapter 2 of 3' });
});

test('Home identifies Skill check splash, answers and the separate challenge in every lesson', () => {
  for (const id of all) {
    const lesson = lessons[id];
    for (const [index, item] of itemsOf(lesson).entries()) {
      if (index === 0) continue;
      const saved = { index, finished: false };
      const position = lessonPosition(lesson, saved);
      assert.equal(position.action, 'Continue', id + ':' + index);
      if (item.kind === 'checkIntro' || item.phase === 'check') assert.equal(position.line, 'Skill check', id + ':' + index);
      else if (item.screen === lesson.challenge) assert.equal(position.line, 'Optional challenge', id);
      else assert.doesNotMatch(position.line, /Skill check|Optional challenge|Step \d+ of /, id + ':' + index);
    }
    assert.equal(lessonPosition(lesson, { index: itemsOf(lesson).length, finished: false }).line, 'Saved lesson', id);
  }
});

test('older F = ma saves read from the mapped item, not the last chapter', () => {
  const lesson = lessons['f-ma'];
  const legacy = lesson.resumeFrom;
  assert.ok(legacy);
  const items = itemsOf(lesson);
  for (const [index, label] of [[lesson.story.length, 'Skill check'], [items.length - 1, 'Optional challenge']] as const) {
    const oldIndex = legacy.indices.indexOf(index);
    assert.ok(oldIndex >= 0);
    const raw: string = JSON.stringify({v: 2, lessonId: lesson.id, revision: legacy.revision,
      state: { ...startState, index: oldIndex }, updatedAt: 123});
    const saved: LessonState | undefined = parseProgress(raw, lesson)?.state;
    assert.ok(saved);
    assert.equal(saved.index, index);
    assert.equal(lessonPosition(lesson, saved).line, label);
  }
});

test('refresh the greeting and streak at each local boundary, including the first day of a year', () => {
  for (const [hour, next] of [[0, 5], [4, 5], [5, 12], [11, 12], [12, 18], [17, 18], [18, 24], [23, 24]]) {
    assert.equal(nextClockChange(new Date(2026, 11, 31, hour, 59, 59, 850)), new Date(2026, 11, 31, next).getTime());
  }
});
