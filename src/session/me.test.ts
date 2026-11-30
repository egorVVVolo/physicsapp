import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courseCaption, streakWords, weekOf, lessonWord, shortLevel } from './me.ts';

test('the week of the streak widget: Monday first, done, today and the future marked', () => {
  // 30 November 2026 is a Monday; 3 December a Thursday
  const w = weekOf({ days: ['2026-11-29', '2026-11-30', '2026-12-02'] }, '2026-12-03');
  assert.deepEqual(w.map((d) => d.letter).join(''), 'MTWTFSS');
  assert.equal(w[0].key, '2026-11-30');
  assert.deepEqual(w.map((d) => d.done), [true, false, true, false, false, false, false]);
  assert.deepEqual(w.map((d) => d.today), [false, false, false, true, false, false, false]);
  assert.deepEqual(w.map((d) => d.future), [false, false, false, false, true, true, true]);
  assert.equal(weekOf({ days: [] }, '2026-12-06')[6].today, true, 'Sunday is the last day of its week');
});

test('streak words: a run, a pause, nothing yet', () => {
  assert.deepEqual(streakWords(6, true), { big: '6 days', small: 'in a row' });
  assert.equal(streakWords(1, true).big, '1 day');
  assert.equal(streakWords(0, true).big, 'Paused');
  assert.equal(streakWords(0, false).big, 'No streak yet');
});

test('the line under the columns', () => {
  const lv = (a: number, b: number, c: number) => [
    { title: 'Motion', done: a, total: 6 },
    { title: 'Forces', done: b, total: 4 },
    { title: 'Energy', done: c, total: 4 },
  ];
  const plain = (days: number | null, ...n: [number, number, number]) => {
    const c = courseCaption(lv(...n), days);
    return [c.main, ...c.parts].join(' | ').replaceAll(' ', ' ');
  };
  assert.equal(plain(164, 6, 2, 0), '8 of 14 lessons | Motion done | Forces half way | exam in 164 days');
  assert.equal(plain(null, 0, 0, 0), '0 of 14 lessons | Start with Motion');
  assert.equal(plain(1, 3, 0, 0), '3 of 14 lessons | Motion half way | exam in 1 day');
  assert.equal(plain(0, 2, 0, 0), '2 of 14 lessons | Motion 2 of 6');
  assert.equal(plain(null, 6, 4, 0), '10 of 14 lessons | Motion and Forces done | Energy next');
  assert.equal(plain(30, 6, 4, 4), 'All 14 lessons done | exam in 30 days');
});

test('the word beside a lesson: memory once finished, else where it stands', () => {
  assert.equal(lessonWord('done', false, 'secure'), 'Secure');
  assert.equal(lessonWord('gold', false, 'fading'), 'Fading');
  assert.equal(lessonWord('done', false, 'learning'), 'Learning');
  assert.equal(lessonWord('open', true, 'learning'), 'In progress');
  assert.equal(lessonWord('next', false, 'learning'), 'Not started');
  assert.equal(lessonWord('locked', false, 'not-started'), 'Locked');
  assert.equal(shortLevel('momentum-moments', 'Momentum and moments'), 'Moments');
  assert.equal(shortLevel('forces', 'Forces'), 'Forces');
});
