import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from './lessons.ts';
import { CHUTE, SKY } from './falling-through-air.ts';
import { LAB } from './force-and-acceleration.ts';
import { crateForces, crateRun, trolleyRun } from '../figures/forces/rig.ts';
import { normalInLift, scaleKg } from '../physics/dynamics.ts';
import { skydive } from '../physics/drag.ts';
import { velocity } from '../physics/kinematics.ts';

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
  const low = crateForces(fig, slider.min), high = crateForces(fig, slider.max);
  assert.ok(high.forward < low.forward && high.up > low.up);
  assert.deepEqual([low.forward, high.forward].map(Math.round), [104, 60]);
  assert.match(question.prompt, /forward/);
  assert.match(question.right, /104\s*N.*60\s*N/);
});

test('one slider move guarantees the crate comparison at the balancing force', () => {
  const { fig, slider, question } = explore('f-ma', 'pull');
  assert.ok(fig.kind === 'crate');
  assert.deepEqual([slider.min, slider.start, slider.max, slider.step], [100, 150, 150, 50]);
  assert.equal(crateForces(fig, slider.min).a, 0);
  assert.equal(crateForces(fig, slider.max).a, 1.25);
  const balanced = crateRun(fig, slider.min);
  for (let i = 1; i <= 5; i++) {
    assert.ok(Math.abs(balanced.s(i * .15) - balanced.s((i - 1) * .15) - .30) < 1e-8);
  }
  // The prediction changes the launch speed, not the force balance.
  assert.equal(velocity(1, { s0: 0, u: 4, a: balanced.f.a }), 4);
  assert.match(question.prompt, /4\s*m\/s/);
  assert.match(question.right, /gaps/);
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
  const predicted = trolleyRun(fig, 2 * slider.max);
  assert.equal(predicted.m, .80);
  assert.ok(Math.abs(predicted.a - 4.905) < 1e-9);
  assert.ok(predicted.a > heavy.a && predicted.a < 2 * heavy.a);
  assert.match(question.prompt, /0\.80\s*kg/);
  assert.match(question.right, /1\.60\s*kg/);
});

test('opposite signed velocities in the lift test hold a and the scale reading equal', () => {
  const { fig, slider, question } = explore('normal-reaction', 'slider');
  assert.ok(fig.kind === 'lift' && fig.comparisonSpeed === 3);
  assert.deepEqual([slider.min, slider.start, slider.max, slider.step], [0, 0, 2, 2]);
  assert.ok(Math.abs(scaleKg(normalInLift(fig.m, slider.max)) - (60 + 120 / 9.81)) < 1e-8);
  assert.equal(question.options.find(o=>o.correct)?.id, 'both');
  const final = [fig.comparisonSpeed, -fig.comparisonSpeed].map(u => velocity(1, { s0: 0, u, a: slider.max }));
  assert.deepEqual(final, [5, -1]);
  assert.equal(scaleKg(normalInLift(fig.m, -slider.max)).toFixed(1), '47.8');
  assert.match(question.prompt, /down/);
  assert.match(question.right, /47\.8/);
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
  assert.equal(slider.min, CHUTE.open, 'a backward scrub must not skip the opening');
  const middle = skydive(15.5, model);
  assert.deepEqual([middle.s - first.s, next.s - middle.s].map(Math.round), [22, 14]);
  assert.match(question.right, /22\s*m.*14\s*m/);
});

test('a steeper velocity trace means more speed gained in equal times', () => {
  const { fig, slider, question } = explore('terminal-velocity', 'speeding');
  assert.ok(fig.kind === 'fall' && fig.graph && fig.tEnd === slider.max);
  const model = { vt1: SKY.vt, vt2: CHUTE.vt, open: CHUTE.open, inflate: CHUTE.inflate };
  const gain = (t: number) => skydive(t + 1, model).v - skydive(t, model).v;
  assert.equal(gain(0).toFixed(1), '9.7');
  assert.equal(gain(14).toFixed(1), '0.1');
  assert.match(question.right, /9\.7.*0\.1/);
});
