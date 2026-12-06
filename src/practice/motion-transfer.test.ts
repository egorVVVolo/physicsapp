import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { motionTransfer, transferForRun, transferModes } from './motion-transfer.ts';

test('a specific assessed difficulty selects a fresh task without borrowing answered or unrelated skills', () => {
  assert.equal(transferForRun('velocity-graph', { 'greenhouse-cart.displacement': 'revealed' })?.id, 'signed-area');
  assert.equal(transferForRun('velocity-graph', { 'greenhouse-cart.displacement': 'independent' }), undefined);
  assert.equal(transferForRun('measuring-g', { 'greenhouse-cart.displacement': 'revealed' }), undefined);
  assert.equal(transferForRun('motion-workout', { inspection: 'assisted', 'cp1-raw-g': 'revealed' })?.id, 'fit-with-offset');
  assert.equal(transferForRun('motion-workout', {}), undefined);
});

test('each transfer route has one new deterministic question and an honest numerical key', () => {
  const keys = [3, 1, 9.8, 5];
  assert.equal(transferModes.length, keys.length);
  for (const [i, mode] of transferModes.entries()) {
    const item = motionTransfer(mode);
    assert.ok(item?.screen.kind === 'response' && 'value' in item.screen.answer);
    assert.ok(Math.abs(item.screen.answer.value - keys[i]) < 1e-10);
    assert.ok(item.screen.id.startsWith('fresh-'));
  }
  assert.equal(motionTransfer('transfer-unknown'), undefined);
});
