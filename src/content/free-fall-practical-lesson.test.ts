import test from 'node:test';
import assert from 'node:assert/strict';
import { freeFall } from './motion/modelling.ts';
import { parseProgress, startState } from '../session/logic.ts';

const clean = (text: string) => text.replace(/\s/g, ' ');

test('the apex opens with a prediction rather than giving away the acceleration', () => {
  const opening = freeFall.story[0];
  assert.ok(opening.kind === 'lab');
  assert.equal(opening.experiment, 'throw');
  assert.match(opening.body, /acceleration/);
  assert.doesNotMatch(opening.body, /downward acceleration|acceleration.*downwards|−9\.81|−g/);
});

test('the worked example comes before CP1 and uses t² as its horizontal coordinate', () => {
  const worked = freeFall.story[1];
  assert.ok(worked.kind === 'text');
  assert.equal(worked.body.length, 2);
  assert.match(worked.body[0], /v = 0/);
  assert.match(worked.body[1], /h = ½gt²/);
  assert.match(clean(worked.body[1]), /\(1\.50 − 0\.50\).*\(0\.30 − 0\.10\)/);
  assert.match(clean(worked.body[1]), /Double.*10 m\/s²/);
  const lab = freeFall.story.find(screen => screen.id === 'experiment');
  assert.ok(lab?.kind === 'lab' && lab.experiment === 'drop');
  assert.match(lab.body, /starts at release/);
  assert.match(lab.body, /first breaks the light gate/);
  assert.match(lab.body, /height against time squared/);
});

test('the practical critique gives the direction of the bias without resetting old work', () => {
  const explanation = freeFall.skillCheck.find(screen => screen.id === 'systematic');
  assert.ok(explanation?.kind === 'response' && 'criterion' in explanation.answer);
  assert.match(explanation.why, /too low/);
  assert.match(explanation.why, /release trigger/);
  assert.deepEqual(freeFall.story.map(screen => screen.id), ['apex', 'axis', 'base', 'turn', 'experiment', 'challenge']);
  assert.deepEqual(freeFall.skillCheck.map(screen => screen.id), ['fit', 'downward', 'systematic']);
  const fit = freeFall.skillCheck[0];
  assert.ok(fit.kind === 'response' && 'value' in fit.answer);
  assert.ok(Math.abs(fit.answer.value - 9.8) < 1e-12);
  const saved = { v: 2, lessonId: 'measuring-g', state: { ...startState, index: 7, picks: { fit: '9.8' } } };
  const restored = parseProgress(JSON.stringify(saved), freeFall);
  assert.equal(restored?.state.index, 7);
  assert.equal(restored?.state.picks.fit, '9.8');
});
