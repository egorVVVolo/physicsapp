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

const cameraLesson = 'another-seat';
const camera = 'camera-speed';
const sibling = 'frame-sign';

test('a base answer is always guided, including a correct first check from an older client', async () => {
  const { store, kv, initial, writes } = storage(pack({ [cameraLesson]: miss(camera, cameraLesson) }));
  const r = (await store.find(cameraLesson, camera))!;
  const opened = await store.open(r);
  assert.equal(opened.check.id, 'camera');
  assert.equal(opened.fresh?.id, 'camera-recheck');
  assert.equal(opened.independent, false);
  assert.equal(writes(), 0);
  assert.deepEqual(await store.record(r, r.check.id, 1), { evidence: { stage: 'correct', picked: 1 }, closed: false });
  assert.deepEqual(await store.load(), {});
  assert.equal((await store.open(r)).evidence?.stage, 'correct');
  assert.deepEqual(Object.fromEntries([...kv].filter(([key]) => key !== SECOND_LOOK_KEY)), initial);
});

test('a first wrong tap persists the hint and a second wrong tap settles the reveal before returning', async () => {
  const { store, kv, initial, writes } = storage(pack({ [cameraLesson]: miss(camera, cameraLesson) }));
  const r = (await store.find(cameraLesson, camera))!;
  await store.record(r, 'camera', 0);
  assert.deepEqual((await store.open(r)).evidence, { stage: 'retry', picked: 0 });
  // A stale same-item tap or a duplicate Check must not overwrite resumed evidence.
  const stale = await store.record(r, 'camera', 1);
  assert.equal(stale.evidence.stage, 'retry');
  assert.equal(writes(), 1);
  const reveal = { stage: 'revealed', picked: 2, rejected: 0 };
  assert.deepEqual(await store.record(r, 'camera', 2, 'retry'), { evidence: reveal, closed: false });
  assert.deepEqual((await store.open(r)).evidence, reveal);
  assert.deepEqual(await store.record(r, 'camera', 1), { evidence: reveal, closed: false });
  assert.deepEqual(await store.load(), {});
  assert.equal(writes(), 2);
  assert.deepEqual(Object.fromEntries([...kv].filter(([key]) => key !== SECOND_LOOK_KEY)), initial);
});

test('fresh first-correct merges concurrent independent repairs and preserves old v1 closures', async () => {
  const { store, kv, initial, writes } = storage(pack({
    [cameraLesson]: miss(camera, cameraLesson),
    [first]: miss(photo, first),
  }));
  kv.set(SECOND_LOOK_KEY, JSON.stringify({ v: 1, closed: { [key(timer)]: at - 1 } }));
  const [a, b] = await Promise.all([store.find(cameraLesson, camera), store.find(first, photo)]);
  assert.ok(a && b);
  await assert.rejects(() => store.record(a, 'camera-recheck', 0), SecondLookChanged, 'never exposed');
  const one = await store.open(a, 'fresh'), two = await store.open(b, 'fresh');
  assert.equal(one.independent, true);
  assert.equal(one.evidence, undefined);
  const firstClose = store.record(a, one.check.id, one.check.correct);
  const reopened = store.load();
  const secondClose = store.record(b, two.check.id, two.check.correct);
  assert.equal((await firstClose).closed, true);
  assert.deepEqual(await reopened, { [key(camera, cameraLesson)]: at, [key(timer)]: at - 1 });
  assert.equal((await secondClose).closed, true);
  assert.deepEqual(await store.load(), { [key(camera, cameraLesson)]: at, [key(timer)]: at - 1, [key(photo)]: at });
  assert.equal(await store.find(cameraLesson, camera), undefined);
  await assert.rejects(() => store.record(a, one.check.id, one.check.correct), SecondLookChanged);
  assert.equal(writes(), 4);
  assert.deepEqual(Object.fromEntries([...kv].filter(([key]) => key !== SECOND_LOOK_KEY)), initial);
});

test('a hinted variant remains assisted across remount; a reused sibling and newer run have separate guided evidence', async () => {
  const run = miss(camera, cameraLesson);
  run.outcomes[sibling] = 'assisted';
  const state = pack({ [cameraLesson]: run });
  const { store } = storage(state);
  const r = (await store.find(cameraLesson, camera))!;
  const peer = (await store.find(cameraLesson, sibling))!;
  const f = await store.open(r, 'fresh');
  assert.equal((await store.open(peer)).fresh, undefined, 'even an unanswered fresh question has been seen');
  assert.equal((await store.open(r)).freshStarted, true);
  assert.equal((await store.open(r, 'fresh')).independent, true);
  const first = await store.record(r, f.check.id, 1);
  assert.deepEqual(first, { evidence: { stage: 'retry', picked: 1 }, closed: false });
  assert.equal((await store.open(r)).freshStarted, true);
  assert.deepEqual((await store.open(r, 'fresh')).evidence, first.evidence);
  assert.equal((await store.open(r, 'fresh')).independent, false);
  assert.deepEqual(await store.record(r, f.check.id, 0), first, 'race from an earlier tab does not inherit independence');
  assert.deepEqual(await store.record(r, f.check.id, 0, 'retry'), {
    evidence: { stage: 'assisted', picked: 0, rejected: 1 }, closed: false,
  });
  assert.equal((await store.open(peer)).evidence, undefined);
  assert.equal((await store.open(peer)).fresh, undefined);
  await assert.rejects(() => store.open(peer, 'fresh'), SecondLookChanged);
  state.lastRuns[cameraLesson] = miss(camera, cameraLesson, tomorrow);
  await assert.rejects(() => store.open(r), SecondLookChanged);
  await assert.rejects(() => store.record(r, 'camera', 1), SecondLookChanged);
  const newer = (await store.find(cameraLesson, camera))!;
  const resumed = await store.open(newer);
  assert.equal(newer.at, tomorrow);
  assert.equal(resumed.evidence, undefined);
  assert.equal(resumed.fresh, undefined, 'cannot claim a previously helped variant is unseen');
  assert.deepEqual(await store.load(), {});
});

test('no authorized variant means honest guided practice; forged IDs and invalid picks never write', async () => {
  const { store, writes } = storage(pack({ [first]: miss(timer) }));
  const r = (await store.find(first, timer))!;
  assert.equal((await store.open(r)).fresh, undefined);
  await assert.rejects(() => store.open(r, 'fresh'), SecondLookChanged);
  await assert.rejects(() => store.open({ ...r, check: { ...r.check, id: 'moved' } }), SecondLookChanged);
  await assert.rejects(() => store.record(r, 'camera-recheck', 0), SecondLookChanged);
  await assert.rejects(() => store.record(r, r.check.id, -1), SecondLookChanged);
  assert.equal(writes(), 0);
  assert.equal((await store.record(r, r.check.id, r.check.correct)).closed, false);
  assert.equal((await store.open(r)).evidence?.stage, 'correct');
});

test('denied or malformed storage never displays unsaved help or generates closure', async () => {
  const { store, kv, writes } = storage();
  const r = (await store.find(first))!;
  kv.set(SECOND_LOOK_KEY, '{bad');
  await assert.rejects(() => store.find(first));
  assert.equal(kv.get(SECOND_LOOK_KEY), '{bad');
  assert.equal(writes(), 0);
  const failed = storage();
  failed.failWrite();
  await assert.rejects(() => failed.store.record(r, r.check.id, 0), /Write denied/);
  await assert.rejects(() => failed.store.open(r, 'fresh'), /Write denied/);
  assert.deepEqual(await failed.store.load(), {});
  assert.equal((await failed.store.open(r)).evidence, undefined);
  failed.failRead();
  await assert.rejects(() => failed.store.load(), /Read denied/);
  await assert.rejects(() => failed.store.record(r, r.check.id, 0), /Read denied/);
});

test('reset ordering does not resurrect a previous closure or remove settings', async () => {
  const state = pack();
  const { store, kv, serialize } = storage(state);
  const r = (await store.find(first))!;
  const fresh = await store.open(r, 'fresh');
  const pending = store.record(r, fresh.check.id, fresh.check.correct);
  await serialize(async () => {
    for (const key of kv.keys()) if (key.startsWith('progress/') || key === 'finished/v1') kv.delete(key);
    state.registeredFinished.clear();
  });
  await pending;
  await assert.rejects(() => store.record(r, fresh.check.id, fresh.check.correct), SecondLookChanged);
  assert.deepEqual(await store.load(), {});
  assert.equal(await store.find(first), undefined);
  assert.equal(kv.get('prefs/v1'), '{preserved}');
});

test('Done for now retires only a settled guided recommendation, not a result or a newer missed run', async () => {
  const state = pack({ [first]: miss(timer) });
  const { store, kv } = storage(state);
  const old = (await store.find(first, timer))!;
  await assert.rejects(() => store.dismiss(old), SecondLookChanged);
  await store.record(old, old.check.id, (old.check.correct + 1) % 3);
  await assert.rejects(() => store.dismiss(old), SecondLookChanged, 'first hint is not settled');
  await store.record(old, old.check.id, old.check.correct, 'retry');
  await store.dismiss(old);
  assert.deepEqual(await store.load(), {});
  assert.deepEqual(await store.loadRecommendations(), { [key(timer)]: at });
  assert.equal(await store.find(first, timer), undefined);
  assert.deepEqual(JSON.parse(kv.get(SECOND_LOOK_KEY)!).closed, {});
  assert.deepEqual(state.lastRuns[first], miss(timer));
  state.lastRuns[first] = miss(timer, first, tomorrow);
  assert.equal((await store.find(first, timer))?.at, tomorrow);
  await assert.rejects(() => store.dismiss(old), SecondLookChanged);
});

test('finishing a guided example does not dismiss an unused authored variant', async () => {
  const { store } = storage(pack({ [cameraLesson]: miss(camera, cameraLesson) }));
  const r = (await store.find(cameraLesson, camera))!;
  await store.record(r, r.check.id, r.check.correct);
  await assert.rejects(() => store.dismiss(r), SecondLookChanged);
  const f = await store.open(r, 'fresh');
  await store.record(r, f.check.id, 1);
  await assert.rejects(() => store.dismiss(r), SecondLookChanged);
  await store.record(r, f.check.id, 0, 'retry');
  await store.dismiss(r);
  assert.deepEqual(await store.load(), {});
  assert.deepEqual(await store.loadRecommendations(), { [key(camera, cameraLesson)]: at });
});

test('a dismissed rebound stays out of recommendations without credit or hiding a later miss', async () => {
  const part = 'rebound.a';
  const target = { lessonId: 'momentum', partId: part };
  const state = pack({ momentum: miss(part, 'momentum') });
  const { store, kv } = storage(state);
  const name = key(part, 'momentum');
  kv.set(SECOND_LOOK_KEY, JSON.stringify({
    v: 2, reviewed: { [name]: at }, closed: { [name]: at - 1 }, attempts: {}, used: {},
  }));
  assert.deepEqual(await store.load(), { [name]: at - 1 });
  const retired = await store.loadRecommendations();
  assert.equal(secondLook(state, retired, target), undefined);
  state.lastRuns.momentum = miss(part, 'momentum', tomorrow);
  assert.equal(secondLook(state, retired, target)?.at, tomorrow);
});
