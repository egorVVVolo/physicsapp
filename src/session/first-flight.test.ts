import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFirstFlight, FIRST_FLIGHT_KEY as key } from './first-flight.ts';

function device(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const writes: [string, string][] = [];
  const io = {
    async getAllKeys() { return [...data.keys()]; },
    async getItem(k: string) { assert.equal(k, key); return data.get(k) ?? null; },
    async setItem(k: string, value: string) { data.set(k, value); writes.push([k, value]); },
    async removeItem(k: string) { assert.equal(k, key); data.delete(k); },
  };
  let tail = Promise.resolve<unknown>(undefined);
  function lock<T>(task: () => Promise<T>) {
    const next = tail.then(task);
    tail = next.catch(() => undefined);
    return next;
  }
  return { data, io, writes, tab: () => createFirstFlight(io, lock) };
}

test('looking at the experiment earns nothing; only the prediction survives a restart', async () => {
  for (const choice of ['drop', 'launch', 'tie'] as const) {
    const { tab, data, writes } = device();
    const first = tab();
    assert.equal(await first.open(), null);
    assert.deepEqual(writes, []);
    assert.equal(await first.predict(choice), choice);
    assert.deepEqual([...data], [[key, choice]]);
    const resumed = tab();
    assert.equal(await resumed.open(), choice);
    assert.equal(await resumed.dismiss(), true);
    assert.equal(await tab().open(), 'done');
    assert.deepEqual(writes, [[key, choice], [key, 'done']]);
  }
});

test('skip survives reload; a stale prediction or a second tap cannot undo it', async () => {
  const { tab, writes } = device();
  const a = tab(), b = tab();
  assert.equal(await b.open(), null);
  assert.deepEqual(await Promise.all([a.dismiss(), a.dismiss(), b.predict('launch')]), [true, false, 'done']);
  assert.equal(await tab().open(), 'done');
  assert.deepEqual(writes, [[key, 'done']]);
});

test('the first committed choice wins across tabs, even before the storage event arrives', async () => {
  const { tab, writes } = device();
  const a = tab(), b = tab();
  assert.deepEqual(await Promise.all([a.predict('launch'), b.predict('tie')]), ['launch', 'launch']);
  assert.equal(await b.open(), 'launch');
  assert.deepEqual(await Promise.all([a.dismiss(), b.dismiss()]), [true, false]);
  assert.deepEqual(writes, [[key, 'launch'], [key, 'done']]);
});

test('any existing device record outranks this invitation, including a real draft created in another tab', async () => {
  const records = ['progress/v2/average-speed', 'progress/v1/retired', 'progress/fresh/v1', 'progress/pilot/braking-lift/v1',
    'runs/v1/momentum', 'finished/v1', 'review/v1', 'memory/v1', 'streak/v1', 'profile/v1', 'prefs/v1',
    'levels-done/v1', 'tutor/intro/v1', 'course/v1', 'unknown/v3'];
  for (const record of records) {
    const { tab, data, writes } = device();
    const stale = tab();
    assert.equal(await stale.open(), null);
    data.set(record, 'unparsed');
    assert.equal(await stale.predict('drop'), 'done', record);
    assert.equal(await tab().open(), 'done', record);
    data.set(key, 'tie');
    assert.equal(await tab().open(), 'done', record);
    assert.equal(await stale.dismiss(), false, record);
    assert.deepEqual(writes, []);
    assert.deepEqual([...data], [[record, 'unparsed'], [key, 'tie']]);
  }
});

test('unknown, contradictory or unavailable reads neither block Home nor authorize a write', async () => {
  for (const value of ['null', '', 'undefined', 'all', '"tie"', 'v2', '{']) {
    const { tab, writes } = device({ [key]: value });
    const first = tab();
    assert.equal(await first.open(), 'done');
    assert.equal(await first.predict('drop'), 'done');
    assert.equal(await first.dismiss(), false);
    assert.deepEqual(writes, []);
  }
  for (const failure of ['list', 'read', 'missing', 'extra']) {
    const { tab, io, writes } = device();
    if (failure === 'list') io.getAllKeys = async () => { throw Error('unavailable'); };
    if (failure === 'read') io.getItem = async () => { throw Error('unavailable'); };
    if (failure === 'missing') io.getAllKeys = async () => [key];
    if (failure === 'extra') io.getItem = async () => 'tie';
    const first = tab();
    assert.equal(await first.open(), 'done');
    assert.equal(await first.predict('tie'), 'done');
    assert.equal(await first.dismiss(), false);
    assert.deepEqual(writes, []);
  }
});

test('a full device keeps the experiment usable without pretending a lesson was saved', async () => {
  const { tab, io, data } = device();
  io.setItem = async () => { throw Error('quota'); };
  const app = tab();
  assert.equal(await app.predict('tie'), 'tie');
  assert.equal(await app.open(), 'tie');
  assert.equal(await app.dismiss(), true);
  assert.equal(await app.open(), 'done');
  assert.equal(await app.predict('drop'), 'done');
  assert.deepEqual([...data], []);
});

test('a prediction stays available across tab changes while another tab holds the writer lock', async () => {
  const { io } = device();
  const gate = Promise.withResolvers<void>();
  const app = createFirstFlight(io, async task => { await gate.promise; return task(); });
  const writing = app.predict('drop');
  assert.equal(await app.open(), 'drop');
  gate.resolve();
  assert.equal(await writing, 'drop');
  assert.equal(await app.open(), 'drop');
});

test('reset retires a prediction and remembers an upgraded device after its last course record was removed', async () => {
  for (const before of [{}, { [key]: 'launch' }, { [key]: 'drop', 'prefs/v1': '{}' }, { [key]: 'done' }] as Record<string, string>[]) {
    const { tab, data } = device(before);
    const app = tab();
    await app.reset([...data.keys(), 'finished/v1'], ['finished/v1']);
    assert.equal(await app.open(), 'done');
    assert.equal(await tab().open(), 'done');
    assert.equal(data.get(key), 'done');
    assert.equal(data.get('prefs/v1'), before['prefs/v1']);
  }
});

test('reset neither writes to an empty device nor adds a marker when settings already survive', async () => {
  const { tab, writes } = device();
  await tab().reset([], []);
  await tab().reset(['prefs/v1'], []);
  await tab().reset(['prefs/v1', 'finished/v1'], ['finished/v1']);
  assert.deepEqual(writes, []);
});

test('quota or unavailable optional storage never blocks progress reset', async () => {
  const { tab, io, data } = device({ [key]: 'tie' });
  io.setItem = async () => { throw Error('quota'); };
  const app = tab();
  await app.reset([key], []);
  assert.equal(await app.open(), 'done');
  assert.deepEqual([...data], [], 'discard the interrupted answer if the device cannot store a replacement');
  await tab().reset(['finished/v1'], ['finished/v1']);
  const inMemory = tab();
  assert.equal(await inMemory.predict('drop'), 'drop');
  await inMemory.reset([], []);
  assert.equal(await inMemory.open(), 'done');
  io.getItem = async () => { throw Error('unavailable'); };
  await tab().reset(['finished/v1'], ['finished/v1']);
});

test('a stalled optional lock cannot hold Home or Reset progress hostage', { timeout: 2000 }, async () => {
  const { io } = device();
  const blocked = () => new Promise<never>(() => {});
  io.getAllKeys = blocked;
  const app = () => createFirstFlight(io, blocked);
  assert.deepEqual(await Promise.all([app().open(), app().dismiss(), app().reset([key], [])]), ['done', false, undefined]);
});

test('the app guide has a separate lifecycle from study progress and the first flight demo', async () => {
  const { createAppGuide, APP_GUIDE_KEY } = await import('./first-flight.ts');
  const profiles: Record<string, string>[] = [{}, { [key]: 'done' }, { [key]: 'drop' }, { 'progress/v2/average-speed': 'untouched' }];
  for (const previous of profiles) {
    const { io, data, writes, tab } = device(previous);
    const guide = createAppGuide({ ...io, getItem: async k => data.get(k) ?? null });
    const before = await tab().open();
    assert.equal(await guide.open(), true);
    assert.deepEqual(writes, []);
    guide.dismiss();
    guide.dismiss();
    assert.equal(await guide.open(), false);
    assert.equal(await createAppGuide({ ...io, getItem: async k => data.get(k) ?? null }).open(), false);
    assert.equal(await tab().open(), before);
    assert.deepEqual(writes, [[APP_GUIDE_KEY, 'done']]);
    assert.deepEqual(Object.fromEntries(data), { ...previous, [APP_GUIDE_KEY]: 'done' });
  }
});

test('app guide stays optional on a broken or full device', async () => {
  const { createAppGuide } = await import('./first-flight.ts');
  const fail = async () => { throw Error('unavailable'); };
  assert.equal(await createAppGuide({ getItem: fail, setItem: fail }).open(), false);
  const guide = createAppGuide({ getItem: async () => null, setItem: fail });
  assert.equal(await guide.open(), true);
  guide.dismiss();
  assert.equal(await guide.open(), false);
});

test('the interactive tour has its own invitation, with no change to legacy flight', async () => {
  const { createAppGuide, APP_GUIDE_KEY, APP_TOUR_KEY } = await import('./first-flight.ts');
  const histories: Record<string, string>[] = [{ [APP_GUIDE_KEY]: 'done' }, { [key]: 'tie' }, { [key]: 'done' }];
  for (const previous of histories) {
    const { io, data, writes, tab } = device(previous);
    const tour = createAppGuide({ ...io, getItem: async name => data.get(name) ?? null }, APP_TOUR_KEY);
    const before = await tab().open();
    assert.equal(await tour.open(), true);
    assert.deepEqual(writes, []);
    tour.dismiss();
    assert.equal(await tour.open(), false);
    assert.equal(await tab().open(), before);
    assert.deepEqual(writes, [[APP_TOUR_KEY, 'done']]);
  }
});

test('only an ungraded Daily Lab receipt leaves a first Home visit eligible; reset never converts it to a retired tour', async () => {
  const receipt = 'daily-lab/v1/7';
  const d = device({ [receipt]: '{"pick":1}' });
  assert.equal(await d.tab().open(), null);
  const previous = [...d.data.keys()];
  d.data.delete(receipt);
  await d.tab().reset(previous, [receipt]);
  assert.deepEqual(d.writes, []);
  assert.equal(await d.tab().open(), null);
  const skipped = device({ [receipt]: '{"pick":1}', [key]: 'done' });
  assert.equal(await skipped.tab().open(), 'done');
  const real = device({ [receipt]: '{"pick":1}', 'progress/v2/average-speed': '{}' });
  assert.equal(await real.tab().open(), 'done');
});
