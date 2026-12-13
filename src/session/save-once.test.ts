import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveOnce } from './save-once.ts';

test('a later write failing does not count an earlier successful save twice', async () => {
  let records = 0, credits = 0;
  const record = saveOnce(async () => ++records);
  const credit = saveOnce(async () => {
    if (++credits === 1) throw Error('offline');
    return credits;
  });
  const finish = async () => [await record(), await credit()];
  await assert.rejects(finish(), /offline/);
  assert.deepEqual(await Promise.all([finish(), finish()]), [[1, 2], [1, 2]]);
  assert.equal(records, 1);
  assert.equal(credits, 2);
});

test('two quick taps share a pending write; a new replay has a fresh save handle', async () => {
  let n = 0;
  const prepare = () => saveOnce(async () => ++n);
  const first = prepare();
  assert.deepEqual(await Promise.all([first(), first()]), [1, 1]);
  assert.equal(await prepare()(), 2);
});
