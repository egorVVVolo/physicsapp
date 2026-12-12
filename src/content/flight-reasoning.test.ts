import test from 'node:test';
import assert from 'node:assert/strict';
import { vectors, projectiles } from './motion/flight.ts';
import { motionReading } from './motion/phone-reading.ts';
import { shelfExperiment } from '../physics/projectile-lesson.ts';
import { responseMissCue } from '../session/measurement.ts';

function response(lesson: typeof vectors | typeof projectiles, id: string) {
  const screen = [...lesson.story, ...lesson.skillCheck].find(item => item.id === id);
  assert.ok(screen?.kind === 'response');
  return screen;
}

test('route, projection and magnitude diagnose different numerical near-misses without giving the result', () => {
  const boat = response(vectors, 'base'), glider = response(vectors, 'north-ref'), robot = response(vectors, 'result');
  assert.match(responseMissCue(boat, '14 km') ?? '', /distance sailed/);
  assert.match(responseMissCue(boat, '100 km') ?? '', /km²/);
  assert.match(responseMissCue(boat, '2 km') ?? '', /opposite legs/);
  for (const value of ['15.588', '15,59', '15.6']) {
    assert.match(responseMissCue(glider, value + ' km') ?? '', /north component/);
  }
  assert.match(responseMissCue(glider, '36 km') ?? '', /longer/);
  assert.match(responseMissCue(glider, '18 km') ?? '', /entire/);
  assert.match(responseMissCue(robot, '−13 m') ?? '', /magnitude/);
  assert.match(responseMissCue(robot, '17 m') ?? '', /two sides/);
  assert.match(responseMissCue(robot, '169 m') ?? '', /squared/);
  assert.match(responseMissCue(robot, '7 m') ?? '', /perpendicular/);
  assert.equal(responseMissCue(glider, '15.59 m'), 'Use the requested unit: km.');
  assert.equal(responseMissCue(glider, '9 km'), undefined);
  assert.equal(responseMissCue(glider, '2 km'), glider.hint);
  assert.doesNotMatch(glider.missCues!.map(item => item.cue).join(' '), /\b9\s*km/);
});

test('phone examples explain anticlockwise bearings and the spacing of equal clock ticks', () => {
  const route = motionReading(vectors.id, 'geometry')!, flight = motionReading(projectiles.id, 'components')!;
  assert.match(route[1].body, /north is 90° and west is 180°/);
  assert.match(flight[0].body, /positive time/);
  assert.ok(flight[1].body.includes((shelfExperiment.landingTime / 4).toFixed(2) + ' s'));
  assert.match(flight[1].body, /horizontal speed/);
});

test('projectile retries point to a physical quantity or event, not the numerical solution', () => {
  const base = response(projectiles, 'base'), time = response(projectiles, 'time'), range = response(projectiles, 'range');
  assert.match(responseMissCue(base, '5 m') ?? '', /units/);
  assert.match(responseMissCue(time, '0.25 s') ?? '', /squared/);
  assert.match(responseMissCue(time, '−0.5 s') ?? '', /before/);
  assert.match(responseMissCue(time, '0.35 s') ?? '', /half/);
  assert.match(responseMissCue(range, '7 m') ?? '', /velocity/);
  assert.match(responseMissCue(range, '0.40 m') ?? '', /duration/);
  assert.match(responseMissCue(range, '17.5 m') ?? '', /Dividing/);
  assert.equal(responseMissCue(time, '0.25 m'), 'Use the requested unit: s.');
  assert.equal(responseMissCue(time, '0.50 s'), undefined);
  assert.equal(responseMissCue(range, '2.8 m'), undefined);
  assert.doesNotMatch(time.missCues!.map(item => item.cue).join(' '), /0\.5\s*s/);
});

test('moving the floor tests selection of the landing condition, retaining all saved choice keys', () => {
  const turn = projectiles.story.find(s => s.id === 'turn');
  assert.ok(turn?.kind === 'choice');
  assert.match(turn.prompt, /4 m ledge.*up as positive.*no longer holds at landing/);
  assert.deepEqual(turn.options.map(o => [o.id, Boolean(o.correct)]), [['right', true], ['alt0', false], ['alt1', false]]);
  assert.match(turn.options[0].label, /Δy = 0/);
  assert.match(turn.options[1].label, /aᵧ = −g/);
  assert.match(turn.options[2].label, /vₓ = uₓ/);
  assert.doesNotMatch([turn.prompt, ...turn.options.map(o=>o.label)].join(' '), /−4|−h/);
  assert.match(turn.why, /Δy = −h rather than Δy = 0/);
});
