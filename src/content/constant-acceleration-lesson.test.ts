import test from 'node:test';
import assert from 'node:assert/strict';
import { westboundRun } from './motion/modelling-evidence.ts';
import { motionResponseDisplay } from './motion/response-display.ts';
import { acceleration } from './motion/modelling.ts';
import { brakingDistance, position, speedAfter, timeAtRest, velocity } from '../physics/kinematics.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';
import { responseMissCue } from '../session/measurement.ts';

const clean = (text: string) => text.replace(/\s/g, ' ');

test('the tug warm-up has no formula or worked answer before the prediction', () => {
  const opening = acceleration.story[0];
  assert.ok(opening.kind === 'lab');
  assert.equal(opening.id, 'strip');
  assert.equal(opening.experiment, 'equations');
  assert.match(opening.body, /8 m\/s.*2 m\/s.*3 s/);
  assert.doesNotMatch(opening.body, /15 m|Δx|trapezium/);
  const worked = acceleration.story[1];
  assert.ok(worked.kind === 'text');
  assert.equal(worked.body.length, 4);
  assert.match(clean(worked.body[0]), /initial velocity u.*a < 0.*24.*9.*15 m/);
  assert.match(clean(worked.body[1]), /final velocity v.*6.*9.*15 m/);
  assert.match(worked.body[1], /constant acceleration/);
  assert.match(worked.body[2], /2aΔx = \(u \+ v\)\(v − u\) = v² − u²/);
  assert.match(clean(worked.body[3]), /8 m/);
  assert.ok(worked.body.every(line => line.length < 230));
});

test('braking at one mark and braking until one clock reading are different comparisons', () => {
  const example = acceleration.story.find(screen => screen.id === 'turn');
  assert.ok(example?.kind === 'choice');
  const slow = { s0: 0, u: 6, a: -2 }, fast = { ...slow, u: 10 };
  const time = timeAtRest(slow)!;
  const mark = brakingDistance(slow.u, slow.a);
  const atMark = speedAfter(fast.u, fast.a, mark)!;
  const atTime = velocity(time, fast);
  assert.match(example.prompt, /same instant/);
  assert.match(example.prompt, /6 m\/s.*10 m\/s/);
  assert.match(example.prompt, /crosses that mark/);
  assert.ok(example.why.includes(`at the ${mark} m mark`));
  assert.ok(example.why.includes(`v = ${atMark} m/s`));
  assert.ok(example.why.includes(`At ${time} s`));
  assert.ok(example.why.includes(`${atTime} m/s`));
  assert.ok(position(time, fast) > mark && atMark > atTime);
});

test('the guided braking example does not give away the independent exit-speed answer', () => {
  const gate = acceleration.skillCheck.find(screen => screen.id === 'gate');
  assert.ok(gate?.kind === 'response' && 'value' in gate.answer);
  const worked = acceleration.story.find(screen => screen.id === 'turn');
  assert.ok(worked?.kind === 'choice');
  const roundedGateSpeed = gate.answer.value.toFixed(1);
  assert.equal(roundedGateSpeed, '6.9'); // retain the established check and saved numerical picks
  const learnerCopy = [worked.prompt, worked.why, ...worked.options.flatMap(o => [o.label, o.hint])].join(' ');
  assert.ok(!learnerCopy.includes(roundedGateSpeed));
});

test('a fresh transfer has its own identity without borrowing a saved answer or score', () => {
  const [stop, gate, , westbound] = acceleration.skillCheck;
  assert.ok(stop.kind === 'response' && 'value' in stop.answer);
  assert.ok(gate.kind === 'response' && 'value' in gate.answer);
  assert.equal(stop.answer.value, brakingDistance(12, -3));
  assert.equal(clean(gate.prompt), 'A cart enters a 4 m braking zone at 8 m/s and decelerates at 2 m/s². Calculate its exit speed in m/s to one decimal place.');
  assert.equal(gate.answer.value, speedAfter(8, -2, 4));
  assert.ok(westbound.kind === 'response' && 'value' in westbound.answer);
  assert.equal(westbound.evidence, 'westbound-gates');
  assert.deepEqual(westboundRun, { entryVelocity:-10, acceleration:2, displacement:-11 });
  assert.match(westbound.prompt, /uniformly.*does not turn.*East is positive/);
  assert.match(westbound.prompt, /signed exit velocity/);
  assert.equal(westbound.answer.value, -(speedAfter(10, -2, 11)!));
  assert.equal(westbound.answer.value.toFixed(1), '-7.5');
  assert.notEqual(westbound.answer.value, gate.answer.value);
  const saved = { v: 2, lessonId: 'constant-acceleration', state: {
    ...startState, index: 8, picks: { gate: '6.9' }, outcomes: { gate: 'independent' },
  } };
  const restored = parseProgress(JSON.stringify(saved), acceleration);
  assert.equal(restored?.state.index, 8);
  assert.equal(restored?.state.picks.gate, '6.9');
  assert.equal(restored?.state.outcomes.gate, 'independent');
  assert.equal(restored?.state.picks['westbound-gate'], undefined);
  assert.equal(restored?.state.outcomes['westbound-gate'], undefined);
  const items = itemsOf(acceleration);
  const originalItem = items[8];
  const newItem = items.at(-2);
  assert.ok(originalItem.kind === 'screen' && originalItem.screen.id === 'gate');
  assert.ok(newItem?.kind === 'screen' && newItem.screen.id === 'westbound-gate');
  assert.deepEqual(acceleration.story.map(screen => screen.id), ['strip', 'area-rule', 'base', 'turn', 'measure', 'challenge']);
  assert.deepEqual(acceleration.skillCheck.map(screen => screen.id), ['without-time', 'gate', 'assume', 'westbound-gate', 'scan-displacement']);
});


test('the final transfer independently asks for displacement across a reversal', () => {
  const item = itemsOf(acceleration).at(-1);
  assert.ok(item?.kind === 'screen' && item.screen.kind === 'response');
  const q = item.screen;
  assert.equal(q.id, 'scan-displacement');
  assert.match(q.prompt, /east.*3 m\/s.*constant.*6 s.*west.*5 m\/s.*signed displacement/);
  assert.doesNotMatch(q.prompt, /mean|area|trapezium|equation|−6 m/);
  assert.ok('value' in q.answer);
  assert.equal(q.answer.value, position(6, { s0: 0, u: 3, a: (-5 - 3) / 6 }));
  assert.equal(q.answer.value, -6);
  assert.match(q.why, /linearly.*mean velocity.*−6 m.*reverses/);
  const old = { v: 2, lessonId: 'constant-acceleration', state: {
    ...startState, index: 10, picks: { 'westbound-gate': '-7.5' }, outcomes: { 'westbound-gate': 'independent' },
  } };
  const saved = parseProgress(JSON.stringify(old), acceleration);
  assert.equal(saved?.state.index, itemsOf(acceleration).length - 2);
  assert.equal(saved?.state.outcomes['westbound-gate'], 'independent');
  assert.equal(saved?.state.outcomes[q.id], undefined);
});

test('three constant-acceleration checks distinguish plausible mistakes without showing the answer', () => {
  for (const [id, raw, expected, prohibited] of [
    ['without-time', '4 m', /time.*not a distance/i, '24'],
    ['without-time', '−24 m', /stopping distance.*not signed/i, '24'],
    ['westbound-gate', '+7,5 m s⁻¹', /square root.*rover/i, '7.5'],
    ['westbound-gate', '56 m/s', /velocity squared/i, '7.5'],
    ['scan-displacement', '24 m', /opposite directions.*different signs/i, '−6'],
    ['scan-displacement', '6 m', /below zero.*above zero/i, '−6'],
    ['scan-displacement', '12.75 m', /length of the trip.*displacement/i, '−6'],
  ] as const) {
    const screen = acceleration.skillCheck.find(q => q.id === id);
    assert.ok(screen?.kind === 'response');
    const cue = responseMissCue(screen, raw);
    assert.match(cue ?? '', expected);
    assert.ok(cue && !cue.includes(prohibited), 'the cue does not give the reference');
  }
});

test('measurement format takes priority, and unrecognized numbers get a question rather than a diagnosis', () => {
  const screen = acceleration.skillCheck.find(q => q.id === 'westbound-gate');
  assert.ok(screen?.kind === 'response');
  assert.equal(responseMissCue(screen, '+7.5'), 'Use the requested unit: m/s.');
  assert.equal(responseMissCue(screen, '+7.5 m'), 'Use the requested unit: m/s.');
  assert.equal(responseMissCue(screen, '9 m/s'), screen.hint);
  assert.equal(responseMissCue(screen, '−7.5 m/s'), undefined);
  const old = acceleration.story.find(q => q.id === 'base');
  assert.ok(old?.kind === 'response');
  assert.equal(responseMissCue(old, '12 m'), undefined);
});

test('the first cart check distinguishes the rectangle, triangle and final velocity without giving away the sum', () => {
  const raw = acceleration.story.find(q => q.id === 'base');
  assert.ok(raw?.kind === 'response');
  const cart = motionResponseDisplay(acceleration.id, raw);
  assert.equal(raw.missCues, undefined);
  assert.equal(cart.answer, raw.answer);
  assert.equal(motionResponseDisplay('another-seat', raw), raw);
  for (const [value, clue] of [
    ['24 m', /initial speed/], ['8 m', /accelerat/], ['14 m', /final velocity/], ['56 m', /whole time/],
  ] as const) {
    const hint = responseMissCue(cart, value) ?? '';
    assert.match(hint, clue);
    assert.doesNotMatch(hint, /32/);
  }
  assert.equal(responseMissCue(cart, '32 m'), undefined);
  assert.equal(responseMissCue(cart, '24 m/s'), 'Use the requested unit: m.');
  assert.equal(responseMissCue(cart, '12 m'), cart.hint);
  assert.match(cart.feedback ?? '', /rectangle.*triangle/);
});

test('the recap traces the same three-second tug observation, not an extra second to rest', () => {
  const fig = acceleration.recap.fig;
  assert.ok(fig.kind === 'graph' && fig.y === 'v');
  assert.equal(fig.tMax, 3);
  assert.deepEqual(fig.lines[0].trip, { u: 8, phases: [{ dt: 3, a: -2 }] });
  assert.doesNotMatch(fig.header, /stop/i);
});

test('the written acceleration check projects evidence without changing the saved mark point or bank data', () => {
  const raw = acceleration.skillCheck.find(q => q.id === 'assume');
  assert.ok(raw?.kind === 'response' && 'criterion' in raw.answer);
  const immutable = JSON.stringify(raw);
  const shown = motionResponseDisplay(acceleration.id, raw);
  assert.equal(shown.evidence, 'curved-brake-evidence');
  assert.match(shown.prompt, /assuming constant acceleration.*wrong displacement/i);
  assert.doesNotMatch(shown.prompt, /gradient|signed area|straight line|chord|\b[69]\s*m\b/i);
  assert.equal(shown.answer, raw.answer);
  assert.equal(shown.hint, raw.hint);
  assert.equal(shown.why, raw.why);
  assert.equal(shown.id, raw.id);
  const review = { ...raw, id: 'assume|2026-12-16' };
  const reviewed = motionResponseDisplay(acceleration.id, review);
  assert.deepEqual(reviewed, { ...shown, id: review.id });
  assert.equal(JSON.stringify(raw), immutable);
  assert.equal(raw.evidence, undefined);
  const similarlyNamed = { ...raw, id: 'assume-again' };
  assert.equal(motionResponseDisplay(acceleration.id, similarlyNamed), similarlyNamed);
  assert.equal(motionResponseDisplay('velocity-graph', raw), raw);
  const numeric = { ...raw, answer: { value: 9, unit: 'm', tolerance: 0.1 } };
  assert.equal(motionResponseDisplay(acceleration.id, numeric), numeric);
});
