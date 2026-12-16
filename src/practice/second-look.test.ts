import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { questionIds } from '../content/types.ts';
import { checkForLessonPart } from '../lesson/transfer/index.ts';
import type { Run } from '../session/logic.ts';
import { readyRefs } from '../session/progress.ts';
import { dayKey } from '../session/streak.ts';
import { pairedNumericChecks } from '../session/self-marking.ts';
import { createSecondLookStore, SECOND_LOOK_KEY, SecondLookChanged, secondLook, secondLookChoices, type SecondLookState } from './second-look.ts';
import { emptyMemory, type Card } from './memory.ts';

const first = 'average-speed';
const photo = 'photo-speed-si';
const timer = 'inspection-window';
const at = new Date(2026, 11, 16, 12).getTime();
const tomorrow = new Date(2026, 11, 17, 12).getTime();
const card = (last: Card['last'], seen = at, n = 2): Card => ({ last, seen: dayKey(new Date(seen)), n, d: 3, s: 7, lapses: 0 });
const key = (partId: string, lessonId = first) => lessonId + '/' + partId;
const full = (lessonId: string, time = at): Run => {
  const sections = lessons[lessonId].skillCheck;
  const marks: Run['marks'] = {};
  for (const part of sections) {
    if (part.kind === 'examCard') {
      for (const row of part.parts) marks[`${part.id}.${row.id}`] = [row.marks, row.marks];
    } else for (const id of questionIds(part)) {
      if (pairedNumericChecks.has(key(id, lessonId))) marks[id] = [2, 2];
    }
  }
  return { at: time, ms: 500, prediction: null, wrong: {}, feel: null, marks,
    outcomes: Object.fromEntries(sections.flatMap(questionIds).map(id => [id, 'independent' as const])) };
};
const miss = (id = photo, lessonId = first, time = at) => {
  const run = full(lessonId, time);
  run.outcomes[id] = 'revealed';
  if (run.marks[id]) run.marks[id][0] = 0;
  return run;
};
const pack = (lastRuns: SecondLookState['lastRuns'] = { [first]: miss() }): SecondLookState => ({
  lastRuns, registeredFinished: new Set(Object.keys(lastRuns)), memory: emptyMemory(), saved: {},
});

test('all 132 final parts of all 28 actual prepared lessons can return their own meaningful second example', () => {
  let total = 0;
  for (const { r } of readyRefs) for (const partId of lessons[r.id].skillCheck.flatMap(questionIds)) {
    const lessonId = r.id;
    const run = miss(partId, lessonId);
    const before = structuredClone(run);
    const repair = secondLook(pack({ [lessonId]: run }), {}, { lessonId, partId });
    assert.ok(repair, key(partId, lessonId));
    assert.deepEqual(repair, { lessonId, partId, at, check: checkForLessonPart(key(partId, lessonId)) });
    assert.deepEqual(run, before);
    total++;
  }
  assert.equal(readyRefs.length, 28);
  assert.equal(total, 132);
});

test('missing, unearned, unfinished replay, incomplete and contradictory receipts cannot nominate a repair', () => {
  const none = pack({});
  assert.equal(secondLook(none, {}), undefined);
  const old = pack();
  old.registeredFinished.delete(first);
  assert.equal(secondLook(old, {}), undefined);
  const replay = pack();
  replay.saved[first] = { index: 0, finished: false };
  assert.equal(secondLook(replay, {}), undefined);
  const weak = miss();
  delete weak.outcomes[timer];
  assert.equal(secondLook(pack({ [first]: weak }), {}), undefined);
  const wrong = full(first);
  wrong.wrong[photo] = ['incorrect-pick'];
  assert.equal(secondLook(pack({ [first]: wrong }), {}), undefined);
  for (const [grade, mark] of [['independent', [0, 1]], ['revealed', [1, 1]], ['revealed', [-1, 1]], ['assisted', [2, 3]], ['assisted', [1, 1]]] as const) {
    const source = miss();
    source.outcomes[photo] = grade;
    source.marks[photo] = [...mark];
    assert.equal(secondLook(pack({ [first]: source }), {}), undefined, `${grade} ${mark}`);
  }
  assert.equal(secondLook(pack({ [first]: miss(photo, first, -1) }), {}), undefined);
  assert.equal(secondLook(pack(), {}, { lessonId: 'constructor' }), undefined);
  assert.equal(secondLook(pack(), {}, { lessonId: first, partId: '' }), undefined);
  assert.equal(secondLook(pack(), {}, { lessonId: first, partId: timer }), undefined);
});

test('explicit old marks qualify; partial support remains credible; Memory can resolve but cannot create evidence', () => {
  const marked = full(first);
  marked.marks[photo] = [0, 1];
  delete marked.outcomes[photo];
  assert.equal(secondLook(pack({ [first]: marked }), {})?.partId, photo);
  const position = 'position-graph', tandem = 'sled-tangent';
  const historical = full(position);
  historical.outcomes[tandem] = 'assisted';
  historical.marks[tandem] = [1, 2];
  const state = pack({ [position]: historical });
  assert.equal(secondLook(state, {})?.partId, tandem);
  state.memory.cards[key(tandem, position)] = card('independent', tomorrow);
  assert.equal(secondLook(state, {}), undefined);
  const noMiss = pack({ [first]: full(first) });
  noMiss.memory.cards[key(photo)] = card('revealed', tomorrow);
  assert.equal(secondLook(noMiss, {}), undefined);
});

test('latest valid miss wins, exact part lookup is deterministic, and a later replay is a new source', () => {
  const older = miss(timer);
  older.outcomes[photo] = 'assisted';
  const newer = miss('vector-pair', 'distance-direction', tomorrow);
  const state = pack({ [first]: older, 'distance-direction': newer });
  assert.equal(secondLook(state, {})?.check.id, 'mirror-run');
  assert.equal(secondLook(state, {}, { lessonId: first })?.partId, timer);
  assert.equal(secondLook(state, {}, { lessonId: first, partId: photo })?.partId, photo);
  const records = { [key(timer)]: at };
  assert.equal(secondLook(state, records, { lessonId: first })?.partId, photo);
  const replay = pack({ [first]: miss(timer, first, tomorrow) });
  assert.equal(secondLook(replay, records, { lessonId: first })?.at, tomorrow);
});

test('one result can offer two exact missed parts without changing Practice’s first choice', () => {
  const run = miss(timer);
  run.outcomes[photo] = 'assisted';
  const state = pack({ [first]: run });
  const expected = secondLookChoices(state, {}, first);
  assert.deepEqual(expected.map(part => part.partId), [timer, photo]);
  assert.deepEqual(secondLook(state, {}, { lessonId: first }), expected[0]);
  assert.deepEqual(secondLookChoices(state, { [key(timer)]: at }, first), [expected[1]]);
  assert.deepEqual(secondLookChoices(state, { [key(photo)]: at - 1 }, first), expected);
  assert.deepEqual(secondLookChoices(state, {}, 'retired'), []);
  assert.deepEqual(run, { ...miss(timer), outcomes: { ...miss(timer).outcomes, [photo]: 'assisted' } });
});

function storage(state = pack()) {
  const initial = { 'finished/v1': JSON.stringify([...state.registeredFinished]), 'prefs/v1': '{preserved}', 'streak/v1': '{untouched}', 'memory/v1': '{untouched}' };
  const kv = new Map(Object.entries(initial));
  let tail: Promise<unknown> = Promise.resolve();
  let writes = 0, reads = 0, sourceReads = 0, deny = false, unreadable = false;
  function serialize<T>(task: () => Promise<T>) {
    const go = tail.then(task);
    tail = go.catch(() => undefined);
    return go;
  }
  const store = createSecondLookStore({
    async getItem(key) {
      reads++;
      if (unreadable) throw Error('Read denied');
      return kv.get(key) ?? null;
    },
    async setItem(key, value) {
      if (deny) throw Error('Write denied');
      assert.equal(key, SECOND_LOOK_KEY);
      await Promise.resolve();
      writes++;
      kv.set(key, value);
    },
  }, serialize, async () => { sourceReads++; return state; });
  return { store, kv, initial, writes: () => writes, reads: () => [reads, sourceReads], serialize, failWrite: () => { deny = true; }, failRead: () => { unreadable = true; } };
}

test('listing any number of missed parts reads the receipt and closure ledger once, never writes', async () => {
  const run = miss(timer);
  run.outcomes[photo] = 'assisted';
  const { store, kv, initial, reads, writes } = storage(pack({ [first]: run }));
  assert.deepEqual((await store.list(first)).map(item => item.partId), [timer, photo]);
  assert.deepEqual(reads(), [1, 1]);
  assert.equal(writes(), 0);
  assert.deepEqual(Object.fromEntries(kv), initial);
  assert.deepEqual(await store.list('retired'), []);
  assert.deepEqual(reads(), [1, 1]);
});

test('two simultaneous independent closes merge under the shared lock; repeated close is idempotent', async () => {
  const run = miss(timer);
  run.outcomes[photo] = 'assisted';
  const { store, kv, initial, writes } = storage(pack({ [first]: run }));
  const [a, b] = await Promise.all([store.find(first, photo), store.find(first, timer)]);
  assert.ok(a && b);
  const firstClose = store.close(a);
  const reopened = store.load();
  await Promise.all([firstClose, store.close(b), store.close(a)]);
  assert.deepEqual(await reopened, { [key(photo)]: at }, 'navigation back waits for the pending close');
  assert.deepEqual(await store.load(), { [key(photo)]: at, [key(timer)]: at });
  assert.equal(await store.find(first), undefined);
  assert.equal(writes(), 2);
  assert.deepEqual(Object.fromEntries([...kv].filter(([key]) => key !== SECOND_LOOK_KEY)), initial);
});

test('denied or malformed storage is never treated as success; stale links cannot close the latest miss', async () => {
  const state = pack();
  const { store, kv, writes } = storage(state);
  const repair = await store.find(first);
  assert.ok(repair);
  state.lastRuns[first] = miss(photo, first, tomorrow);
  await assert.rejects(() => store.close(repair), SecondLookChanged);
  assert.equal(await store.find(first).then(x => x?.at), tomorrow);
  await assert.rejects(() => store.close({ ...repair, at: tomorrow, check: { ...repair.check, id: 'moved' } }), SecondLookChanged);
  kv.set(SECOND_LOOK_KEY, '{bad');
  await assert.rejects(() => store.find(first));
  assert.equal(kv.get(SECOND_LOOK_KEY), '{bad');
  assert.equal(writes(), 0);
  const failed = storage();
  failed.failWrite();
  await assert.rejects(() => failed.store.close(repair), /Write denied/);
  assert.deepEqual(await failed.store.load(), {});
  assert.equal(await failed.store.find(first).then(x => x?.at), at);
  failed.failRead();
  await assert.rejects(() => failed.store.load(), /Read denied/);
  await assert.rejects(() => failed.store.close(repair), /Read denied/);
});

test('reset ordering does not resurrect a previous closure or remove settings', async () => {
  const state = pack();
  const { store, kv, serialize } = storage(state);
  const repair = await store.find(first);
  assert.ok(repair && SECOND_LOOK_KEY.startsWith('progress/'));
  const close = store.close(repair);
  await serialize(async () => {
    for (const key of kv.keys()) if (key.startsWith('progress/') || key === 'finished/v1') kv.delete(key);
    state.registeredFinished.clear();
  });
  await close;
  await assert.rejects(() => store.close(repair), SecondLookChanged);
  assert.deepEqual(await store.load(), {});
  assert.equal(await store.find(first), undefined);
  assert.equal(kv.get('prefs/v1'), '{preserved}');
});
