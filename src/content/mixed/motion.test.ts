import assert from 'node:assert/strict';
import test from 'node:test';
import { position, speedAfter, tripDistance } from '../../physics/kinematics.ts';
import { mapResult, relativeSpeed } from '../../physics/motion-lab.ts';
import { projectileRange } from '../../physics/projectile.ts';
import { outline, type MotionId } from '../motion/outline.ts';
import { motionCases } from './motion.ts';

test('Motion review covers each lesson exactly once, with a specific hint for each mistake', () => {
  assert.deepEqual(motionCases.map(c => c.lessonId).sort(), outline.map(([id]) => id).sort());
  for (const c of motionCases) {
    for (const step of [c.method, c.solve]) {
      const wrong = step.options.filter((_, i) => i !== step.correct);
      assert.equal(new Set(step.options.map(o => o.label)).size, 3, c.lessonId);
      assert.ok(wrong.every(o => o.cue?.trim()), c.lessonId);
      assert.notEqual(wrong[0].cue, wrong[1].cue, c.lessonId);
    }
    const answer = c.solve.options[c.solve.correct].label;
    assert.ok(!c.readings?.some(r => r.endsWith(': ' + answer)), c.lessonId + ' repeats the answer');
    assert.ok(c.solve.options.every(o => !o.cue?.includes(answer)), c.lessonId + ' retry gives away the answer');
    assert.ok(!JSON.stringify(c.method).includes(answer), c.lessonId + ' gives away the result');
  }
});

// Check the selected values against the givens, including signs, units and reference frames.
function check(id: MotionId, givens: string[], method: string, unit: string): number {
  const c = motionCases.find(row => row.lessonId === id)!;
  assert.deepEqual(c.readings, givens, id);
  assert.equal(c.method.options[c.method.correct].label, method, id);
  const label = c.solve.options[c.solve.correct].label;
  assert.match(label, /^[+−]?\d+ /, id);
  const [value, ...rest] = label.split(' ');
  assert.equal(rest.join(' '), unit, id);
  return Number(value.replace('−', '-'));
}

test('Trip totals, graph crossings and frame changes agree with the Motion models', () => {
  const speed = check('average-speed', ['24 m at 4 m/s', 'Hover: 8 s', '24 m at 12 m/s'],
    'Both passes plus the hover', 'm/s');
  assert.equal(speed * (6 + 8 + 2), 48);

  const shift = check('distance-direction', ['Start: −5 m', 'Rise: 3 m', 'Reef: −12 m'],
    'Final minus initial position', 'm');
  assert.equal(-5 + shift, -12);

  const crossing = check('position-graph', ['2 s: +8 m', '5 s: −4 m'], 'Slope of the line', 'm/s');
  assert.equal(position(5 - 2, { s0: 8, u: crossing, a: 0 }), -4);
  assert.equal(position(4 - 2, { s0: 8, u: crossing, a: 0 }), 0);

  const distance = check('velocity-graph', ['0 s: +6 m/s', '4 s: −2 m/s'],
    'Add the sizes of both areas', 'm');
  assert.equal(distance, 0.5 * 6 * 3 + 0.5 * 2 * 1); // Turn at 3 s, count both directions.

  const buoy = check('another-seat', ['Canoe: +5 m/s', 'Buoy: −3 m/s'],
    'Add the two signed readings', 'm/s');
  assert.equal(relativeSpeed(buoy, 5), -3);
});

test('Inverse Motion problems reproduce the original observations', () => {
  const accel = check('constant-acceleration', ['In: 2 m/s', 'Out: 10 m/s', 'Gap: 24 m'],
    'v² = u² + 2as', 'm/s²');
  assert.equal(speedAfter(2, accel, 24), 10);

  const fall = check('measuring-g', ['Slope: 4 m/s²', 'Time: 2 s'], '½g', 'm');
  assert.equal(fall / 2 ** 2, 4); // Gradient of h against t².

  const north = check('adding-vectors', ['Speed: 5 m/s', 'Flow: 3 m/s'], 'West of north', 'm/s');
  assert.ok(north > 0);
  assert.equal(mapResult(north, 3), 5);

  const launch = check('one-clock', ['Drop: 20 m', 'Range: 12 m', 'g = 10 m/s²'],
    'Drop and gravity', 'm/s');
  assert.equal(projectileRange({ u: launch, angle: 0, h: 20 }, 10), 12);

  const gap = check('motion-workout', ['8 m/s for 3 s', 'Brake: 4 s', '45 m to marker'],
    'A rectangle then a triangle', 'm short');
  const cart = { u: 8, phases: [{ dt: 3, a: 0 }, { dt: 4, a: -2 }] };
  assert.equal(tripDistance(0, 7, cart) + gap, 45);
});
