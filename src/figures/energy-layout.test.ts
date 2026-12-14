import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { VAN } from '../content/work-done.ts';
import { CLIFF, SLIDE, STONES } from '../content/where-the-energy-goes.ts';
import { WINCH } from '../content/power-and-efficiency.ts';
import { sig } from '../physics/format.ts';
import { flightTime } from '../physics/projectile.ts';
import { revealed } from '../session/reveal.ts';
import type { RampFig, SlideFig } from '../content/types.ts';
import { cliffMap, cliffProbe, rampWorkRows, slideNumbers, winchMap, winchVectors } from './energy-layout.ts';

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≠ ${expected}`);
}

test('Ramp: no worked multiplier until the push is revealed; both comparisons use honest rounding', () => {
  const fig: RampFig = { kind: 'ramp', ...VAN, work: true, push: 'afterCheck' };
  assert.deepEqual(rampWorkRows(fig), []);
  assert.deepEqual(rampWorkRows({ ...fig, push: 'unknown' }), []);
  assert.deepEqual(rampWorkRows({ ...fig, work: undefined, push: 'shown' }), []);
  const after = revealed(fig);
  assert.ok(after.kind === 'ramp');
  for (const L of [1.6, 2, 2.4, 2.8, 3, 3.2, 3.6, 4]) {
    const [ramp, lift] = rampWorkRows(after, L);
    for (const [line, distance] of [[ramp, L], [lift, 1.2]] as const) {
      const match = /([\d.]+) N × ([\d.]+) m ≈ (\d+) J$/.exec(line);
      assert.ok(match, line);
      near(+match[2], distance);
      assert.equal(Math.round(+match[1] * distance), +match[3], line);
      assert.equal(+match[3], Math.round(40 * 9.81 * 1.2));
    }
  }
});

test('Slide: even the narrowest kinetic strip keeps its value, using Ep − FL before rounding', () => {
  const fig: SlideFig = { kind: 'slide', ...SLIDE, F: 82.625 };
  for (let i = 30; i <= 70; i++) {
    const { ep, heat, ek, v } = slideNumbers(fig, i / 10);
    near(ep, 613.125);
    near(heat, fig.F * i / 10);
    near(ek, 0.5 * fig.m * v * v);
    near(ep, heat + ek);
    assert.ok(ek > 0);
  }
  assert.equal(sig(slideNumbers(fig, 7).ek), '34.8');
});

test('Cliff: one scale on both axes, a complete velocity vector and no fictitious impact at 3.05 s', () => {
  const { sea, edge, perMetre, perSpeed, column } = cliffMap;
  const launch = { ...CLIFF, angle: STONES[0].angle };
  for (let i = 0; i <= 61; i++) {
    const t = i / 20;
    const { x, y, tip, ep, ek, total } = cliffProbe(launch, t);
    const u = 12 / Math.SQRT2;
    const height = 20 + u * t - 0.5 * 9.81 * t * t;
    near((x - edge) / perMetre, u * t);
    near((sea - y) / perMetre, height);
    near((tip[0] - x) / perSpeed, u);
    near((tip[1] - y) / perSpeed, 9.81 * t - u);
    assert.ok(tip[1] > 6 && tip[1] < 224 && tip[0] + 6 < column.x);
    assert.ok(ep > 0);
    near(ep, 0.4 * 9.81 * height);
    near(ep + ek, total);
    near(total, 107.28);
  }
  assert.equal(sig(cliffProbe(launch, 3.05).ep), '0.986');
  assert.ok(flightTime(launch) > 3.05);
  near(cliffProbe(launch, flightTime(launch)).ep, 0);
});

test('Winch: doubling the mass halves the actual velocity arrow, even at the largest load', () => {
  const power = WINCH.m * 9.81 * WINCH.h / WINCH.t;
  const at = (m: number) => winchVectors(9.81 * m, power / (9.81 * m));
  const baseline = at(120);
  for (let m = 40; m <= 240; m += 10) {
    const { tension, velocity } = at(m);
    near(tension / baseline.tension, m / 120);
    near(velocity / baseline.velocity, 120 / m);
    assert.ok(velocity >= 8 - 1e-8 && tension > 4.7);
    // Pallet at the top: the force arrow stops below the pulley's lower edge.
    const { ground, perMetre, hookOffset, pulley, radius } = winchMap;
    assert.ok(ground - WINCH.h * perMetre - hookOffset - tension > pulley[1] + radius + 4);
  }
});

// Guard the bigger stage as a single isotropic mapping. The downwards throw
// and late fall must not clip a velocity arrow just to fill more of the view.
test('the enlarged cliff fits every endpoint and velocity arrow with room for the instrument', () => {
  const cases = [
    ...STONES.map(s => ({ ...CLIFF, angle: s.angle })),
    { m: 1, h: 10, u: 0, angle: -90 },
  ];
  for (const launch of cases) {
    const end = flightTime(launch);
    for (let i = 0; i <= 100; i++) {
      const t = end * i / 100;
      const frame = cliffProbe(launch, t);
      assert.ok(frame.x >= 40 && frame.x <= cliffMap.column.x - 8);
      assert.ok(frame.y >= 11 && frame.y <= cliffMap.sea);
      assert.ok(frame.tip[0] + 6 < cliffMap.column.x);
      assert.ok(frame.tip[1] > 4 && frame.tip[1] < 225);
      near(frame.ek + frame.ep, frame.total);
    }
  }
});
