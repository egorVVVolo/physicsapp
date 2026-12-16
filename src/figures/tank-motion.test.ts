import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../content/lessons.ts';
import { revealed } from '../session/reveal.ts';
import { HULL, tankNumbers } from './fluids-layout.ts';
import { densityDrop, densityPoseAt } from './tank-motion.ts';

const lesson = lessons['density-upthrust'];
const hook = lesson.story.find(s => s.id === 'hook');
const ruler = lesson.story.find(s => s.id === 'level');
const rebuild = lesson.story.find(s => s.id === 'hook-again');
assert.ok(hook?.kind === 'predict' && hook.fig?.kind === 'tank');
assert.ok(ruler?.kind === 'estimate' && ruler.after.kind === 'tank' && ruler.after.drop === true);
assert.ok(rebuild?.kind === 'build' && rebuild.fig?.kind === 'tank' && rebuild.fig.drop === 'afterCheck');
const verifiedBuild = revealed(rebuild.fig);
assert.ok(verifiedBuild.kind === 'tank' && verifiedBuild.drop === true);
const openingTank = hook.fig;
const normalFixtures = [openingTank, ruler.after, verifiedBuild];
const near = (actual: number, expected: number, allowed = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= allowed, actual + ' ≠ ' + expected);

test('both settled checked replays and the opening use the authored geometry and same 2.05 s water transfer', () => {
  assert.equal(densityDrop.end, 2.05);
  const expected = [14, 12.44, 12.64];
  for (const fig of normalFixtures) {
    const n = tankNumbers(fig);
    const measured = [0, .75, densityDrop.end].map(t => densityPoseAt(n, t).level);
    measured.forEach((level, i) => near(level, expected[i]));
    near(measured[0] - measured[2], 1.36);
    const start = densityPoseAt(n, 0);
    const end = densityPoseAt(n, densityDrop.end);
    near(start.blockY, start.deck);
    near(end.blockY, n.blockY);
    near(end.blockX, n.floorX);
    assert.deepEqual(densityPoseAt(n, -1), start);
    assert.deepEqual(densityPoseAt(n, 20), end);
  }
});

test('no frame retains a steel load after contact breaks; ruler and hull show the same displacement', () => {
  for (const fig of normalFixtures) {
    const n = tankNumbers(fig);
    for (let i = 0; i <= 20500; i++) {
      const q = densityPoseAt(n, i / 10000);
      const immersion = Math.max(0, Math.min(1, (q.level - q.blockY) / n.bh));
      const boatVolume = (q.level - q.deck + HULL.h) * HULL.foot;
      const remainingLoad = boatVolume - n.boatOnly;
      near(q.level * n.area, n.water + boatVolume + immersion * n.V);
      assert.ok(remainingLoad >= -1e-9 && remainingLoad <= n.withBlock - n.boatOnly + 1e-9);
      const overlapsHullHorizontally = Math.abs(q.blockX - n.boatX) < (n.bw + HULL.len) / 2;
      const deckHeightMatches = Math.abs(q.blockY - q.deck) < 1e-9;
      if (remainingLoad > 1e-9) {
        assert.ok(deckHeightMatches && overlapsHullHorizontally);
        near(q.blockX, n.boatX + 1.2);
      }
      if (overlapsHullHorizontally) assert.ok(q.blockY >= q.deck - 1e-9, 'steel passes through hull');
      if (!deckHeightMatches && q.blockY > q.level) near(q.level, 12.44);
      assert.ok(q.blockY >= 0 && q.blockX - n.bw / 2 >= 0 && q.blockX + n.bw / 2 <= n.width);
    }
  }
});

test('the static experiment still handles neutral and denser blocks without changing their authored endpoints', () => {
  for (const rho of [1000, 3000, 7800, 11000]) {
    const n = tankNumbers(openingTank, rho);
    const open = densityPoseAt(n, 0);
    const settled = densityPoseAt(n, densityDrop.end);
    near(open.level, n.onBoard);
    near(settled.level, n.onBottom);
    near(settled.blockY, n.blockY);
    near(settled.blockX, n.floorX);
    near(settled.deck, settled.level + HULL.h - n.boatOnly / HULL.foot);
    if (rho === 1000) assert.ok(settled.blockY > 0); // suspended, not on the floor
  }
});
