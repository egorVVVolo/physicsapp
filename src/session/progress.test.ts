import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { questionIds } from '../content/types.ts';
import { continueInfo, continueLine, greeting, levelCounts, longDate, nextLessonId, pickOfDay, readyRefs, stampOf } from './progress.ts';
import { itemsOf, type Outcome, type Run } from './logic.ts';

const run = (lessonId: string, over: Record<string, Outcome> = {}): Run => ({
  at: 0, ms: 0, wrong: {}, prediction: null, feel: null, marks: {},
  outcomes: { ...Object.fromEntries(lessons[lessonId].skillCheck.flatMap(questionIds).map((id) => [id, 'independent' as Outcome])), ...over },
});

test('the next lesson is the first never finished, in course order', () => {
  assert.equal(nextLessonId(new Set()), 'average-speed');
  assert.equal(nextLessonId(new Set(['average-speed', 'distance-direction'])), 'position-graph');
  assert.equal(nextLessonId(new Set(readyRefs.map((x) => x.r.id))), undefined);
});

test('where you are in a lesson: chapter and minutes left', () => {
  const L = lessons['f-ma'];
  assert.equal(continueLine(L, undefined), `~${L.minutes} min`);
  assert.deepEqual(continueInfo(L, undefined).shares, [0, 0, 0]);
  const mid = L.story.findIndex((s) => s.id === L.chapters[1].from) + 1;
  const info = continueInfo(L, { index: mid, finished: false });
  assert.deepEqual([info.started, info.chapter, info.chapters], [true, 2, 3]);
  assert.equal(info.minutesLeft, Math.round(L.minutes * (1 - mid / itemsOf(L).length)));
  assert.equal(continueLine(L, { index: mid, finished: false }), `Chapter 2 of 3 · ~${info.minutesLeft} min left`);
  // one bar per chapter: the first done, the second begun, the third untouched
  const [first, second, third] = info.shares;
  assert.equal(first, 1);
  assert.ok(second > 0 && second < 1);
  assert.equal(third, 0);
  // in the Skill check: the last chapter, at least a minute, every bar full
  assert.deepEqual(continueInfo(L, { index: itemsOf(L).length - 1, finished: false }).shares, [1, 1, 1]);
  assert.equal(continueInfo(L, { index: itemsOf(L).length - 1, finished: false }).chapter, 3);
  assert.equal(continueInfo(L, { index: itemsOf(L).length - 1, finished: false }).minutesLeft, 1);
  // a finished lesson counts as not started (replay from the beginning)
  assert.equal(continueInfo(L, { index: 5, finished: true }).started, false);
});


test('levels at a glance', () => {
  const c = levelCounts(new Set(['average-speed', 'hooke']));
  assert.equal(c.length, 6);
  assert.deepEqual(c[0], { levelId: 'motion', title: 'Motion', done: 1, total: 10 });
  assert.equal(c[5].done, 1);
});

test('greeting, date and the pick of the day', () => {
  assert.equal(greeting(4), 'Good evening');
  assert.equal(greeting(5), 'Good morning');
  assert.equal(greeting(12), 'Good afternoon');
  assert.equal(greeting(18), 'Good evening');
  assert.equal(longDate(new Date(2026, 10, 22)), 'Sunday, 22 November');
  assert.equal(pickOfDay([], '2026-11-25'), undefined);
  assert.equal(pickOfDay(['a', 'b', 'c'], '2026-11-25'), pickOfDay(['a', 'b', 'c'], '2026-11-25'));
  assert.notEqual(pickOfDay(['a', 'b'], '2026-11-25'), pickOfDay(['a', 'b'], '2026-11-26'));
});

test('stamps from the latest run', () => {
  assert.equal(stampOf('f-ma', undefined), 'none');
  assert.equal(stampOf('f-ma', run('f-ma')), 'independent');
  const ids = lessons['f-ma'].skillCheck.flatMap(questionIds);
  assert.equal(stampOf('f-ma', run('f-ma', { [ids[0]]: 'assisted' })), 'assisted');
  assert.equal(stampOf('f-ma', run('f-ma', Object.fromEntries(ids.map((id) => [id, 'revealed' as Outcome])))), 'revealed');
});



test('chapterless Motion lessons name the actual saved step, including the last screen', () => {
  const chapterless = Object.values(lessons).filter(l => l.edition === 'motion' && !l.chapters.length);
  assert.ok(chapterless.some(l => l.id === 'position-graph'));
  assert.ok(chapterless.some(l => l.id === 'motion-workout'));
  for (const l of chapterless) {
    const total = itemsOf(l).length;
    assert.equal(continueLine(l, undefined), `~${l.minutes} min`);
    for (const index of [1, l.story.length, total - 1]) {
      const expectedLeft = Math.max(1, Math.round(l.minutes * (1 - index / total)));
      assert.equal(continueLine(l, { index, finished: false }), `Step ${index + 1} of ${total} · ~${expectedLeft} min left`);
    }
    assert.equal(continueLine(l, { index: total, finished: true }), `~${l.minutes} min`);
  }
});
