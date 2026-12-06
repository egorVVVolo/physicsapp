import test from 'node:test';
import assert from 'node:assert/strict';
import { acceleration } from './motion/modelling.ts';
import { brakingDistance, position, speedAfter } from '../physics/kinematics.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';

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
  assert.equal(worked.body.length, 3);
  assert.match(clean(worked.body[0]), /24.*9.*15 m/);
  assert.match(clean(worked.body[1]), /6.*9.*15 m/);
  assert.match(worked.body[1], /constant acceleration/);
  assert.match(worked.body[2], /2aΔx = \(u \+ v\)\(v − u\) = v² − u²/);
  assert.match(clean(worked.body[2]), /8 m/);
});

test('the comparison refers to one position, not one instant', () => {
  const comparison = acceleration.story.find(screen => screen.id === 'turn');
  assert.ok(comparison?.kind === 'choice');
  assert.match(comparison.prompt, /crosses that mark/);
  assert.match(comparison.why, /time.*not (needed|given)/i);
  assert.match(comparison.why, /6\.9/);
});

test('a fresh transfer has its own identity without borrowing a saved answer or score', () => {
  const [stop, gate, , westbound] = acceleration.skillCheck;
  assert.ok(stop.kind === 'response' && 'value' in stop.answer);
  assert.ok(gate.kind === 'response' && 'value' in gate.answer);
  assert.equal(stop.answer.value, brakingDistance(12, -3));
  assert.equal(clean(gate.prompt), 'A cart enters a 4 m braking zone at 8 m/s and decelerates at 2 m/s². Calculate its exit speed in m/s to one decimal place.');
  assert.equal(gate.answer.value, speedAfter(8, -2, 4));
  assert.ok(westbound.kind === 'response' && 'value' in westbound.answer);
  assert.match(westbound.prompt, /10 m\/s west|west at 10 m\/s/);
  assert.match(westbound.prompt, /11 m/);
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
