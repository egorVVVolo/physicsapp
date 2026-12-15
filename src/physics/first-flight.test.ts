import assert from 'node:assert/strict';
import test from 'node:test';
import { flightAt } from './first-flight.ts';
import { flightTime, projectilePosition } from './projectile.ts';

test('first flight: both marks match the free-fall model throughout the film', () => {
  for (const h of [0.4, 1.25, 4]) {
    const drop = { u: 0, angle: 0, h };
    const seconds = flightTime(drop);
    for (const fast of [false, true]) {
      const launch = { ...drop, u: fast ? 4 : 2 };
      assert.equal(flightTime(launch), seconds);
      for (let frame = 0; frame <= 120; frame++) {
        const t = frame / 120;
        const dots = flightAt(t, fast);
        const a = projectilePosition(t * seconds, drop);
        const b = projectilePosition(t * seconds, launch);
        assert.equal(a.y, b.y);
        assert.equal(a.x, 0);
        assert.ok(Math.abs((h - a.y) / h - dots.down) < 1e-12);
        assert.ok(Math.abs(b.x / (2 * seconds) - dots.across) < 1e-12);
      }
    }
  }
});

test('first flight: release, half-time freeze frame and impact do not depend on frame rate', () => {
  assert.deepEqual(flightAt(-0.02, false), { down: 0, across: 0 });
  assert.deepEqual(flightAt(0.5, false), { down: 0.25, across: 0.5 });
  assert.deepEqual(flightAt(0.5, true), { down: 0.25, across: 1 });
  assert.deepEqual(flightAt(1, false), { down: 1, across: 1 });
  assert.deepEqual(flightAt(1.05, true), { down: 1, across: 2 });
});
