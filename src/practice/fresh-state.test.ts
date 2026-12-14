import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createFreshStore, FRESH_KEY, FreshConflict,
  type FreshAction, type FreshIdentity, type FreshSession,
} from './fresh-state.ts';

const request = { courseId: 'mechanics-materials', skillId: 'average-speed', expectedCount: 3 };
const check = (choice = 'yes'): FreshAction => ({ type: 'check', draft: { choice }, correct: choice === 'yes' });
const first: FreshIdentity = { id: 'a', familyId: 'family-a', skillId: 'average-speed', starter: false };
const regular = ['a', 'b', 'c', 'd'].map(id => ({ ...first, id, familyId: 'family-' + id }));
function device() {
  let raw: string | null = null, now = 100;
  let items = regular;
  let beforeWrite: (() => Promise<void>) | undefined;
  const fail = { load: false, write: false, credit: false, lessons: false };
  const credits: number[] = [];
  const finished = new Set(['average-speed']);
  const io = {
    async getItem(key: string) {
      assert.equal(key, FRESH_KEY);
      if (fail.load) throw Error('Read failed');
      return raw;
    },
    async setItem(key: string, value: string) {
      assert.equal(key, FRESH_KEY);
      if (fail.write) throw Error('Write failed');
      await beforeWrite?.();
      raw = value;
    },
  };
  let tail = Promise.resolve<unknown>(undefined);
  const connect = () => createFreshStore(io, {
    now: () => now,
    lock: task => {
      const step = tail.then(task);
      tail = step.catch(() => undefined);
      return step;
    },
    registeredFinished: async () => {
      if (fail.lessons) throw Error('Missing history');
      return finished;
    },
    select: ({ seenFamilyIds, registeredFinished }) => items
      .filter(it => it.starter !== registeredFinished.has('average-speed') && !seenFamilyIds.includes(it.familyId)).slice(0, 3),
    lookup: id => items.find(it => it.id === id),
    grade: (_, draft) => draft.choice === 'yes' ? true : draft.choice === 'no' ? false : null,
    credit: async d => { if (fail.credit) throw Error('No day'); credits.push(d.valueOf()); },
  });
  return { connect, fail, credits, finished, onWrite: (handler: () => Promise<void>) => { beforeWrite = handler; },
    setItems: (bank: FreshIdentity[]) => {items = bank;},
    advance: () => {now += 86_400_000;}, read: () => raw, set: (s: string | null) => {raw = s;} };
}

test('reserves an ordered family set once, spends only shown items, restores the exact draft after midnight', async () => {
  const d = device(), a = d.connect(), b = d.connect();
  assert.equal((await a.load()).active, null);
  assert.equal(d.read(), null);
  const [one, two] = await Promise.all([a.start(request), b.start(request)]);
  assert.deepEqual(one, two);
  assert.deepEqual(one.seenFamilyIds, ['family-a']);
  assert.deepEqual(one.active!.itemIds, ['a','b','c']);
  assert.equal(one.active!.attempts.length, 1);
  const draft = await a.act(one.active!, { type: 'draft', draft: { choice: 'no' } });
  d.advance();
  assert.deepEqual(await d.connect().start(request), draft);
  await assert.rejects(b.start({ ...request, skillId: 'signed-area' }), FreshConflict);
  await assert.rejects(b.start({ ...request, courseId: 'another-course' }), FreshConflict);
  const early = await b.act(draft.active!, { type: 'finish' });
  assert.equal(early.active, null);
  assert.equal(early.history[0].attempts.length, 0);
  assert.equal(early.history[0].complete, false);
  assert.deepEqual((await b.start(request)).active!.itemIds, ['b','c','d']);
  assert.deepEqual(d.credits, []);
});

test('first-try, correction, hint and answer exposure survive restart; reading Why after success does not demote', async () => {
  const d = device(), s = d.connect();
  let active = (await s.start(request)).active!;
  async function act(action: FreshAction) { active = (await s.act(active, action)).active!; }
  await act(check('no'));
  await act({ type: 'retry' });
  await act(check());
  await act({ type: 'why' });
  await act({ type: 'next' });
  await act({ type: 'hint' });
  active = (await d.connect().load()).active!;
  assert.equal(active.attempts[1].usedHint, true);
  await act(check());
  await act({ type: 'why' });
  await act({ type: 'next' });
  await act(check('no'));
  await act({ type: 'why' });
  await act({ type: 'retry' });
  active = (await d.connect().load()).active!;
  assert.equal(active.attempts[2].solutionSeen, true);
  await act(check());
  d.advance();
  const [a, b] = await Promise.all([s.act(active, { type: 'next' }), d.connect().act(active, { type: 'next' })]);
  assert.deepEqual(a, b);
  assert.equal(a.active, null);
  assert.equal(a.history.length, 1);
  assert.equal(a.history[0].complete, true);
  assert.deepEqual(a.history[0].attempts.map(it => it.outcome), ['corrected', 'assisted', 'revealed']);
  assert.deepEqual(a.history[0].attempts.map(it => it.firstTryCorrect), [false, true, false]);
  assert.deepEqual(a.seenFamilyIds, ['family-a','family-b','family-c']);
  assert.deepEqual(d.credits, [86_400_100]);
  await assert.rejects(s.start(request), FreshConflict);
  const last = await s.start({ ...request, expectedCount: 1 });
  assert.deepEqual(last.active!.itemIds, ['d']);
  await assert.rejects(s.act(active, {type: 'draft', draft: {choice: 'no'}}), FreshConflict);
});

test('early finish uses only checks and retains last submission rather than pending edits', async () => {
  const d = device(), s = d.connect();
  let a = (await s.start(request)).active!;
  const step = async (action: FreshAction) => { a = (await s.act(a, action)).active!; };
  await step(check());
  await step({ type:'why' });
  await step({ type:'next' });
  await step(check('no'));
  await step({ type:'retry' });
  await step({ type:'draft', draft:{choice:'yes'} });
  const result = (await s.act(a, {type:'finish'})).history[0];
  assert.equal(result.complete, false);
  assert.deepEqual(result.attempts.map(it => it.outcome), ['independent','incorrect']);
  assert.deepEqual(result.attempts.map(it => it.draft.choice), ['yes','no']);
  assert.deepEqual(d.credits, []);
  const rest = await s.start({...request, expectedCount:2});
  assert.deepEqual(rest.active!.itemIds, ['c','d']);
});

test('a retry needs a new answer, and a stale hint cannot change a checked attempt', async () => {
  const d = device(), s = d.connect();
  const first = (await s.start(request)).active!;
  const wrong = (await s.act(first, check('no'))).active!;
  await assert.rejects(s.act(wrong, { type: 'hint' }), FreshConflict);
  const retry = (await s.act(wrong, { type: 'retry' })).active!;
  await assert.rejects(s.act(retry, check('no')), FreshConflict);
  assert.deepEqual((await d.connect().load()).active, retry);
  const corrected = (await s.act(retry, check())).active!.attempts[0];
  assert.deepEqual(corrected.firstAnswer, { choice: 'no' });
  assert.deepEqual(corrected.submitted, { choice: 'yes' });
  assert.equal(corrected.checks, 2);
  assert.equal(corrected.outcome, 'corrected');
});

test('bad input, racing writes, stale navigation, failed checks and failed reads cannot spend another question', async () => {
  const d = device(), a = d.connect(), b = d.connect();
  d.fail.lessons = true;
  await assert.rejects(a.start(request), /Missing history/);
  d.fail.lessons = false;
  const start = (await a.start(request)).active!;
  await assert.rejects(a.act(start, {type:'next'}), FreshConflict);
  await assert.rejects(a.act(start, {type:'why'}), FreshConflict);
  await assert.rejects(a.act(start, {type:'check', draft:{},correct:false}), FreshConflict);
  await assert.rejects(a.act(start, {...check(), correct: false} as FreshAction), FreshConflict);
  d.fail.write = true;
  await assert.rejects(a.act(start, {type:'hint'}), /Write failed/);
  await assert.rejects(a.act(start, check()), /Write failed/);
  d.fail.write = false;
  const [first, second] = await Promise.allSettled([a.act(start, check()), b.act(start, check('no'))]);
  assert.equal(first.status,'fulfilled');
  assert.equal(second.status,'rejected');
  const current = (await b.load()).active!;
  assert.equal(current.attempts[0].outcome,'independent');
  await assert.rejects(a.act(current, {type:'retry'}), FreshConflict);
  d.fail.load = true;
  await assert.rejects(a.act(current, {type:'next'}), /Read failed/);
  d.fail.load = false;
  const advanced = await b.act(current, {type:'next'});
  await assert.rejects(a.act(current,{type:'next'}), FreshConflict);
  assert.deepEqual(advanced.seenFamilyIds,['family-a','family-b']);
  d.set(null); // reset progress while another tab is open
  await assert.rejects(b.act(advanced.active!, check()), FreshConflict);
  assert.equal(d.read(), null);
});

test('starter cannot advance the day, and uniqueness applies across courses and cosmetic IDs', async () => {
  const d = device(), s = d.connect();
  d.setItems([{...first,starter:true}]);
  d.finished.clear();
  await assert.rejects(s.start(request), FreshConflict);
  const begin = await s.start({...request, expectedCount:1});
  const judged = await s.act(begin.active!, check());
  const end = await s.act(judged.active!, {type:'next'});
  assert.equal(end.history[0].complete, true);
  assert.deepEqual(d.credits, []);
  d.setItems([{...first, id:'cosmetic-change'}]);
  d.finished.add('average-speed');
  await assert.rejects(s.start({...request,courseId:'other', expectedCount:1}), FreshConflict);
});

test('a removed bank item never becomes a substitute; finishing the preserved set releases only unseen families', async () => {
  const d = device(), s = d.connect();
  const r = await s.start(request);
  const checked = (await s.act(r.active!, check())).active!;
  d.setItems([regular[0],regular[2],regular[3]]);
  await assert.rejects(s.act(checked, {type:'next'}), FreshConflict);
  assert.deepEqual((await s.load()).active!.itemIds, ['a','b','c']);
  await s.act(checked, {type:'finish'});
  assert.deepEqual((await s.start({...request,expectedCount:2})).active!.itemIds, ['c','d']);
});

test('corrupt, unknown or incomplete history never turns into a clean slate or independent credit', async () => {
  const d = device(), s = d.connect(), a = (await s.start(request)).active!;
  const checked = await s.act(a, check());
  const session: FreshSession = checked.active!;
  const fake = (patch: Partial<FreshSession>) => JSON.stringify({...checked, active:{...session, ...patch}});
  for (const raw of ['{','null','{}',JSON.stringify({...checked,v:2}), JSON.stringify({...checked,seenFamilyIds:[]}),
    fake({index:2}), fake({familyIds:['family-a','family-a','family-c']}),
    fake({attempts:[{...session.attempts[0],usedHint:true}]}),
    fake({attempts:[{...session.attempts[0],firstTryCorrect:null}]})]) {
    d.set(raw);
    await assert.rejects(s.load());
    await assert.rejects(s.start(request));
    assert.equal(d.read(),raw);
  }
});

test('a failed last write grants no day; a committed day interrupted on restart uses the original date and no new offer', async () => {
  const d = device(), s = d.connect();
  let active = (await s.start(request)).active!;
  for (let i=0; i<3; i++) {
    active = (await s.act(active, check())).active!;
    if (i<2) active = (await s.act(active, {type:'next'})).active!;
  }
  d.fail.write = true;
  await assert.rejects(s.act(active, {type:'next'}), /Write failed/);
  assert.deepEqual(d.credits, []);
  assert.equal((await s.load()).active!.sessionId, active.sessionId);
  d.fail.write = false; d.fail.credit = true;
  await assert.rejects(s.act(active, {type:'next'}), /No day/);
  d.advance();
  const saved = d.read();
  await assert.rejects(d.connect().start({...request, expectedCount:1}), /No day/);
  assert.equal(d.read(), saved);
  d.fail.credit = false;
  const restored = await d.connect().load();
  assert.equal(restored.active, null);
  assert.equal(restored.history.length, 1);
  await s.act(active, {type:'next'});
  assert.deepEqual(d.credits,[100]);
});

test('rejects duplicate family reservations before any question is issued', async () => {
  const d = device(), s = d.connect();
  d.setItems([first, {...first,id:'b'}, regular[2]]);
  await assert.rejects(s.start(request), FreshConflict);
  assert.equal(d.read(), null);
});

test('reset queues behind a live finish, then clears both receipt and day before stale actions can return', async () => {
  for (const otherTab of [false, true]) {
    const d = device(), s = d.connect(), resetting = otherTab ? d.connect() : s;
    d.setItems([first]);
    const opened = await s.start({...request, expectedCount:1});
    const checked = (await s.act(opened.active!, check())).active!;
    let resume!: () => void, entered!: () => void;
    const blocked = new Promise<void>(resolve => { resume = resolve; });
    const writing = new Promise<void>(resolve => { entered = resolve; });
    d.onWrite(async () => { entered(); await blocked; });
    const finish = s.act(checked, {type:'next'});
    await writing;
    let cleared = false;
    const reset = resetting.resetProgressWith(async () => {
      assert.deepEqual(d.credits,[100]);
      d.set(null); d.credits.length = 0; cleared = true;
    });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(cleared, false);
    resume();
    await Promise.all([reset, finish]);
    assert.equal(cleared, true);
    await assert.rejects(s.act(checked, {type:'next'}), FreshConflict);
    assert.deepEqual(d.credits,[]);
    assert.equal(d.read(), null);
    d.set('{corrupt');
    await resetting.resetProgressWith(async () => d.set(null));
    assert.equal((await s.load()).active,null);
  }
});

test('after moving time zones a pending day is credited on the original local calendar date', async () => {
  const prior = process.env.TZ;
  try {
    process.env.TZ = 'Asia/Nicosia';
    const d = device(), s = d.connect();
    d.setItems([first]);
    const opened = await s.start({...request, expectedCount:1});
    const checked = (await s.act(opened.active!, check())).active!;
    d.fail.credit = true;
    await assert.rejects(s.act(checked, {type:'next'}), /No day/);
    process.env.TZ = 'America/Los_Angeles';
    d.fail.credit = false;
    await d.connect().load();
    const recorded = new Date(d.credits[0]);
    assert.deepEqual([recorded.getFullYear(),recorded.getMonth(),recorded.getDate()], [1970,0,1]);
  } finally {
    if (prior === undefined) delete process.env.TZ;
    else process.env.TZ = prior;
  }
});
