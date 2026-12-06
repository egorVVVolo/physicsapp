import assert from 'node:assert/strict';
import test from 'node:test';
import { G } from './kinematics.ts';
import {
  dropHeights, dropLineFor, dropReadings, dropSample,
  fitThroughOrigin, matchesDropEstimate, matchesDropGradient, measureDrop,
} from './free-fall-practical.ts';

test('five distinct heights use the 1 ms display time to reconstruct t squared', () => {
  assert.deepEqual(dropHeights, [0.20, 0.50, 0.80, 1.30, 1.80]);
  assert.deepEqual(dropReadings.map(r => r.height), [...dropHeights]);
  for (const reading of dropReadings) {
    const trueTime = Math.sqrt(2 * reading.height / G);
    assert.ok(Math.abs(reading.time - trueTime) <= 0.0005 + 1e-12);
    assert.equal(reading.time, Math.round(reading.time * 1000) / 1000);
    assert.equal(reading.timeSquared, Math.round(reading.time ** 2 * 1e4) / 1e4);
    assert.deepEqual(measureDrop(reading.height), reading);
  }
  assert.equal(new Set(dropReadings.map(r => r.timeSquared)).size, dropHeights.length);
});

test('the animation starts at rest, descends quadratically, then stops at the plate', () => {
  const height = 0.80;
  const landingTime = Math.sqrt(2 * height / G);
  assert.deepEqual(dropSample(height, -1), { time: 0, distance: 0, landed: false });
  assert.ok(Math.abs(dropSample(height, landingTime / 2).distance - height / 4) < 1e-12);
  assert.deepEqual(dropSample(height, landingTime), { time: landingTime, distance: height, landed: true });
  assert.deepEqual(dropSample(height, landingTime + 1), dropSample(height, landingTime));
});

test('the checked gradient is rise over run from the displayed fit line, not hidden g', () => {
  const subset = dropReadings.slice(0, 3);
  const { readings: [start, end], gradient, estimate } = dropLineFor(subset);
  assert.deepEqual(start, { height: 0, timeSquared: 0 });
  assert.equal(end.height, Math.round(end.timeSquared * fitThroughOrigin(subset) * 100) / 100);
  assert.equal(gradient, (end.height - start.height) / (end.timeSquared - start.timeSquared));
  assert.equal(estimate, 2 * gradient);
  assert.ok(matchesDropGradient(4.9, gradient));
  assert.ok(matchesDropEstimate(9.8, estimate));
  assert.ok(!matchesDropGradient(9.8, gradient));
  assert.ok(!matchesDropEstimate(4.9, estimate));
  assert.ok(!matchesDropEstimate(Infinity, estimate));
});

test('the line uses only the collected subset, even when display rounding hides a difference', () => {
  const low = dropReadings.slice(0, 3);
  const guided = [dropReadings[0], dropReadings[2], dropReadings[4]];
  const wide = [dropReadings[0], dropReadings[1], dropReadings[4]];
  const late = dropReadings.slice(2);
  assert.deepEqual(dropLineFor(low).readings[1], { height: 0.78, timeSquared: 0.16 });
  assert.deepEqual(dropLineFor(guided).readings[1], { height: 1.76, timeSquared: 0.36 });
  for (const subset of [low, guided, wide, late]) {
    const maxTimeSquared = Math.max(...subset.map(point => point.timeSquared));
    assert.ok(dropLineFor(subset).readings[1].timeSquared <= maxTimeSquared);
  }
  assert.ok(fitThroughOrigin(wide) > fitThroughOrigin(guided));
  assert.deepEqual(dropLineFor(wide), dropLineFor(guided));

  const delayed = [...late.slice(0, 2), measureDrop(late[2].height, 0.02)];
  const changedLine = dropLineFor(delayed);
  assert.ok(changedLine.gradient < dropLineFor(guided).gradient);
  assert.ok(!matchesDropEstimate(dropLineFor(guided).estimate, changedLine.estimate));
});

test('a late timer biases the gradient down while deterministic rounding does not create scatter on repeat', () => {
  const delayed = dropHeights.map(height => measureDrop(height, 0.02));
  assert.ok(delayed.every((reading, i) => reading.time > dropReadings[i].time));
  assert.ok(fitThroughOrigin(delayed) < fitThroughOrigin(dropReadings));
  assert.deepEqual(dropHeights.map(height => measureDrop(height, 0.02)), delayed);
});
