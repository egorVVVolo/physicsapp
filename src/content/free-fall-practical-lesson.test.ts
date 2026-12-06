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
  assert.match(worked.body[1], /same downward acceleration/);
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

test('late timing feedback distinguishes a moving interval from fixed-height timing bias', () => {
  const challenge = freeFall.story.find(screen => screen.kind === 'challenge');
  assert.ok(challenge?.kind === 'challenge');
  assert.match(challenge.solution, /u₀t/);
  assert.match(challenge.solution, /same release-to-gate height.*shorter.*too high/);
});

test('the practical lab draft is retained without permitting arbitrary lab picks', () => {
  const save = (picks: Record<string, string>) => JSON.stringify({
    v: 2, lessonId: 'measuring-g', state: { ...startState, index: 4, picks },
  });
  assert.equal(parseProgress(save({ experiment: 'drop:v1:draft' }), freeFall)?.state.picks.experiment, 'drop:v1:draft');
  assert.equal(parseProgress(save({ apex: 'invalid-lab-key' }), freeFall), null);
});
