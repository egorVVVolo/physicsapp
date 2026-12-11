import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { bankOf } from './bank.ts';
import { motionTransfer, transferForRun, transferModeForRetry, transferModes } from './motion-transfer.ts';

test('a specific assessed difficulty selects a fresh task without borrowing answered or unrelated skills', () => {
  assert.equal(transferForRun('velocity-graph', { 'greenhouse-cart.displacement': 'revealed' })?.id, 'signed-area');
  assert.equal(transferForRun('velocity-graph', { 'greenhouse-cart.displacement': 'independent' }), undefined);
  assert.equal(transferForRun('measuring-g', { 'greenhouse-cart.displacement': 'revealed' }), undefined);
  assert.equal(transferForRun('motion-workout', { inspection: 'assisted', 'cp1-raw-g': 'revealed' })?.id, 'fit-with-offset');
  assert.equal(transferForRun('motion-workout', {}), undefined);
});

test('each transfer route has one new deterministic question and an honest numerical key', () => {
  const keys = [3, 1, 9.8, 5, 8, 2/3];
  assert.equal(transferModes.length, keys.length);
  for (const [i, mode] of transferModes.entries()) {
    const item = motionTransfer(mode);
    assert.ok(item?.screen.kind === 'response' && 'value' in item.screen.answer);
    assert.ok(Math.abs(item.screen.answer.value - keys[i]) < 1e-10);
    assert.ok(item.screen.id.startsWith('fresh-'));
  }
  assert.equal(motionTransfer('transfer-unknown'), undefined);
});

test('only an independent retry of an exact, matched item offers its transfer', () => {
  for (const [screenId, mode] of [
    ['inspection', 'transfer-elapsed'],
    ['encoder', 'transfer-signed-area'],
    ['runway-clearance', 'transfer-horizontal-speed'],
  ]) {
    assert.equal(transferModeForRetry('motion-workout', screenId, 'independent'), mode);
    assert.equal(transferModeForRetry('motion-workout', screenId, 'assisted'), undefined);
    assert.equal(transferModeForRetry('motion-workout', screenId, 'revealed'), undefined);
    assert.equal(transferModeForRetry('motion-workout', screenId), undefined);
    assert.equal(transferModeForRetry('another-seat', screenId, 'independent'), undefined);
  }
  assert.equal(transferModeForRetry('motion-workout', 'same-speed-or-place', 'independent'), undefined);
  assert.equal(transferModeForRetry('velocity-graph', 'greenhouse-cart.displacement', 'independent'), undefined);
  // A correct number which is already the expected Earth gravity is not a discriminating transfer check.
  assert.equal(transferModeForRetry('measuring-g', 'fit', 'independent'), undefined);
  assert.equal(transferModeForRetry('motion-workout', 'drop-data', 'independent'), undefined);
  assert.equal(transferModeForRetry('motion-workout', 'cp1-raw-g', 'independent'), undefined);
});

test('retry transfers are different authored questions with independently distinguishable answer keys', () => {
  const sources = bankOf(['motion-workout']);
  for (const sourceId of ['inspection', 'encoder', 'runway-clearance']) {
    const source = sources.find(item => item.screen.id === sourceId)?.screen;
    const mode = transferModeForRetry('motion-workout', sourceId, 'independent')!;
    const newQuestion = motionTransfer(mode)?.screen;
    assert.ok(source?.kind === 'response' && 'value' in source.answer);
    assert.ok(newQuestion?.kind === 'response' && 'value' in newQuestion.answer);
    assert.notEqual(newQuestion.id, source.id);
    assert.notEqual(newQuestion.prompt, source.prompt);
    assert.ok(Math.abs(newQuestion.answer.value - source.answer.value) > source.answer.tolerance + newQuestion.answer.tolerance);
  }
});

test('a missed cart timing comparison offers a new initial-gap problem, never a generic retry', () => {
  const miss = { 'same-speed-or-place': 'assisted' } as const;
  const item = transferForRun('motion-workout', miss);
  assert.equal(item?.id, 'initial-gap');
  assert.match(item?.screen.prompt ?? '', /16 m behind/);
  const answer = item?.screen.answer;
  assert.ok(answer && 'value' in answer);
  assert.equal(answer.value, 8);
  assert.equal(answer.unit, 's');
  assert.equal(3 * answer.value, -16 + answer.value + 0.5 * answer.value ** 2);
  assert.notEqual(3 * 2, -16 + 2 + 0.5 * 2 ** 2, 'they are not together when speeds match');
  assert.equal(transferModeForRetry('motion-workout', 'same-speed-or-place', 'independent'), undefined);
});

test('distance transfer uses an unfamiliar origin and axis without supplying the method', () => {
  const item = transferForRun('distance-direction', { 'yard-velocity':'revealed' });
  assert.equal(item?.id, 'axis-and-wait');
  const answer = item?.screen.answer;
  assert.ok(answer && 'value' in answer);
  assert.equal(answer.value, 2/3);
  assert.equal(answer.unit, 'm/s');
  assert.match(item?.screen.prompt ?? '', /west as positive/);
  assert.equal(transferForRun('distance-direction', { 'yard-velocity':'independent' }), undefined);
});
