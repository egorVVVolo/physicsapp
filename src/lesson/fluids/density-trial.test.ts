import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../../content/lessons.ts';
import { tankNumbers } from '../../figures/fluids-layout.ts';
import { densityDrop, densityExperiment, densityPoseAt, sampleDensityReplay } from './density-trial.ts';

const s = lessons['density-upthrust'].story[1];
assert.ok(s.kind === 'predict' && s.fig?.kind === 'tank');
const fig = s.fig;
const near = (actual: number, expected: number, tolerance = 1e-10) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' ≠ ' + expected);

test('sealed water: the steel changes what is displaced on board, in air and on the bottom', () => {
  const n = tankNumbers(fig);
  const setup = densityExperiment(fig);
  const at = (t: number) => sampleDensityReplay(setup.track, t);
  const air = at(0.92), start = at(0), end = at(densityDrop.end);
  near(start.level, (5920 + 1080) / 500);
  near(air.level, (5920 + 300) / 500);
  near(end.level, (5920 + 300 + 100) / 500);
  assert.ok(air.level < end.level && end.level < start.level);
  assert.ok(air.blockY > start.blockY && end.blockY === 0);
  near(end.blockX, n.floorX);
  near(start.blockY, start.deck);
  assert.ok(end.deck > start.deck);
  assert.equal(setup.relation, 'below');
  assert.deepEqual(at(-1), start);
  assert.deepEqual(at(9), end);
});

test('UI-only interpolation respects the same physical geometry throughout the film', () => {
  const n = tankNumbers(fig);
  const { track } = densityExperiment(fig);
  for (let i = 0; i < 1025; i++) {
    const time = i / 500;
    const a = sampleDensityReplay(track, time);
    const b = densityPoseAt(n, time);
    near(a.level, b.level, .02); // < 0.2 SVG unit at the authored scale
    near(a.deck, b.deck, .03);
    near(a.blockY, b.blockY, .03);
    near(a.blockX, b.blockX, .03);
    assert.ok(a.blockY >= 0 && a.blockX > 0 && a.blockX < n.width);
  }
});

test('the hand shares support only until the block separates from the deck', () => {
  const n = tankNumbers(fig);
  for (let i = 31; i <= 55; i++) {
    const q = densityPoseAt(n, i / 100);
    near(q.blockY, q.deck);
    near(q.blockX, n.boatX + 1.2);
  }
  for (let i = 56; i <= 95; i++) {
    const q = densityPoseAt(n, i / 100);
    assert.ok(q.blockY > q.deck);
    near(q.level, 12.44);
  }
});
