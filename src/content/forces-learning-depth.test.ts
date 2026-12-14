import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from './lessons.ts';
import { CHUTE, SKY } from './falling-through-air.ts';
import { LAB } from './force-and-acceleration.ts';
import { crateForces, trolleyRun } from '../figures/forces/rig.ts';
import { normalInLift, scaleKg } from '../physics/dynamics.ts';
import { skydive } from '../physics/drag.ts';

function explore(lesson: string, id: string) {
  const s = lessons[lesson].story.find(x => x.id === id);
  assert.ok(s?.kind === 'explore', id + ' is a learner-controlled experiment');
  return s;
}

test('the rope trials straddle a specified floor-load limit without changing the pull', () => {
  const { fig, slider, question } = explore('free-body', 'steeper');
  assert.ok(fig.kind === 'crate' && fig.floorLimit === 300);
  assert.equal(fig.force, 120);
  assert.deepEqual([slider.start, slider.min, slider.max, slider.step], [30, 30, 60, 30]);
  for (const [angle, expected] of [[30, 332.4], [60, 392.4 - 60 * Math.sqrt(3)]] as const) {
    assert.ok(Math.abs(crateForces(fig, angle).N - expected) < 1e-8);
    assert.equal(crateForces(fig, angle).N <= fig.floorLimit, angle === 60);
  }
  assert.equal(question.options.find(o => o.correct)?.id, 'steep');
});

test('one slider move guarantees the crate comparison at the balancing force', () => {
  const { fig, slider } = explore('f-ma', 'pull');
  assert.ok(fig.kind === 'crate');
  assert.deepEqual([slider.min, slider.start, slider.max, slider.step], [100, 150, 150, 50]);
  assert.equal(crateForces(fig, slider.min).a, 0);
  assert.equal(crateForces(fig, slider.max).a, 1.25);
});

test('swap hangers after predicting the graph: extra weight adds inertia too', () => {
  const { fig, slider, question } = explore('f-ma', 'coast');
  assert.ok(fig.kind === 'pulley' && fig.play && fig.at === 'landed');
  assert.equal(fig.trolley, LAB.trolley);
  assert.deepEqual([slider.min, slider.max, slider.step], [0.2, 0.4, 0.2]);
  const light = trolleyRun(fig, slider.min), heavy = trolleyRun(fig, slider.max);
  assert.ok(Math.abs(light.a - 1.962) < 1e-9);
  assert.ok(Math.abs(heavy.a - 3.27) < 1e-9);
  assert.ok(heavy.tLand < light.tLand);
  assert.ok(heavy.a > light.a && heavy.a < 2 * light.a);
  assert.equal(heavy.at(heavy.end).v, heavy.at(heavy.tLand).v);
  assert.equal(question.options.find(o=>o.correct)?.id, 'less-than-double');
});

test('opposite signed velocities in the lift test hold a and the scale reading equal', () => {
  const { fig, slider, question } = explore('normal-reaction', 'slider');
  assert.ok(fig.kind === 'lift' && fig.comparisonSpeed === 3);
  assert.deepEqual([slider.min, slider.start, slider.max, slider.step], [0, 0, 2, 2]);
  assert.ok(Math.abs(scaleKg(normalInLift(fig.m, slider.max)) - (60 + 120 / 9.81)) < 1e-8);
  assert.equal(question.options.find(o=>o.correct)?.id, 'both');
});

test('scrubbing the opening gives a real interval of positive velocity and negative acceleration', () => {
  const { fig, slider, question } = explore('terminal-velocity', 'opening-run');
  assert.ok(fig.kind === 'fall' && fig.graph && fig.forces && !fig.play);
  const model = { vt1: SKY.vt, vt2: CHUTE.vt, open: CHUTE.open, inflate: CHUTE.inflate };
  assert.equal(slider.start, CHUTE.open);
  assert.ok(slider.min < 16 && slider.max > 16 && slider.step <= .5);
  const first = skydive(15, model), next = skydive(16, model), later = skydive(18, model);
  assert.ok(first.v > next.v && next.v > later.v && later.v > 0);
  assert.ok(next.dOverW > 1);
  assert.equal(question.options.find(o=>o.correct)?.id, 'down-up');
});
