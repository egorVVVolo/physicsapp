import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { driveTimeline, ledgerShares, type CrateLedgerProps, type DriveRaceProps } from './ledger-geometry.ts';

const lift: CrateLedgerProps = { scene: 'lift', inputJ: 2400, supportJ: 360, dissipatedJ: 240 };
const carrier: CrateLedgerProps = { scene: 'carrier', inputJ: 1500, supportJ: 270, dissipatedJ: 180 };
const drives: DriveRaceProps = {
  scene: 'drives', inputJ: 4000, a: { usefulW: 480, seconds: 5 }, b: { usefulW: 320, seconds: 10 }, moment: 'givens',
};
const pumps: DriveRaceProps = {
  scene: 'pumps', inputJ: 5000, a: { usefulW: 240, seconds: 15 }, b: { usefulW: 400, seconds: 8 }, moment: 'givens',
};
const close = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-10, `${x} != ${y}`);

test('a blind or retry scene has no ribbon or output timeline', () => {
  for (const load of [lift, carrier]) assert.equal(ledgerShares(load), undefined);
  for (const run of [drives, pumps]) assert.equal(driveTimeline(run), undefined);
});

test('one input ribbon accounts separately for the cargo, the support and heating', () => {
  assert.deepEqual(ledgerShares({ ...lift, usefulJ: 1800 }), [0.75, 0.15, 0.10]);
  assert.deepEqual(ledgerShares({ ...carrier, usefulJ: 1050 }), [0.70, 0.18, 0.12]);
  // New readings, not a choice between two hard-coded illustrations.
  assert.deepEqual(ledgerShares({ ...lift, inputJ: 1200, usefulJ: 600 }), [0.5, 0.3, 0.2]);
});

test('an inconsistent or non-finite disclosure cannot draw a misleading split', () => {
  for (const bad of [0, -1, 1500, 1801, NaN, Infinity]) {
    assert.equal(ledgerShares({ ...lift, usefulJ: bad }), undefined);
  }
  for (const key of ['inputJ', 'supportJ', 'dissipatedJ']) {
    assert.equal(ledgerShares({ ...lift, usefulJ: 1800, [key]: NaN }), undefined);
  }
});

test('the first lane to stop plateaus while its partner keeps transferring useful energy', () => {
  const cases = [
    [drives, 'first-stop', 5, 2400, 1600, true, false],
    [drives, 'level', 7.5, 2400, 2400, true, false],
    [drives, 'finish', 10, 2400, 3200, true, true],
    [pumps, 'first-stop', 8, 1920, 3200, false, true],
    [pumps, 'level', 40 / 3, 3200, 3200, false, true],
    [pumps, 'finish', 15, 3600, 3200, true, true],
  ] as const;
  for (const [run, moment, seconds, energyA, energyB, stoppedA, stoppedB] of cases) {
    const timeline = driveTimeline({ ...run, moment });
    assert.ok(timeline);
    close(timeline.seconds, seconds);
    const { a, b } = timeline.at(timeline.seconds);
    close(a.joules, energyA);
    close(b.joules, energyB);
    assert.equal(a.stopped, stoppedA);
    assert.equal(b.stopped, stoppedB);
    close(a.share, energyA / run.inputJ);
    close(b.share, energyB / run.inputJ);
  }
});

test('both lanes use the same time and input scale even when scrubbing backwards', () => {
  for (const pair of [drives, pumps]) {
    const timeline = driveTimeline({ ...pair, moment: 'finish' });
    assert.ok(timeline);
    for (let i = 250; i >= 0; i--) {
      const t = i * 0.061;
      const snapshot = timeline.at(t);
      for (const id of ['a', 'b'] as const) {
        const { joules, share } = snapshot[id];
        const lane = pair[id];
        close(joules, lane.usefulW * Math.min(lane.seconds, t));
        close(share * pair.inputJ, joules);
        assert.ok(snapshot[id].stopped === (t >= lane.seconds));
      }
    }
  }
});

test('there is no fictional later catch-up for equal rates, simultaneous stops or a short run', () => {
  for (const b of [{ usefulW: 480, seconds: 8 }, { usefulW: 250, seconds: 5 }, { usefulW: 320, seconds: 7 }]) {
    assert.equal(driveTimeline({ ...drives, moment: 'level', b }), undefined);
  }
  const b = { usefulW: 320, seconds: 7.5 };
  const tie = driveTimeline({ ...drives, moment: 'level', b });
  assert.ok(tie);
  assert.equal(tie.seconds, 7.5);
  assert.deepEqual(tie.at(7.5).a, tie.at(7.5).b);
});

test('a non-physical or malformed run has no output tape', () => {
  for (const value of [0, -2, Infinity, NaN, 1e100]) {
    for (const key of ['seconds', 'usefulW']) {
      const b = { ...drives.b, [key]: value };
      assert.equal(driveTimeline({ ...drives, moment: 'finish', b }), undefined);
    }
  }
  for (const inputJ of [0, -1, 3199, NaN, Infinity]) {
    assert.equal(driveTimeline({ ...drives, inputJ, moment: 'first-stop' }), undefined);
  }
});
