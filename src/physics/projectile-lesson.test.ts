import test from 'node:test';
import assert from 'node:assert/strict';
import {
  angleExperiment, complementaryFlights, extraDropEvidence, markerFlight, markerFlightAt, sampleComplementary, sampleShelf, shelfExperiment, trayTransfer, trayTrials,
  type LandingDepth,
} from './projectile-lesson.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);

test('same shelf, same shared clock, equal vertical motion and different horizontal motion', () => {
  assert.deepEqual(shelfExperiment, { height: 1.8, horizontalSpeed: 4, g: 10, landingTime: 0.6, range: 2.4 });
  const first = { time: 0, x: 0, y: 0, landed: false };
  assert.deepEqual(sampleShelf(-1), { launched: first, dropped: first });
  assert.deepEqual(sampleShelf(0.25), {
    launched: { time: 0.25, x: 1, y: -0.3125, landed: false },
    dropped: { time: 0.25, x: 0, y: -0.3125, landed: false },
  });
  assert.deepEqual(sampleShelf(0.80), {
    launched: { time: 0.6, x: 2.4, y: -1.8, landed: true },
    dropped: { time: 0.6, x: 0, y: -1.8, landed: true },
  });
});

test('complementary angles trade speed along the plane for time and land at the same range only when level', () => {
  assert.deepEqual(angleExperiment, { speed: 12, g: 9.81, angles: [30, 60], depths: [0, 4] });
  const level = complementaryFlights(0);
  assert.ok(level.shallow.ux > level.steep.ux);
  assert.ok(level.shallow.landingTime < level.steep.landingTime);
  near(level.steep.range, level.shallow.range);
  assert.equal(level.shallow.otherRoot, 0);
  assert.equal(level.steep.otherRoot, 0);
  const lower = complementaryFlights(4);
  assert.ok(lower.shallow.range > lower.steep.range);
  for (const flight of [lower.shallow, lower.steep]) {
    assert.ok(flight.otherRoot < 0);
    assert.ok(flight.uy - angleExperiment.g * flight.landingTime < 0);
    near(flight.uy * flight.landingTime - 0.5 * angleExperiment.g * flight.landingTime ** 2, -4);
    near(flight.uy * flight.otherRoot - 0.5 * angleExperiment.g * flight.otherRoot ** 2, -4);
  }
  assert.throws(() => complementaryFlights(-4 as LandingDepth), RangeError);
});

test('the extra-drop comparison starts at a shared distance, not a shared time', () => {
  const { rangeAtLaunchHeight, shallow, steep } = extraDropEvidence;
  assert.ok(shallow.startTime < steep.startTime);
  assert.ok(shallow.downwardSpeed < steep.downwardSpeed);
  assert.ok(shallow.extraTime > steep.extraTime);
  assert.ok(shallow.extraRange > steep.extraRange);
  for (const [key, flight] of Object.entries({ shallow, steep }) as ['shallow' | 'steep', typeof shallow][]) {
    const start = sampleComplementary(flight.startTime, 4)[key];
    near(start.x, rangeAtLaunchHeight);
    near(start.y, 0);
    const end = sampleComplementary(flight.startTime + flight.extraTime, 4)[key];
    near(end.x - start.x, flight.extraRange);
    near(end.y, -4);
    near(flight.extraRange, complementaryFlights(4)[key].ux * flight.extraTime);
    near(4, flight.downwardSpeed * flight.extraTime + 0.5 * angleExperiment.g * flight.extraTime ** 2);
  }
});

test('a shared angle clock freezes one flight at impact while the other continues', () => {
  const { shallow, steep } = complementaryFlights(4);
  const time = (shallow.landingTime + steep.landingTime) / 2;
  const mid = sampleComplementary(time, 4);
  assert.deepEqual(mid.shallow, { time: shallow.landingTime, x: shallow.range, y: -4, landed: true });
  assert.equal(mid.steep.time, time);
  assert.ok(mid.steep.y > -4);
  assert.equal(mid.steep.landed, false);
  assert.deepEqual(sampleComplementary(20, 4).steep, { time: steep.landingTime, x: steep.range, y: -4, landed: true });
  assert.equal(sampleComplementary(0, 0).shallow.landed, false);
});

test('transfer uses the drop to the tray, not the height above the floor', () => {
  near(trayTransfer.depth, 0.550);
  near(trayTransfer.landingTime, Math.sqrt(2 * 0.550 / 9.81));
  near(trayTransfer.range, 2.40 * trayTransfer.landingTime);
  assert.ok(trayTransfer.range >= trayTransfer.minOffset && trayTransfer.range <= trayTransfer.maxOffset);
  assert.equal(trayTransfer.landsInTray, true);
});

test('two positive roots give the marker height, but only one has a falling vertical velocity', () => {
  const [rising, falling] = markerFlight.passes;
  assert.ok(rising.time > 0 && falling.time < markerFlight.landingTime);
  assert.deepEqual([rising.time, falling.time], [0.5, 1.5]);
  assert.deepEqual([rising.vy, falling.vy], [5, -5]);
  for (const pass of markerFlight.passes) {
    near(pass.height, markerFlight.height);
    near(pass.x, markerFlight.ux * pass.time);
    near(pass.height, markerFlightAt(pass.time).height);
  }
  assert.equal(markerFlight.descending, falling);
  near(rising.x, 2);
  near(falling.x, 6);
});

test('at the rim, speed moves the crossing from short to inside to beyond without changing the clock', () => {
  const fall = Math.sqrt(2 * (0.800 - 0.250) / 9.81);
  assert.deepEqual(trayTrials.map(shot => shot.speed), [2.10, 2.40, 2.70]);
  assert.deepEqual(trayTrials.map(shot => shot.location), ['Short', 'Inside', 'Beyond']);
  assert.deepEqual(trayTrials.map(shot => shot.distance.toFixed(3)), ['0.703', '0.804', '0.904']);
  for (const shot of trayTrials) {
    near(shot.time, fall);
    near(shot.distance, shot.speed * fall);
  }
  near(trayTrials[1].distance, trayTransfer.range);
  assert.equal(trayTrials[0].distance < 0.76, true);
  assert.equal(trayTrials[2].distance > 0.86, true);
});
