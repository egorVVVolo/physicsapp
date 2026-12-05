import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { puzzleQuestionId } from '../session/puzzle.ts';
import { bankOf, examCardsOf } from './bank.ts';
import { spreadLessons, whenText } from './review.ts';

test('the bank: graded questions that stand alone; no puzzle question, estimate or exam card', () => {
  const bank = bankOf(['f-ma', 'momentum']);
  assert.ok(bank.length > 10);
  for (const it of bank) {
    assert.notEqual(it.screen.id, puzzleQuestionId(lessons[it.lessonId]));
    assert.notEqual(it.screen.kind, 'estimate');
    assert.equal(it.key, `${it.lessonId}/${it.screen.id}`);
  }
  assert.equal(new Set(bank.map((it) => it.key)).size, bank.length);
  assert.equal(examCardsOf(['f-ma']).length, 1);
  assert.deepEqual(bankOf(['nope']), []);
});

test('spread: never two of one lesson in a row when it can be helped', () => {
  const spread = spreadLessons([...bankOf(['f-ma']).slice(0, 2), ...bankOf(['momentum']).slice(0, 2)]);
  assert.deepEqual(spread.map((it) => it.lessonId), ['f-ma', 'momentum', 'f-ma', 'momentum']);
});

test('when text', () => {
  assert.equal(whenText('2026-11-26', '2026-11-25'), 'tomorrow');
  assert.equal(whenText('2026-11-28', '2026-11-25'), 'in 3 days');
  assert.equal(whenText('2026-11-25', '2026-11-25'), 'today');
});

test('Revise rows: a level opens with its first finished lesson', async () => {
  const { levelRows, levelLine } = await import('./reviseRows.ts');
  const rows = levelRows(new Set(['average-speed']));
  const questions = bankOf(['average-speed']).length;
  assert.equal(rows.length, 6);
  assert.deepEqual([rows[0].open, rows[0].lessonsDone, rows[0].questions], [true, 1, questions]);
  assert.equal(levelLine(rows[0]), `${questions} questions · 1 lesson done`);
  assert.equal(rows[1].open, false);
  assert.equal(levelLine(rows[1]), 'Finish a lesson in Forces first');
});
