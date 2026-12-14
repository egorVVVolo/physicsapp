import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filmFrame, measuredRun } from './observations.ts';
import { momentumLab } from './trials.ts';

test('contact film pauses at the actual reversal, not at the first contact', () => {
  const approach = filmFrame(0);
  const hold = filmFrame(1);
  const retreat = filmFrame(2);
  assert.equal(approach.v, 1.5);
  assert.equal(hold.v, 0);
  assert.equal(hold.p, 0);
  assert.equal(retreat.v, -1);
  assert.equal(retreat.p, -.8);
  assert.ok(hold.travel > approach.travel && hold.travel > retreat.travel);
  assert.ok(hold.squeeze > 0 && approach.squeeze === 0 && retreat.squeeze === 0);
  assert.ok(filmFrame(.9).v > 0, 'slowing before the hold');
  assert.ok(filmFrame(1.05).v < 0, 'motion resumes away from the stop');
  assert.deepEqual(filmFrame(-1), approach);
  assert.deepEqual(filmFrame(4), retreat);
});

test('retry gauges respond to the guess, with only one exact match per scale', () => {
  for (const [lesson, id] of [['momentum', 'change'], ['collisions', 'method']]) {
    for (const t of momentumLab(lesson, id)!) {
      const matches = [];
      for (let n = t.min; n < t.max + 1e-8; n += t.step) {
        const value = Number(n.toFixed(t.dp));
        const run = measuredRun(t, value);
        if (t.kind === 'rebound' && run?.kind === 'rebound') {
          assert.ok(Math.abs(run.change - t.mass * (value - t.u)) < 1e-8);
          if (run.change.toFixed(2) === t.target.toFixed(2)) matches.push(value);
        } else if (t.kind === 'gates' && run?.kind === 'gates') {
          const end = t.a * t.u + t.b * t.w + value;
          assert.ok(Math.abs(run.prediction * (t.a + t.b) - end) < 1e-8);
          if (run.prediction.toFixed(2) === t.v.toFixed(2)) matches.push(value);
        } else assert.fail('missing instrument');
      }
      assert.equal(matches.length, 1, 'no second solution hidden by rounding');
    }
  }
});

test('the measured pair separates signed totals from the velocity of the bodies', () => {
  const station = momentumLab('collisions', 'method')!;
  const shown = station.map(t => measuredRun(t, 0));
  assert.deepEqual(shown, [
    { kind: 'gates', before: .6, after: .3, prediction: .4 },
    { kind: 'gates', before: .2, after: .6, prediction: .133333333 },
  ]);
});

test('a submitted turn reads the actual opposite direction at either side of balance', () => {
  const t = momentumLab('moments', 'sense')![0];
  assert.deepEqual(measuredRun(t, 10), { kind: 'turn', arm: 1.6, direction: 'anticlockwise' });
  assert.deepEqual(measuredRun(t, 18), { kind: 'turn', arm: 0, direction: 'balanced' });
  assert.deepEqual(measuredRun(t, 22), { kind: 'turn', arm: .8, direction: 'clockwise' });
});

test('the untouched beam relays one total between its two supports, with a threshold only on the right', () => {
  const t = momentumLab('balance', 'two-rules')![0];
  for (const [at, expected] of [[1, [380, 140, 'spare']], [3, [220, 300, 'limit']], [4, [140, 380, 'over']]] as const) {
    const run = measuredRun(t, at);
    assert.ok(run?.kind === 'bridge');
    assert.deepEqual([run.left, run.right, run.status], expected);
    assert.equal(run.support, 'right');
    assert.equal(run.left + run.right, 520);
  }
});


test('the alternate bridge caps the other support and the alternate pull starts the other way', () => {
  const turn = momentumLab('moments', 'sense')![1];
  assert.deepEqual(measuredRun(turn, 8), { kind: 'turn', arm: 1, direction: 'anticlockwise' });
  const bridge = momentumLab('balance', 'two-rules')![1];
  assert.deepEqual(measuredRun(bridge, 0.5), {
    kind: 'bridge', left: 330, right: 90, support: 'left', status: 'over',
  });
  assert.deepEqual(measuredRun(bridge, 1.5), {
    kind: 'bridge', left: 250, right: 170, support: 'left', status: 'limit',
  });
  assert.deepEqual(measuredRun(bridge, 2.5), {
    kind: 'bridge', left: 170, right: 250, support: 'left', status: 'spare',
  });
});
