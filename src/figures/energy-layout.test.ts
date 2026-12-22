import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { VAN } from '../content/work-done.ts';
import { CLIFF, SLIDE, STONES } from '../content/where-the-energy-goes.ts';
import { WINCH } from '../content/power-and-efficiency.ts';
import { sig } from '../physics/format.ts';
import { flightTime } from '../physics/projectile.ts';
import { revealed } from '../session/reveal.ts';
import type { RampFig, SlideFig } from '../content/types.ts';
import {
  barrierReading, cliffMap, cliffProbe, dropCamera, flightExposures, gateFrame, rampStage, rampWorkRows,
  slideNumbers, squareGuides, winchMap, winchVectors, winchWindow,
} from './energy-layout.ts';

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≠ ${expected}`);
}

test('Ramp: only a valid setup advances the load, and the push always ends at its back face above the ground', () => {
  const fig: RampFig = { kind: 'ramp', ...VAN, work: true, push: 'shown' };
  for (const L of [1.6, 2, 2.4, 2.8, 3.2, 3.6, 4]) {
    const r = rampStage(fig, L);
    assert.equal(r.finish > r.start, L === 3.2);
    near(r.pushLength / r.F, 0.18);
    const sin = r.rise / r.length, cos = r.run / r.length;
    for (const where of [r.start, r.finish]) {
      const tail = where - (25 + r.pushLength) * r.scale;
      const depth = 2 + 43 * r.scale;
      const x = r.edge - r.run + tail * cos - depth * sin;
      const y = r.ground - tail * sin - depth * cos;
      assert.ok(x > 5 && x < 334 && y > 55 && y < r.ground - 1, 'the force arrow fits the bay');
      assert.ok(where + 24 * r.scale <= r.length + 1e-8, 'front of washer stays on the ramp');
    }
    if (r.fit?.fits) near(r.finish + 24 * r.scale, r.length);
  }
  const hidden = rampStage({ ...fig, push: 'afterCheck' });
  assert.equal(hidden.start, hidden.finish);
  assert.notEqual(hidden.pushLength, hidden.F * 0.18);
});

test('Barrier: the dashed square is the real energy budget, with signed headroom at every whole speed', () => {
  for (const mass of [400, 200]) {
    for (let v = 0; v <= 20; v++) {
      const trial = barrierReading(mass, v, 25000);
      near(trial.limitSpeed ** 2 * mass / 2, 25000);
      near(trial.margin, 25000 - mass * v * v / 2);
      assert.equal(trial.over, v > (mass === 400 ? 11 : 15));
    }
  }
  assert.equal(barrierReading(400, 11, 25000).status, '0.8 kJ left');
  assert.equal(barrierReading(400, 12, 25000).status, '3.8 kJ over');
  assert.equal(barrierReading(500, 10, 25000).status, 'At limit');
});

test('Speed grid: keep the original square and uncover its other three copies without changing the barrier outline', () => {
  const grid = (v: number, barrier = false) => squareGuides(10, v, barrier);
  assert.equal(grid(5), 10);
  assert.equal(grid(10), 10);
  assert.equal(grid(15), 15);
  assert.equal(grid(20), 20);
  assert.equal(grid(20, true), 10);
});

test('Camera: record the between-tick instant, keep live readings truthful, and clear the shot on rewind', () => {
  for (const m of [1, 2]) {
    const drop = { u: 0, angle: -90, h: 10, m };
    for (const t of [...Array.from({ length: 29 }, (_, i) => i / 20), 1.05, 1]) {
      const camera = dropCamera(drop.h, t);
      const frame = cliffProbe(drop, t, camera.perMetre);
      near(frame.y, cliffMap.sea - camera.span * frame.ep / frame.total);
      if (t <= 1) assert.equal(camera.shot, undefined);
      else {
        assert.ok(camera.shot !== undefined && camera.shot > 1 && camera.shot < 1.05);
        assert.equal(camera.shot.toFixed(2), '1.01');
        const event = cliffProbe(drop, camera.shot, camera.perMetre);
        near(event.ek, event.ep);
        near(event.y, camera.midY);
        assert.ok(frame.ek > frame.ep && frame.y > event.y);
      }
    }
  }
  near(dropCamera(5, 1).shot!, Math.sqrt(5 / 9.81));
});

test('Winch: freeze a late lift at the deadline without changing the predicted time to the top', () => {
  for (let m = 40; m <= 240; m += 10) {
    const run = winchWindow(WINCH.h, WINCH.m * WINCH.h / WINCH.t / m);
    near(run.time, m / 10);
    near(run.end, Math.min(18, run.time));
    near(run.rise, Math.min(8, 1440 / m));
    assert.equal(run.fits, m <= 180);
  }
  const late = winchWindow(8, 1 / 3);
  near(late.time, 24);
  near(late.rise, 6);
});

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
  // The longest store reading, 0.986 J, takes 74 viewBox units in the phone font.
  assert.ok(column.valueX - column.x - column.w >= 74 + 4);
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

test('Power gate: the distance is an observation, with no one-second verdict before the run settles', () => {
  for (const speed of [2, 4, 8, 12]) {
    for (const elapsed of [0, 0.05, 0.25, 0.5, 0.75, 0.99, 0.997, 1]) {
      const frame = gateFrame(8, speed, elapsed);
      near(frame.distance, speed * elapsed);
      if (elapsed < 1) {
        assert.equal(frame.result, undefined);
        assert.notEqual(frame.timeText, '1.00');
      } else {
        assert.equal(frame.timeText, '1.00');
        assert.equal(frame.result, speed < 8 ? 'Short' : speed > 8 ? 'Past gate' : 'At gate');
      }
    }
  }
});

test('the horizontal throw leaves evenly timed exposures until impact', () => {
  const shot = { u: 12, h: 20, angle: 0, m: .1 };
  assert.equal(flightExposures(shot, .39).length, 0);
  assert.equal(flightExposures(shot, 1.2).length, 3);
  const frames = flightExposures(shot, 10);
  assert.equal(frames.length, 5);
  for (const [i, frame] of frames.entries()) {
    const t = (i + 1) * .4;
    assert.ok(Math.abs(frame.x - (51 + 6.3 * 12 * t)) < 1e-8);
    assert.ok(Math.abs(frame.y - (47 + 6.3 * 4.905 * t * t)) < 1e-8);
  }
});
