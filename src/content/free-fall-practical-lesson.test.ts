import test from 'node:test';
import assert from 'node:assert/strict';
import { responseMissCue } from '../session/measurement.ts';
import { dropFitPoints, dropFitReadings } from './motion/modelling-evidence.ts';
import { freeFall } from './motion/modelling.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';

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
  assert.equal(worked.body.length, 3);
  assert.match(worked.body[0], /v = 0.*−g/);
  assert.match(worked.body[1], /down is positive.*rise in height.*time squared/);
  assert.doesNotMatch(worked.body[1], /Double|g\/2/);
  assert.match(clean(worked.body[2]), /h = ½gt².*g\/2.*Double/);
  const old = { v: 2, lessonId: 'measuring-g', state: { ...startState, index: 1 } };
  const restored = parseProgress(JSON.stringify(old), freeFall);
  assert.equal(restored?.state.index, 1);
  assert.deepEqual(itemsOf(freeFall)[1], { kind: 'screen', screen: worked, phase: 'story' });
  const lab = freeFall.story.find(screen => screen.id === 'experiment');
  assert.ok(lab?.kind === 'lab' && lab.experiment === 'drop');
  assert.match(lab.body, /starts at release/);
  assert.match(lab.body, /stops at the first beam break/);
});

test('the practical critique gives the direction of the bias without resetting old work', () => {
  const explanation = freeFall.skillCheck.find(screen => screen.id === 'systematic');
  assert.ok(explanation?.kind === 'response' && 'criterion' in explanation.answer);
  assert.match(explanation.prompt, /fixed height.*30 ms before each release.*averaging/);
  assert.match(explanation.answer.criterion, /each time is 30 ms too long.*mean still includes the same 30 ms/);
  assert.match(explanation.why, /reduce random scatter.*does not remove the 30 ms/);
  assert.match(explanation.why, /too low/);
  assert.match(explanation.why, /release trigger.*first motion.*stop trigger.*first break/);
  assert.deepEqual(freeFall.story.map(screen => screen.id), ['apex', 'axis', 'base', 'turn', 'experiment', 'challenge']);
  assert.deepEqual(freeFall.skillCheck.map(screen => screen.id), ['fit', 'downward', 'systematic']);
  const fit = freeFall.skillCheck[0];
  assert.ok(fit.kind === 'response' && 'value' in fit.answer);
  assert.equal(fit.evidence, 'drop-fit-points');
  const [a,b]=dropFitPoints;
  assert.ok(Math.abs(2*(b.height-a.height)/(b.timeSquared-a.timeSquared)-fit.answer.value)<1e-12);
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

test('fitted line describes all five recorded drops; it is not the first-to-last chord', () => {
  const [a, b] = dropFitPoints;
  const slope = (b.height - a.height) / (b.timeSquared - a.timeSquared);
  const residuals = dropFitReadings.map(r => r.height - (a.height + slope * (r.timeSquared - a.timeSquared)));
  // Least squares with a free intercept: both normal equations must hold.
  assert.ok(Math.abs(residuals.reduce((sum, r) => sum + r, 0)) < 1e-12);
  assert.ok(Math.abs(residuals.reduce((sum, r, i) => sum + r * dropFitReadings[i].timeSquared, 0)) < 1e-12);
  assert.ok(residuals.some(r => r > 0.01) && residuals.some(r => r < -0.01));
  const fitTimes = new Set<number>(dropFitPoints.map(p => p.timeSquared));
  assert.ok(dropFitReadings.every(r => !fitTimes.has(r.timeSquared)));
  const q = freeFall.skillCheck[0];
  assert.ok(q.kind === 'response' && 'unit' in q.answer);
  assert.match(q.prompt, /calculate.*A and B/i, 'ask for the exact calculation that the existing tolerance grades');
  const first = dropFitReadings[0], last = dropFitReadings.at(-1)!;
  const rawG = 2 * (last.height-first.height)/(last.timeSquared-first.timeSquared);
  assert.ok(Math.abs(rawG - 9.25) < 1e-10);
  assert.match(responseMissCue(q, `${rawG} m/s²`)!, /outer drops/);
  assert.match(responseMissCue(q, '4.9 m/s²')!, /gradient/);
  assert.match(responseMissCue(q, '9.25 m/s')!, /unit/);
  assert.equal(responseMissCue(q, '9.8 m/s²'), undefined);
  assert.doesNotMatch(q.missCues!.map(c => c.cue).join(' '), /9\.8|9\.25|4\.9/);
});

test('a clock reading is not a velocity and a falling speed needs a sign', () => {
  const top = freeFall.story.find(screen => screen.id === 'base');
  const falling = freeFall.skillCheck.find(screen => screen.id === 'downward');
  assert.ok(top?.kind === 'response' && falling?.kind === 'response');
  assert.match(responseMissCue(top,'0 s') ?? '',/velocity.*zero/);
  assert.match(responseMissCue(top,'2 s') ?? '',/return/);
  assert.equal(responseMissCue(top,'1.00 s'),undefined);
  assert.match(responseMissCue(falling,'+4.9 m/s') ?? '',/speed.*positive/);
  assert.match(responseMissCue(falling,'−9.81 m/s') ?? '',/whole second/);
  assert.match(responseMissCue(falling,'−1.2 m/s') ?? '',/displacement/);
  assert.match(responseMissCue(falling,'4.9 m') ?? '',/unit/);
  assert.equal(responseMissCue(falling,'−4.9 m/s'),undefined);
  assert.doesNotMatch(falling.missCues!.map(c => c.cue).join(' '), /4\.9/);
});
