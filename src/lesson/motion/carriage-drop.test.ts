import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carriageDrop } from './carriage-drop.ts';

test('halfway through the same fall the train has covered half its run, but the ball has only fallen a quarter', () => {
  const view = carriageDrop('platform', 0.5);
  assert.equal(view.ballX, 1.2);
  assert.equal(view.markX, 1.2);
  assert.ok(Math.abs(view.drop - 0.45) < 1e-10);
  assert.equal(view.postX, 0);
});

test('the two cameras disagree about the path, not the impact point or the time', () => {
  for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
    const ground = carriageDrop('platform', fraction);
    const train = carriageDrop('carriage', fraction);
    assert.deepEqual([train.markX, train.ballX], [0, 0]);
    assert.equal(train.drop, ground.drop);
    assert.equal(train.postX, ground.postX - ground.markX);
    assert.equal(ground.markX, ground.ballX);
  }
  assert.deepEqual(carriageDrop('platform', 1), { ballX: 2.4, markX: 2.4, drop: 1.8, postX: 0 });
});
