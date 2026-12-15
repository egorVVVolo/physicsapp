import assert from 'node:assert/strict';
import test from 'node:test';
import {
  anglePlot, angleReplayFrame, angleStageTime, plotAngleClock, replayMsPerSecond,
} from './angle-replay.ts';

const tol = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' ≠ ' + expected);
const flight = (degrees: number, depth: 0 | 4) => {
  const ux = 12 * Math.cos(degrees * Math.PI / 180);
  const uy = 12 * Math.sin(degrees * Math.PI / 180);
  const end = (uy + Math.sqrt(uy ** 2 + 2 * 9.81 * depth)) / 9.81;
  return { ux, uy, end, range: ux * end };
};

for (const depth of [0, 4] as const) {
  test('the replay and three manual stages use one fixed, physically correct scale at depth ' + depth, () => {
    const lowerAngle = flight(30, depth), higherAngle = flight(60, depth);
    const { origin, ground, scale, width } = anglePlot;
    assert.equal(origin, 38);
    assert.equal(ground, 159);
    assert.equal(scale, 13);
    assert.deepEqual(angleReplayFrame(0, depth), {
      shallow: { cx: origin, cy: ground - depth * scale, landed: false },
      steep: { cx: origin, cy: ground - depth * scale, landed: false },
      clockX: plotAngleClock(0),
    });
    tol(angleStageTime(depth, 1), lowerAngle.end);
    tol(angleStageTime(depth, 2), higherAngle.end);
    for (const [key, { ux, uy, end, range }] of [['shallow', lowerAngle], ['steep', higherAngle]] as const) {
      for (let n = 0; n < 30; n++) {
        const t = end * n / 30;
        const p = angleReplayFrame(t, depth)[key];
        tol(p.cx, origin + scale * ux * t);
        tol(p.cy, ground - scale * (depth + uy * t - 0.5 * 9.81 * t * t));
        assert.equal(p.landed, false);
        assert.ok(p.cy >= 34 && p.cy <= ground && p.cx < width - 12);
      }
      const impact = angleReplayFrame(end, depth)[key];
      assert.equal(impact.landed, true);
      tol(impact.cx, origin + scale * range);
      assert.equal(impact.cy, ground);
      assert.deepEqual(angleReplayFrame(60, depth)[key], impact);
    }
  });

  test('the first marker remains parked while the other flight and shared clock continue at depth ' + depth, () => {
    const early = angleStageTime(depth, 1), late = angleStageTime(depth, 2);
    const first = angleReplayFrame(early, depth), halfway = angleReplayFrame((early + late) / 2, depth);
    const stopped = angleReplayFrame(late, depth);
    assert.ok(first.shallow.landed && !first.steep.landed);
    assert.deepEqual(first.shallow, halfway.shallow);
    assert.deepEqual(first.shallow, stopped.shallow);
    assert.ok(first.steep.cx < halfway.steep.cx && halfway.steep.cx < stopped.steep.cx);
    assert.ok(first.steep.cy < halfway.steep.cy && halfway.steep.cy < stopped.steep.cy);
    assert.ok(first.clockX < halfway.clockX && halfway.clockX < stopped.clockX);
    assert.deepEqual(stopped, angleReplayFrame(late + 5, depth));
    assert.ok(late * replayMsPerSecond > 2500 && late * replayMsPerSecond < 3700);
    if (depth === 0) tol(stopped.shallow.cx, stopped.steep.cx);
    else assert.ok(stopped.shallow.cx > stopped.steep.cx);
  });
}
