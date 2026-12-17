import assert from 'node:assert/strict';
import test from 'node:test';
import { densityAndUpthrust } from '../../content/density-and-upthrust.ts';
import { viscousDrag } from '../../content/viscous-drag.ts';
import { fixed, sig } from '../../physics/format.ts';
import { depthTrial, fluidComparison, warmTrial, WARM_REPLAY_SPEED } from './comparison-trial.ts';

test('only Deeper and Warm opt into guided observation without changing the existing step IDs', () => {
  for (const lesson of [densityAndUpthrust, viscousDrag]) {
    const actual = lesson.story.flatMap(s => s.kind === 'explore' && fluidComparison(lesson.id, s) ? [s.id] : []);
    assert.deepEqual(actual, lesson === densityAndUpthrust ? ['deeper'] : ['warm']);
  }
});

test('same submerged volume, upthrust and tension at 4 and 6 cm, but not at 2 cm', () => {
  const step = densityAndUpthrust.story.find(s => s.id === 'deeper');
  assert.ok(step?.kind === 'explore');
  const trial = fluidComparison(densityAndUpthrust.id, step);
  assert.equal(trial?.kind, 'depth');
  const reference = depthTrial(trial.fig, trial.first);
  const target = depthTrial(trial.fig, trial.second);
  assert.deepEqual(reference, target);
  assert.deepEqual([sig(target.overflow), fixed(target.upthrust, 3), fixed(target.meter, 2)], ['100', '0.981', '6.67']);
  assert.ok(depthTrial(trial.fig, 2).meter > target.meter);
  assert.equal(sig(depthTrial(trial.fig, 2).overflow), '50.0');
  assert.equal(step.question.options.find(o => o.correct)?.label, '100 cm³ and 6.67 N');
});

test('a warmer trial always shows the measured interval of its own gate crossing', () => {
  const step = viscousDrag.story.find(s => s.id === 'warm');
  assert.ok(step?.kind === 'explore');
  const trial = fluidComparison(viscousDrag.id, step);
  assert.equal(trial?.kind, 'warm');
  const reference = warmTrial(trial.fig, trial.first, 1);
  const start = warmTrial(trial.fig, trial.second, -1);
  const end = warmTrial(trial.fig, trial.second, 2);
  assert.equal(start.timer, 0);
  assert.ok(Math.abs((end.at - start.at) - end.total) < 1e-10);
  assert.equal(end.timer, end.total);
  assert.ok(end.eta < reference.eta && end.timer < reference.timer);
  assert.equal(reference.replaySeconds * WARM_REPLAY_SPEED, reference.total);
  assert.equal(end.replaySeconds * WARM_REPLAY_SPEED, end.total);
  assert.ok(end.replaySeconds < reference.replaySeconds);
  assert.equal(fixed(reference.total, 2), '9.89');
  assert.equal(`${fixed(end.timer, 2)} s`, step.question.options.find(o => o.correct)?.label);
});
