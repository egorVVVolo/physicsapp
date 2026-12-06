import test from 'node:test';
import assert from 'node:assert/strict';
import { anotherSeat } from './motion/modelling.ts';
import { frameSample, observerTransfer } from '../physics/relative-motion.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';

test('the relative motion lesson keeps the published story and assessment order', () => {
  assert.deepEqual(anotherSeat.story.map(screen => screen.id), ['camera', 'rule', 'base', 'turn', 'replay', 'challenge']);
  assert.deepEqual(anotherSeat.skillCheck.map(screen => screen.id), ['camera-speed', 'overtake', 'frame-sign']);
  assert.equal(anotherSeat.minutes, 8);
  for (const id of ['camera', 'replay']) {
    const screen = anotherSeat.story.find(screen => screen.id === id);
    assert.ok(screen?.kind === 'lab');
    assert.equal(screen.experiment, 'frame');
  }
  const saved = { v: 2, lessonId: 'another-seat', state: { ...startState, index: 8, picks: { overtake: '6' } } };
  const restored = parseProgress(JSON.stringify(saved), anotherSeat);
  assert.equal(restored?.state.index, 8);
  assert.equal(restored?.state.picks.overtake, '6');
  const item = itemsOf(anotherSeat)[8];
  assert.ok(item.kind === 'screen' && item.screen.id === 'overtake');
});

test('the two-step worked example agrees with the two camera readings', () => {
  const rule = anotherSeat.story.find(screen => screen.id === 'rule');
  assert.ok(rule?.kind === 'text');
  assert.equal(rule.body.length, 2);
  assert.match(rule.body[0], new RegExp('moves ' + frameSample(1, 'platform').passenger.velocity + ' m east'));
  assert.ok(rule.body[1].includes('−' + Math.abs(frameSample(1, 'carriage').lamp.velocity) + ' m'));
});

test('the assessed quantities retain their units and the inverse transfer has the correct sign', () => {
  const [camera, overtake, explanation] = anotherSeat.skillCheck;
  assert.ok(camera.kind === 'response' && 'value' in camera.answer);
  assert.equal(camera.answer.value, 6);
  assert.equal(camera.answer.unit, 'm/s');
  assert.ok(overtake.kind === 'response' && 'value' in overtake.answer);
  assert.equal(overtake.answer.value, 6);
  assert.equal(overtake.answer.unit, 's');
  assert.ok(explanation.kind === 'response' && 'criterion' in explanation.answer);
  assert.match(explanation.answer.criterion, /stationary.*subtracts.*negative/);
  const inverse = anotherSeat.story.at(-1);
  assert.ok(inverse?.kind === 'challenge');
  assert.ok(inverse.solution.includes('−' + Math.abs(observerTransfer.bodyPlatformVelocity) + ' m/s'));
});
