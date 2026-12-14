import assert from 'node:assert/strict';
import test from 'node:test';
import { itemsOf } from '../../session/logic.ts';
import { motionLessons } from './index.ts';
import { alternateReading, motionReading, readingInterval, standingPassenger, northRoute, halfSpeedShelf } from './phone-reading.ts';
import { frameInterval } from '../../physics/relative-motion.ts';
import { routeExample } from '../../physics/vector-lesson.ts';
import { sampleShelf, shelfExperiment } from '../../physics/projectile-lesson.ts';

test('phone cuts are alternate views of the original three examples; tests never acquire worked solutions', () => {
  const found: string[] = [];
  for (const lesson of motionLessons) for (const item of itemsOf(lesson)) {
    if (item.kind !== 'screen') continue;
    const pair = motionReading(lesson.id, item.screen.id);
    if (!pair) continue;
    assert.equal(item.phase, 'story');
    assert.equal(item.screen.kind, 'text');
    assert.equal(pair.length, 2);
    assert.notEqual(pair[0].figure, pair[1].figure);
    assert.ok(pair.every(page => page.body.length <= 168 && page.description.length > 45));
    found.push(lesson.id + '/' + item.screen.id);
  }
  assert.deepEqual(found.sort(), ['adding-vectors/geometry', 'another-seat/rule', 'one-clock/components']);
});
test('both camera rulers report displacement over the same second in the chosen frame', () => {
  const [outside,inside] = motionReading('another-seat','rule')!;
  const a = frameInterval('platform', readingInterval), b = frameInterval('carriage', readingInterval);
  assert.ok(outside.description.includes(a.passenger.start + ' m to ' + a.passenger.end + ' m'));
  assert.ok(inside.description.includes(b.lamp.start + ' to ' + b.lamp.end + ' m'));
  assert.ok(inside.body.includes('−' + Math.abs(b.lamp.change) + ' m'));
  assert.deepEqual(inside.formula?.expression.at(-1)?.at(-1), '−' + Math.abs(b.passenger.change) + ' m');
});
test('the first vector drawing never gives away the resultant; the second measures it from the origin', () => {
  const [legs, result] = motionReading('adding-vectors','geometry')!;
  const magnitude=routeExample.magnitude.toFixed(1), angle=Math.round(routeExample.headingDegrees!);
  assert.ok(!legs.body.includes(magnitude) && !legs.description.includes(angle + ' degrees'));
  assert.ok(result.body.includes(magnitude + ' cm') && result.description.includes(angle + ' degrees north of east'));
});
test('the timing sketch, sampled trajectory and range share the same flight without drag', () => {
  const [fall,range] = motionReading('one-clock','components')!, end=sampleShelf(shelfExperiment.landingTime);
  assert.equal(end.launched.y,end.dropped.y);
  assert.equal(end.dropped.x,0);
  assert.ok(fall.description.includes(shelfExperiment.landingTime.toFixed(2) + ' s'));
  assert.ok(range.formula?.spoken.includes(end.launched.x.toFixed(1) + ' metres'));
});

test('worked examples let learners change one condition without changing the saved question', () => {
  const [outside, inside] = motionReading('another-seat', 'rule')!;
  const [legs, result] = motionReading('adding-vectors', 'geometry')!;
  const [fall, range] = motionReading('one-clock', 'components')!;
  for (const first of [outside, legs, fall]) assert.equal(alternateReading(first.figure), undefined);
  for (const second of [inside, result, range]) {
    const alt = alternateReading(second.figure)!;
    assert.ok(alt && alt.page.figure === second.figure && alt.page !== second);
    assert.ok(alt.page.body.length < 130 && alt.label.length <= 11);
  }
  const original = frameInterval('carriage', readingInterval);
  const stopped = frameInterval('carriage', readingInterval, standingPassenger);
  assert.deepEqual(stopped.lamp, original.lamp);
  assert.equal(stopped.passenger.change, 0);
  assert.equal(frameInterval('platform', readingInterval, standingPassenger).passenger.change, 4);
  assert.equal(alternateReading('carriage')?.page.formula?.expression.at(-1)?.at(-1), '0 m');
  assert.deepEqual(northRoute.first, routeExample.first);
  assert.deepEqual(northRoute.second, { east: 0, north: 3 });
  assert.equal(northRoute.magnitude, 5);
  assert.equal(Math.round(northRoute.headingDegrees!), 37);
  assert.ok(alternateReading('resultant')?.page.description.includes('37 degrees north of east'));
  assert.equal(halfSpeedShelf.landingTime, shelfExperiment.landingTime);
  assert.equal(halfSpeedShelf.range, shelfExperiment.range / 2);
  assert.ok(alternateReading('range')?.page.formula?.spoken.includes('1.2 metres'));
  assert.equal(inside.formula?.expression.at(-1)?.at(-1), '−1 m');
});
