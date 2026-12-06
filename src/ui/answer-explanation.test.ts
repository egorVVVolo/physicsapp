import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerExplanation, asAnswerSentence, measurementReference, shownMeasurement } from './answer-explanation.ts';
import { workout } from '../content/motion/workout-lesson.ts';
import { lessons } from '../content/lessons.ts';
import { checkMeasurement } from '../session/measurement.ts';

test('a one-line reason is visible without a redundant disclosure', () => {
  const why = 'The slope and the velocity are both zero.';
  assert.deepEqual(answerExplanation(why), { reason: why });
  assert.deepEqual(answerExplanation(), {});
});

test('a short two-part reason keeps the observation and its physical conclusion together', () => {
  const reason = 'Its position stays at 7 m throughout the interval.';
  const detail = 'The slope and the velocity are both zero.';
  const why = `${reason} ${detail}`;
  assert.deepEqual(answerExplanation(why), { reason: why });
});

test('a marked exam part keeps its complete reasoning behind Why? without a spoiler or empty control', () => {
  const why = 'The slope and the velocity are both zero.';
  assert.deepEqual(answerExplanation(why, 'The line is flat.', false), { detail: why });
  assert.deepEqual(answerExplanation(' ', undefined, false), {});
});

test('long working begins with a complete original sentence and preserves decimals and all later lines', () => {
  const reason = 'The fitted line goes through (0.10 s², 0.49 m) and (0.30 s², 1.47 m).';
  const detail = 'These are positions on the fitted line, not two extra measurements. Take the rise over run and double the gradient.';
  assert.deepEqual(answerExplanation(reason + ' ' + detail), { reason, detail });
  const special = 'Read the axes, e.g. Position is shown in metres. From the last and first readings calculate the rise, then divide by the interval.';
  assert.match(answerExplanation(special + ' Compare the slope with a second method.').reason!, /shown in metres\.$/);
});

test('a deliberately authored lead preserves the full working and does not repeat identical copy', () => {
  for (const id of ['cp1-raw-g','encoder']) {
    const s = workout.skillCheck.find(it => it.id === id);
    assert.ok(s?.kind === 'response');
    const result = answerExplanation(s.why, s.feedback);
    assert.equal(result.reason,s.feedback);
    assert.equal(result.detail,s.why);
  }
  assert.deepEqual(answerExplanation('Compare the signs.', 'Compare the signs.'), { reason:'Compare the signs.',detail:undefined });
});

test('released choices keep authored punctuation when joined to another sentence', () => {
  assert.equal(asAnswerSentence('It stays at 7 m, with zero velocity.'), 'It stays at 7 m, with zero velocity.');
  assert.equal(asAnswerSentence('16 m'), '16 m.');
  assert.equal(asAnswerSentence('Ask “Why?”'), 'Ask “Why?”');
  assert.equal(asAnswerSentence(' '), '');
});

test('released reference fits the precision requested and does not change grade tolerance', () => {
  assert.equal(measurementReference({ value: Math.sqrt(48), unit: 'm/s', tolerance: 0.051 }, 'Calculate to one decimal place.'), '6.9 m/s');
  assert.equal(measurementReference({ value: -4.905, unit: 'm/s', tolerance: 0.101 }, 'Give it to two significant figures.'), '−4.9 m/s');
  assert.equal(measurementReference({ value: 9.78768, unit: 'm/s²', tolerance: 0.15 }, 'Find g.'), '9.8 m/s²');
  const clearance = { value: 2.38000000004, unit: 'm', tolerance: 0.03 };
  assert.equal(shownMeasurement(clearance, 'Give it in metres.', 'The ball reaches the wall in 2 s.'), 'Answer: 2.38 m.');
});

test('a concise reason may already give the whole signed reference', () => {
  const distance = { value: 16, unit: 'm', tolerance: 0.1 };
  assert.equal(shownMeasurement(distance, 'Find the displacement.', 'The trapezium gives a displacement of 16 m.'), undefined);
  assert.equal(shownMeasurement(distance, 'Find the displacement.', 'The trace reaches −16 m/s.'), 'Answer: 16 m.');
});

test('every numerical reference in the published lessons is accepted by the unchanged grader', () => {
  let checked = 0;
  for (const lesson of Object.values(lessons)) {
    for (const screen of [...lesson.story, ...lesson.skillCheck]) {
      if (screen.kind !== 'response' || !('unit' in screen.answer)) continue;
      const reference = measurementReference(screen.answer, screen.prompt);
      assert.ok(checkMeasurement(reference, screen.answer), `${lesson.id}/${screen.id} rejects displayed ${reference}`);
      checked += 1;
    }
  }
  assert.ok(checked > 20);
});
