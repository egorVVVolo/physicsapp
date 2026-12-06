import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceBridge, bridgeStart, graphOverlay, heightZeroOffset, pickMethod, plotX, plotY,
  practicePoints, practiceSlope, readHeight } from './free-fall-slope-bridge.ts';
import { freeFall } from '../content/motion/modelling.ts';
import { motionTransfer } from '../practice/motion-transfer.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-10, `${a} not ${b}`);

test('a fixed nonzero height offset biases a one-point ratio but not the slope', () => {
  const [a, b] = practicePoints;
  near(readHeight(0), .1);
  near(a.height, .6);
  near(b.height, 1.6);
  near(practiceSlope.rise, 1);
  near(practiceSlope.run, .20);
  near(practiceSlope.onePoint, 6);
  near(practiceSlope.value, 5);
  near(practiceSlope.gravity, 10);
  assert.notEqual(practiceSlope.onePoint, practiceSlope.value);
});

test('both measured points sit on the fitted plot; the dotted origin is not on it', () => {
  assert.ok(plotY(heightZeroOffset) < plotY(0));
  const [a, b] = practicePoints;
  const screenSlope = (plotY(readHeight(0)) - plotY(readHeight(.34))) / (plotX(.34) - plotX(0));
  near((plotY(a.height) - plotY(b.height)) / (plotX(b.timeSquared) - plotX(a.timeSquared)), screenSlope);
  assert.ok((plotY(0) - plotY(a.height)) / (plotX(a.timeSquared) - plotX(0)) > screenSlope);
});

test('the origin attempt leaves the same graph activity: retry, then show slope, then g', () => {
  const choices = advanceBridge(bridgeStart);
  assert.equal(choices.stage, 'choose');
  assert.equal(graphOverlay(choices), 'none');
  assert.strictEqual(advanceBridge(choices), choices);
  const retry = advanceBridge(pickMethod(choices, 'origin'));
  assert.equal(retry.stage, 'choose');
  assert.equal(graphOverlay(retry), 'origin');
  assert.equal(retry.selected, undefined);
  assert.strictEqual(pickMethod(retry, 'origin'), retry);
  const selected = pickMethod(retry, 'pair');
  assert.equal(graphOverlay(selected), 'origin', 'selecting the button does not reveal the answer');
  const gradient = advanceBridge(selected);
  assert.equal(gradient.stage, 'gradient');
  assert.equal(graphOverlay(gradient), 'pair');
  const gravity = advanceBridge(gradient);
  assert.equal(gravity.stage, 'gravity');
  assert.equal(graphOverlay(gravity), 'pair');
});

test('bridge scope stays local: old checkpoint, official answer and unseen follow-up retain their identities', () => {
  const saved = { v: 2, lessonId: 'measuring-g', state: { ...startState, index: 1 } };
  const old = parseProgress(JSON.stringify(saved), freeFall);
  assert.equal(old?.state.index, 1);
  const bridge = itemsOf(freeFall)[1];
  assert.ok(bridge.kind === 'screen' && bridge.screen.id === 'axis');
  const fit = freeFall.skillCheck[0];
  assert.ok(fit.kind === 'response' && 'value' in fit.answer);
  near(fit.answer.value, 9.8);
  const transfer = motionTransfer('transfer-fit-with-offset')?.screen;
  assert.ok(transfer?.kind === 'response' && 'value' in transfer.answer);
  assert.notEqual(transfer.answer.value, practiceSlope.gravity);
});
