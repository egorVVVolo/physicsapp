import { deepEqual, equal, match, doesNotMatch, ok } from 'node:assert/strict';
import { test } from 'node:test';
import { describeMotionGraph } from '../../figures/motion-graph-description.ts';
import { tripDistance, tripDisplacement, tripVelocity } from '../../physics/kinematics.ts';
import { velocityAdaptiveEntry as entry, velocityAdaptiveRetry as retry, velocityAdaptiveTransfer as transfer, velocityAdaptiveWorkedGraph as worked } from './adaptive-velocity-cases.ts';

test('adaptive diagnostic and retry use fresh asymmetric continuous traces with opposite net signs', () => {
  deepEqual(entry.expected, { positive: 4, negative: -8, net: -4 });
  deepEqual(retry.expected, { positive: 5, negative: -4, net: 1 });
  for (const [q, distance] of [[entry, 12], [retry, 9]] as const) {
    const trip = q.graph.lines[0].trip;
    equal(tripVelocity(3, trip), 0);
    equal(tripDistance(0, q.graph.tMax, trip), distance);
    equal(q.expected.positive + q.expected.negative, q.expected.net);
    equal(q.graph.areas, undefined);
  }
  equal(new Set([entry.id, retry.id, transfer.id]).size, 3);
});

test('two-robot transfer uses the given clock window and distinguishes offset from net distance', () => {
  const [a, b] = transfer.graph.lines.map(line => line.trip);
  equal(tripVelocity(8, a), 0);
  deepEqual([tripDisplacement(4, 6, a), tripDisplacement(6, 8, a), tripDisplacement(8, 10, a)], [6, 3, -3]);
  equal(tripDisplacement(4, 10, b), -6);
  deepEqual(transfer.expected, { positive: 3, negative: -4, net: 7 });
  equal(transfer.expected.positive - transfer.expected.negative, transfer.expected.net);
  ok(tripDisplacement(0, 10, a) !== tripDisplacement(4, 10, a));
  equal(transfer.graph.areas, undefined);
});

test('worked support uses its own figure and results, without exposing the retry graph', () => {
  const sample = worked.lines[0].trip;
  deepEqual([tripDisplacement(0, 2, sample), tripDisplacement(2, 4, sample), tripDisplacement(0, 4, sample)], [1.5, -2, -.5]);
  equal(worked.areas?.length, 2);
  ok(worked.lines[0].trip !== entry.graph.lines[0].trip && worked.lines[0].trip !== retry.graph.lines[0].trip);
});

test('screen-reader figures include zero crossings and trace names without solving the task', () => {
  for (const q of [entry, retry]) {
    const description = describeMotionGraph(q.graph);
    match(description, /to 3 seconds: .* to 0 metres per second/);
    doesNotMatch(description, /net displacement|square metres|contribut/);
  }
  const description = describeMotionGraph(transfer.graph);
  match(description, /Line A[.].*to 8 seconds: .* to 0 metres per second[.].*Line B[.]/);
  doesNotMatch(description, /offset|net displacement|contribut/);
});
