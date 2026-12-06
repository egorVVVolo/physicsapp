import assert from 'node:assert/strict';
import test from 'node:test';
import { tripBreaks, tripDisplacement, tripDistance } from '../physics/kinematics.ts';
import { checkBuild, solvedFilled } from '../session/build.ts';
import { velocityAssessment } from './motion/velocity-assessment.ts';

test('the signed-area exam uses a genuine reversal and asks for distance over a fresh interval', () => {
  const exam = velocityAssessment.at(-1);
  assert.ok(exam?.kind === 'examCard' && exam.fig?.kind === 'graph');
  const trip = exam.fig.lines[0].trip;
  assert.deepEqual(tripBreaks(0, 10, trip), [2, 4, 8]);
  assert.equal(tripDisplacement(0, 8, trip), -2);
  assert.equal(tripDistance(0, 10, trip), 22);
  assert.equal(exam.parts.reduce((marks, part) => marks + part.marks, 0), 4);
  assert.equal(exam.parts.at(-1)?.kind, 'choice');
  const distance = exam.parts.at(-1);
  assert.ok(distance?.kind === 'choice');
  assert.equal(distance.options.find(option => option.correct)?.label, '22\u00a0m');
});

test('the displacement build gives independent credit for each area read from the graph', () => {
  const exam = velocityAssessment.at(-1);
  assert.ok(exam?.kind === 'examCard');
  const part = exam.parts.find(item => item.kind === 'build');
  assert.ok(part?.kind === 'build');
  const screen = { ...part.build, kind: 'build' as const, id: part.id, prompt: part.text, why: part.why };
  const correct = solvedFilled(screen);
  assert.deepEqual(checkBuild(screen, correct), { ok: true, wrongBoxes: [] });
  assert.equal(screen.result.value, -2);
  assert.equal(part.marks, Object.keys(correct).length);
  assert.deepEqual(checkBuild(screen, { ...correct, west: 'negative-sign' }), { ok: false, wrongBoxes: ['west'] });
  assert.deepEqual(checkBuild(screen, { ...correct, east: 'rectangle-only' }), { ok: false, wrongBoxes: ['east'] });
});
