import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { disclosedRepeat, dragLengths, gateTrace, type FallModelProps, type RunSeconds } from './fall-geometry.ts';

const R = [3.2, 4.8, 4] as const;
const S = [4, 4, 4] as const;
const log = { R, S, replay: 0, gapCm: 4 };
const large = { diameterMm: 12, gapCm: 4, times: [0.32, 0.32, 0.32] } as const;

test('one elapsed clock: gap readings are durations, not timestamps', () => {
  const trace = gateTrace(R, S);
  assert.ok(trace);
  assert.equal(trace.end, 12);
  for (const [seconds, r, s] of [
    [-0.1, 0, 0], [0, 0, 0], [3.2, 1, 0.8], [4, 7 / 6, 1], [4.8, 4 / 3, 1.2],
    [8, 2, 2], [9, 2.25, 2.25], [12, 3, 3], [24, 3, 3],
  ]) {
    const pair = trace.at(seconds);
    assert.ok(pair);
    assert.ok(Math.abs(pair[0] - r) < 1e-12 && Math.abs(pair[1] - s) < 1e-12, String(seconds));
  }
});

test('both centres descend monotonically; separation is real only before C', () => {
  const trace = gateTrace(R, S);
  assert.ok(trace);
  let prev: readonly number[] = [0, 0];
  for (let i = 0; i <= 1200; i++) {
    const pair: readonly [number, number] | null = trace.at(i / 100);
    assert.ok(pair);
    assert.ok(pair.every((p, index) => p >= prev[index] && p <= 3));
    if (i > 0 && i < 800) assert.ok(pair[0] > pair[1]);
    else assert.equal(pair[0], pair[1]);
    prev = pair;
  }
});

test('different records can share a start, diverge, then stop independently', () => {
  const trace = gateTrace([2, 2, 2], [2, 1, 1]);
  assert.ok(trace);
  assert.equal(trace.end, 6);
  assert.deepEqual(trace.at(2), [1, 1]);
  assert.deepEqual(trace.at(3), [1.5, 2]);
  assert.deepEqual(trace.at(5), [2.5, 3]);
  assert.deepEqual(trace.at(6), [3, 3]);
});

test('invalid elapsed time or missing, nonpositive or unrepresentable intervals produce no motion', () => {
  const trace = gateTrace(R, S);
  assert.ok(trace);
  for (const value of [NaN, Infinity, -Infinity]) assert.equal(trace.at(value), null);
  for (const bad of [[], [3, 4], [3, 4, 5, 6], [1, NaN, 1], [2, -2, 2], [0, 2, 3],
    [1, 2, Infinity], [1e308, 1e308, 2], [1, 1e-30, 2]]) {
    assert.equal(gateTrace(bad as unknown as RunSeconds, S), null);
    assert.equal(gateTrace(R, bad as unknown as RunSeconds), null);
  }
});

test('sealed states never inspect a stray answer or a repeat', () => {
  const staleLog = { ...log, stage: 'sealed' as const, get repeatS(): never { throw Error('repeat read'); } };
  const staleTrial = { ...large, stage: 'sealed' as const, get requiredMilliN(): never { throw Error('answer read'); } };
  assert.equal(disclosedRepeat(staleLog), null);
  assert.equal(dragLengths(staleTrial), null);
  const repeatS = [4.01, 3.99, 4] as const;
  assert.deepEqual(disclosedRepeat({ ...log, stage: 'revealed', repeatS }), repeatS);
  assert.equal(disclosedRepeat({ ...log, stage: 'revealed', repeatS: [4, 0, 4] }), null);
  assert.deepEqual(S, [4, 4, 4]); // The repeat is not folded into the original readings.
});

function lengths(requiredMilliN: number, predictedMilliN: number) {
  return dragLengths({ ...large, stage: 'revealed', requiredMilliN, predictedMilliN });
}

test('force bars use the unrounded values, not the labels 13.9 and 17.8', () => {
  const needed = 17.75175778466834, estimate = 13.868560769272143;
  const bars = lengths(needed, estimate);
  assert.ok(bars);
  assert.equal(bars.required, 1);
  assert.ok(Math.abs(bars.predicted - 0.78125) < 1e-12);
  assert.deepEqual(lengths(estimate, needed), { required: bars.predicted, predicted: 1 });
  for (const width of [0.25, 1, 26, 288]) {
    assert.ok(Math.abs(bars.predicted * width - 0.78125 * width) < 1e-10);
  }
});

test('equal central values share an endpoint; even a tiny real difference survives', () => {
  assert.deepEqual(lengths(0.541740655049693, 0.5417406550496931), { required: 1, predicted: 1 });
  assert.deepEqual(lengths(1, 0.99999), { required: 1, predicted: 0.99999 });
  assert.deepEqual(lengths(1, 1e-9), { required: 1, predicted: 1e-9 });
  assert.deepEqual(lengths(0, 1), { required: 0, predicted: 1 });
});

test('never draw a partial pair, a negative magnitude or an undefined scale', () => {
  assert.equal(lengths(0, 0), null);
  for (const value of [-1, NaN, Infinity, -Infinity]) {
    assert.equal(lengths(value, 1), null);
    assert.equal(lengths(1, value), null);
  }
  assert.equal(dragLengths({ ...large, stage: 'revealed', requiredMilliN: 1 } as FallModelProps), null);
});
