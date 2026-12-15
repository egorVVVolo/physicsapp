import assert from 'node:assert/strict';
import test from 'node:test';
import { checkMeasurement, responseMissCue } from '../session/measurement.ts';
import { vectors, workout } from './motion/flight.ts';
import { motionResponseDisplay } from './motion/response-display.ts';

function projected(lesson: typeof vectors, id: string) {
  const raw = lesson.skillCheck.find(q => q.id === id);
  assert.ok(raw?.kind === 'response');
  const before = JSON.stringify(raw);
  const shown = motionResponseDisplay(lesson.id, raw);
  const review = motionResponseDisplay(lesson.id, { ...raw, id: id + '|Monday' });
  assert.deepEqual(review, { ...shown, id: id + '|Monday' });
  assert.equal(JSON.stringify(raw), before);
  assert.deepEqual({ ...shown, prompt: raw.prompt, why: raw.why }, raw);
  assert.ok('value' in shown.answer);
  return { shown, answer: shown.answer };
}

test('the 30° reference gives both factors but leaves the projection and sign to the learner', () => {
  const glider = projected(vectors, 'north-ref');
  const beacon = projected(workout, 'beacon');
  const reference = glider.shown.prompt.split('\n').at(-1);
  assert.equal(beacon.shown.prompt.split('\n').at(-1), reference);
  assert.match(reference!, /^sin\s30°=0\.5\s+cos\s30°≈0\.866$/);
  for (const { shown } of [glider, beacon]) {
    assert.doesNotMatch(shown.prompt, /×|opposite|adjacent|use sine|9\s*km|10\s*m\b/i);
  }
  assert.match(glider.shown.prompt, /east.*km/i);
  assert.match(beacon.shown.prompt, /east–west component \(m\).*east.*positive/i);
  assert.equal(checkMeasurement('9 km', glider.answer), true);
  assert.equal(checkMeasurement('−10 m', beacon.answer), true);
  assert.equal(checkMeasurement('10 m', beacon.answer), false);
  assert.match(responseMissCue(glider.shown, '15.588 km')!, /north component/);
  assert.match(responseMissCue(beacon.shown, '10 m')!, /west is negative/);
  assert.match(responseMissCue(beacon.shown, '−17.32 m')!, /north component/);
  assert.match(glider.shown.why, /opposite.*sin.*9\s*km/);
  assert.doesNotMatch(glider.shown.why, /calculator/i);
});

test('each squared time stays with its recorded height, without exposing the gradient', () => {
  const { shown, answer } = projected(workout, 'drop-data');
  assert.match(shown.prompt, /from rest.*t²,\s*h/);
  assert.deepEqual(shown.prompt.split('\n').slice(1, 3), ['(0.05 s², 0.246 m)', '(0.25 s², 1.226 m)']);
  assert.match(shown.prompt, /gradient/);
  assert.doesNotMatch(shown.prompt, /0\.98|4\.9|9\.8|double/i);
  const g = 2 * (1.226 - 0.246) / (0.25 - 0.05);
  assert.equal(checkMeasurement(g.toFixed(1) + ' m/s²', answer), true);
  assert.equal(checkMeasurement('9.8 m/s', answer), false);
  assert.match(responseMissCue(shown, '4.9 m/s²')!, /half of g/);
});

test('a visual reference cannot leak into a different task or a same-named card in another lesson', () => {
  const glider = vectors.skillCheck.find(q => q.id === 'north-ref');
  const other = vectors.skillCheck.find(q => q.id === 'result');
  assert.ok(glider?.kind === 'response' && other?.kind === 'response');
  assert.equal(motionResponseDisplay(workout.id, glider), glider);
  assert.equal(motionResponseDisplay(vectors.id, other), other);
});
