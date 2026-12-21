import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createDailyReceipts, DAILY_RECEIPT_PREFIX } from './receipt.ts';

const sample = { dayKey: '2026-12-21', id: 'sticky-or-springy' };
function makeStore() {
  const data = new Map<string, string>([['streak/v1', '{"days":[]}'], ['progress/v2/example', 'original']]);
  let blocked = false;
  let tail: Promise<unknown> = Promise.resolve();
  const store = createDailyReceipts({
    getItem: async key => { if (blocked) throw Error('unreadable'); return data.get(key) ?? null; },
    setItem: async (key, value) => { if (blocked) throw Error('unwritable'); data.set(key, value); },
  }, task => {
    const result = tail.then(task);
    tail = result.catch(() => undefined);
    return result;
  });
  return { data, store, deny: () => { blocked = true; } };
}

test('today’s first prediction wins requests from two screens sharing the writer', async () => {
  const { data, store } = makeStore();
  assert.equal(await store.load(sample), undefined);
  assert.deepEqual(await Promise.all([store.save(sample, 0), store.save(sample, 2)]), [
    { pick: 0, saved: true, fresh: true }, { pick: 0, saved: true, fresh: false },
  ]);
  assert.equal(await store.load(sample), 0);
  assert.equal(data.get('streak/v1'), '{"days":[]}');
  assert.equal(data.get('progress/v2/example'), 'original');
});

test('dates are isolated, storage is bounded and an older open day can’t overwrite a newer slot', async () => {
  const { data, store } = makeStore();
  const makeDay = (n: number) => ({ ...sample, dayKey: new Date(Date.UTC(2026, 11, 21 + n)).toISOString().slice(0, 10) });
  for (let n = 0; n < 128; n++) await store.save(makeDay(n), 1);
  assert.equal(data.size, 32 + 2);
  assert.equal(await store.load(makeDay(127)), 1);
  assert.equal(await store.load(makeDay(0)), undefined);
  assert.deepEqual(await store.save(makeDay(0), 2), { pick: 2, saved: false, fresh: true });
  assert.equal(await store.load(makeDay(96)), 1);
});

test('stale or malformed packets are never shown as a learner’s answer', async () => {
  const { data, store } = makeStore();
  await store.save(sample, 2);
  const key = [...data.keys()].find(k => k.startsWith(DAILY_RECEIPT_PREFIX))!;
  assert.equal(await store.load({ ...sample, id: 'another-lab' }), undefined);
  data.set(key, JSON.stringify({ ...sample, pick: 3 }));
  assert.equal(await store.load(sample), undefined);
});

test('a rejected device read still permits a local reveal, never an unsafe overwrite', async () => {
  const { data, deny, store } = makeStore();
  deny();
  assert.equal(await store.load(sample), undefined);
  assert.deepEqual(await store.save(sample, 1), { pick: 1, saved: false, fresh: true });
  assert.equal(data.size, 2);
});

test('a pending read or busy writer does not block the daily reveal or start a late write', async () => {
  let unlock!: () => void;
  const pendingLock = new Promise<void>(resolve => { unlock = resolve; });
  let writes = 0;
  const store = createDailyReceipts({
    getItem: async () => new Promise<null>(() => {}),
    setItem: async () => { writes++; },
  }, task => pendingLock.then(task), 10);
  assert.equal(await store.load(sample), undefined);
  assert.deepEqual(await store.save(sample, 1), { pick: 1, saved: false, fresh: true });
  unlock();
  await pendingLock;
  assert.equal(writes, 0);
});

test('reset does not wait for the Daily writer, and a previously queued save stays cancelled', async () => {
  const gate = Promise.withResolvers<void>();
  let writes = 0;
  const store = createDailyReceipts({ getItem: async () => null, setItem: async () => { writes++; } },
    async task => { await gate.promise; return task(); });
  const queued = store.save(sample, 2);
  store.invalidateForReset();
  gate.resolve();
  assert.deepEqual(await queued, { pick: 2, saved: false, fresh: true });
  assert.equal(writes, 0);
  assert.equal((await store.save(sample, 1)).saved, true, 'a new post-reset choice works normally');
});
