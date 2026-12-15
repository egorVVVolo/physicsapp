import assert from 'node:assert/strict';
import test from 'node:test';
import { brakingDistance, gFromGradient, position, speedAfter, timeAtRest, timeToReach, velocity } from '../../physics/kinematics.ts';
import { verdictCopy } from '../../ui/verdict-copy.ts';
import { motionChecks } from './motion.ts';

function quantity(value: number, unit: string) {
  return String(+value.toPrecision(10)).replace('-', '−') + ' ' + unit;
}

// Check the givens in the prompt as well as the chosen answer: a changed
// angle, starting position or sign can look just as plausible on its own.
function check(id: string, answer: string, ...givens: string[]) {
  const item = motionChecks.find(c => c.id === id);
  assert.ok(item, id);
  for (const given of givens) assert.ok(item.prompt.includes(given), id + ': ' + given);
  assert.equal(item.options[item.correct], answer, id);
  assert.equal(new Set(item.options).size, 3, id);
  assert.ok(!item.hint.includes(answer) && !item.action.includes(answer), id);
}

test('neighbouring subparts target different mistakes; a hint leaves the explanation for Why', () => {
  const local = (part: string) => motionChecks.find(c => c.sources.includes(part))?.id;
  assert.equal(local('distance-direction/yard-distance'), 'cross-yard');
  assert.equal(local('distance-direction/yard-velocity'), 'signed-mean');
  assert.equal(local('velocity-graph/greenhouse-cart.displacement'), 'opposing-areas');
  assert.equal(local('velocity-graph/greenhouse-cart.distance'), 'both-triangles');
  assert.equal(local('velocity-graph/greenhouse-cart.gradient'), undefined); // Reuse Me’s slope check.
  assert.equal(local('one-clock/time'), 'drop-clock');
  assert.equal(local('one-clock/shelf'), 'double-launch');
  for (const { id, action, prompt, hint, why } of motionChecks) {
    const { summary, detail } = verdictCopy({ tone: 'ok', title: 'Correct', why }, 'settled');
    assert.ok(action.length <= 35 && prompt.length <= 145 && hint.length <= 99, id);
    assert.ok(summary && summary.length < 100 && detail && summary !== hint, id);
  }
});

test('photo gaps, stops and reversals change which quantities enter an average', () => {
  check('five-photos', quantity((12 - 2) / ((5 - 1) * 0.5), 'm/s'), 'Five photos', '0.5 s', 'from 2 m to 12 m');
  check('moving-clock', quantity(4 * 30 / (30 - 10), 'm/s'), '4 m/s', '30 s', '10 s stop');
  check('mirror-run', 'Displacement only', '9 m east', '3 m west', 'reverses both directions');
  check('cross-yard', quantity(Math.abs(5 - (-3)) + Math.abs(2 - 5), 'm'), '−3 m', '+5 m', '+2 m');
  check('signed-mean', quantity((6 - 18) / (2 + 2 + 2), 'm/s'), 'East is positive', '6 m east in 2 s', 'waits 2 s', '18 m west in 2 s');
});

test('read position, slope and change of slope using the correct axes and time interval', () => {
  check('flat-readings', 'B only', '3 s', 'stays at −4 m', 'velocity of −4 m/s', quantity(3 * Math.abs(-4), 'm'));
  check('two-crossings', quantity((2 + 8) / 2, 's'), 'symmetric U', '2 s and 8 s');
  check('rail-slope', quantity((-4 - 8) / (5 - 1), 'm/s'), 'tangent at 3 s', '(1 s, 8 m)', '(5 s, −4 m)');
  check('lift-slope', quantity((-8 - (-2)) / 2, 'm/s²') + ', speeds up', '−2 m/s to −8 m/s in 2 s');
});

test('distance adds both sides of zero, displacement keeps the sign of each triangle', () => {
  const skater = { s0: 0, u: -4, a: (2 - (-4)) / 3 };
  const turn = position(timeAtRest(skater)!, skater);
  const end = position(3, skater);
  assert.ok(turn < end && end < 0);
  check('both-triangles', quantity(Math.abs(turn) + (end - turn), 'm'), '−4 m/s to +2 m/s in 3 s', 'distance');
  check('opposing-areas', quantity((5 * 2 - 4 * 4) / 2, 'm'), '+5 m/s over 2 s', '−4 m/s over 4 s', 'displacement');
});

test('braking, a downward root and an intercept on a drop fit use different signed changes', () => {
  check('tram-stop', quantity(brakingDistance(18, -3), 'm'), '18 m/s at −3 m/s²');
  check('zone-exit', quantity(speedAfter(10, -2, 9)!, 'm/s'), '9 m zone', '10 m/s', 'slows at a constant 2 m/s²');
  const lift = { s0: 0, u: -5, a: 2 };
  const first = timeToReach(-4, lift)!;
  assert.ok(first < timeAtRest(lift)!);
  check('lift-exit', quantity(velocity(first, lift), 'm/s'), 'descends at 5 m/s', '+2 m/s²', '4 m down', 'before it turns');
  const elapsed = 10 / ((8 + 2) / 2);
  check('changing-speed', quantity((8 - 2) / elapsed, 'm/s²'), '2 m/s to 8 m/s in 10 m');
  check('drop-offset', quantity(gFromGradient((1.5 - 0.6) / (0.3 - 0.1)), 'm/s²'), '(0.1 s², 0.6 m)', '(0.3 s², 1.5 m)');
});

test('a reversed positive axis changes a sign; a map scale changes length but not angle', () => {
  const angle = Math.PI / 6;
  check('west-positive', quantity(-24 * Math.sin(angle), 'm'), '24 m at 30° east of north', 'West is positive',
    'sin 30°=' + Math.sin(angle).toFixed(1), 'cos 30°≈' + Math.cos(angle).toFixed(3));
  check('scale-reading', quantity(5 * 2, 'm') + ', ' + (90 - 40) + '° N of W', '1 cm means 2 m', '5 cm at 40° west of north');
});

test('horizontal launches use the vertical drop and a shared time; the cyclist must move with the ball', () => {
  const g = 10;
  const fall = (height: number) => Math.sqrt(2 * height / g);
  check('drop-clock', quantity(fall(20), 's'), '20 m ledge', '5 m/s', 'g = 10 m/s²');
  check('double-launch', quantity(6 / 4, 's'), 'same shelf together', '2 m/s and 4 m/s', 'faster lands 6 m out', 'slower ball’s fall time', 'Ignore drag');
  check('lower-roof', quantity(3 * fall(25 - 5), 'm'), '25 m roof', '3 m/s horizontally', '5 m roof', 'g = 10 m/s²');
  check('wall-margin', quantity(14 - g * (4 / 4) ** 2 / 2 - 3, 'm'), '14 m ledge', '4 m/s horizontally', '3 m wall', '4 m away', 'g = 10 m/s²');
  check('moving-drop', quantity(3, 'm/s east'), 'moving east at 3 m/s', 'Ignore drag', 'fall vertically');
});
