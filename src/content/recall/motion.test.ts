import assert from 'node:assert/strict';
import test from 'node:test';
import { tugExample as tug } from '../../physics/acceleration-lesson.ts';
import { equalDistanceRun as cartB, equalTimeRun as cartA } from '../../physics/average-speed.ts';
import { detourRoute } from '../../physics/displacement.ts';
import { G } from '../../physics/kinematics.ts';
import { inspectionTrace } from '../../physics/position-time.ts';
import { shelfExperiment as shelf } from '../../physics/projectile-lesson.ts';
import { trainExample } from '../../physics/relative-motion.ts';
import { routeExample } from '../../physics/vector-lesson.ts';
import { signedPuckRun as puck } from '../../physics/velocity-puck.ts';
import { motionLessons } from '../motion/index.ts';
import type { MotionId } from '../motion/outline.ts';
import { skate } from '../motion/workout-lesson.ts';
import { motionRecall } from './motion.ts';

function expectFact(id: MotionId, ...facts: string[]) {
  const { lead, evidence } = motionRecall[id];
  const text = (lead + ' ' + evidence).replaceAll('\u00a0', ' ');
  for (const fact of facts) assert.ok(text.includes(fact), id + ': missing ' + fact);
}

test('each Motion close recalls a story event, without a score or split quantity', () => {
  assert.deepEqual(Object.keys(motionRecall).sort(), motionLessons.map(l => l.id).sort());
  for (const { lead, evidence } of Object.values(motionRecall)) {
    assert.ok(lead.trim() && evidence.trim());
    assert.doesNotMatch(lead + ' ' + evidence, /\b(marks?|score|mastered|correct)\b|\d (?:m|s)\b/i);
  }
});

test('the carts race the same distance, and the detour cancels only in displacement', () => {
  const time = (r: typeof cartA) => r.change / r.slow + (r.length - r.change) / r.fast;
  const a = time(cartA), b = time(cartB);
  assert.equal(cartA.length, cartB.length);
  assert.ok(a < b);
  expectFact('average-speed', 'A won by ' + (b - a) + ' s', cartA.length + ' m',
    'A took ' + a + ' s (' + cartA.length / a + ' m/s)', 'B took ' + b + ' s (' + cartB.length / b + ' m/s)');
  const [start, top, far, end] = detourRoute;
  const east = end[0] - start[0], north = top[1] - start[1], south = far[1] - end[1];
  assert.equal(north, south);
  expectFact('distance-direction', east + ' m east', (north + east + south) + ' m detour', north + ' m north', south + ' m south');
});

test('the lift crosses one height with opposite slopes; the puck has distinct displacement and distance', () => {
  const [start, first, turn, second, end] = inspectionTrace;
  assert.equal(first.position, second.position);
  const up = (turn.position - start.position) / (turn.time - start.time);
  const down = (end.position - turn.position) / (end.time - turn.time);
  assert.ok(up > 0 && down < 0);
  expectFact('position-graph', first.position + ' m', 'up at ' + up + ' m/s', 'down at ' + (-down) + ' m/s');
  assert.ok(puck.backward < 0);
  expectFact('velocity-graph', 'Net: ' + (puck.outward + puck.backward) + ' m right',
    puck.outward + ' m right', (-puck.backward) + ' m left', (puck.outward - puck.backward) + ' m');
});

test('a westward walk is eastbound from the platform; the tug is still moving short of the buoy', () => {
  const { trainVelocity: train, passengerRelativeVelocity: walk } = trainExample;
  assert.ok(train > 0 && walk < 0 && train + walk > 0);
  expectFact('another-seat', 'platform', train + ' m/s east', (-walk) + ' m/s walk west', (train + walk) + ' m/s east');
  const end = tug.initialVelocity + tug.acceleration * tug.duration;
  const distance = (tug.initialVelocity + end) / 2 * tug.duration;
  assert.ok(0 < end && end < tug.initialVelocity);
  expectFact('constant-acceleration', (20 - distance) + ' m to the buoy', 'steadily',
    tug.initialVelocity + ' m/s', end + ' m/s', distance + ' m in ' + tug.duration + ' s');
});

test('the apex and the shelf with rounded gravity keep their own assumptions, axes and units', () => {
  expectFact('measuring-g', 'top: 0 m/s', 'straight up', 'no drag', 'down at ' + G + ' m/s²');
  const t = Math.sqrt(2 * shelf.height / shelf.g);
  expectFact('one-clock', 'Both land in ' + t.toFixed(2) + ' s', 'Both fall ' + shelf.height + ' m',
    'across at ' + shelf.horizontalSpeed + ' m/s',
    (shelf.horizontalSpeed * t).toFixed(1) + ' m', 'no drag', 'g = ' + shelf.g + ' m/s²');
});

test('the robot follows the original 60° route; the workout returns to the start', () => {
  const { first, second } = routeExample;
  const leg = Math.hypot(second.east, second.north);
  const angle = Math.atan2(second.north, second.east);
  const direct = Math.sqrt(first.east ** 2 + leg ** 2 + 2 * first.east * leg * Math.cos(angle));
  expectFact('adding-vectors', 'About ' + direct.toFixed(1) + ' m', first.east + ' m east',
    leg.toFixed(0) + ' m at ' + Math.round(angle * 180 / Math.PI) + '° north of east');
  assert.equal(skate.displacement, 0);
  expectFact('motion-workout', 'Mean velocity: 0 m/s', 2 * skate.leg + ' m in ' + skate.elapsed + ' s',
    'mean speed of ' + (2 * skate.leg / skate.elapsed) + ' m/s');
});
