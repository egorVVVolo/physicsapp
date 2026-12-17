import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderTarget } from './order-target.ts';

const pool = ['d', 'c', 'a', 'b'].map(id => ({ id }));

test('an order stays among the shuffled choices, even after the last visible one disappears', () => {
  assert.equal(orderTarget(pool, ['c', null, null, null], 'c'), 'a');
  assert.equal(orderTarget(pool, ['c', 'a', null, null], 'a'), 'b');
  assert.equal(orderTarget(pool, ['c', 'a', 'b', null], 'b'), 'd');
  assert.equal(orderTarget(pool, ['c', 'a', 'b', 'd'], 'd'), null);
});

test('returning a row exposes its own card; retries skip the retained prefix', () => {
  assert.equal(orderTarget(pool, ['d', null, 'b', null], 'a'), 'a');
  assert.equal(orderTarget(pool, ['d', null, null, null]), 'c');
  assert.equal(orderTarget(pool, [null, null, null, null]), 'd');
});
