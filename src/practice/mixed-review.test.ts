import assert from 'node:assert/strict';
import test from 'node:test';
import { course, levelIdOf } from '../content/course.ts';
import { mixedCases } from '../content/mixed/index.ts';
import { FRESH_KEY } from './fresh-state.ts';
import {
  eligibleLessons, firstMix, freshPriorities, isStartedMix, mixResults, mixView, moveMix, nextMix, readMix, writeMix,
  type MixState,
} from './mixed-review.ts';
import { createMixedStore, MIXED_KEY, MixChanged, MixDamaged } from './mixed-storage.ts';

const lessons = course.levels.flatMap(l => l.lessons.filter(r => r.ready).map(r => r.id));
const all = new Set(lessons);
const pair = new Set(['momentum', 'average-speed']);
const fresh = new Set<string>();
const start = (done = pair) => firstMix(done, fresh, 'set-1')!;
const restored = (s: MixState) => {
  const snapshot = writeMix(s);
  assert.deepEqual(readMix(snapshot), s);
  return s;
};

test('all 28 registered lessons have one original, two-stage case and targeted correction', () => {
  assert.equal(lessons.length, 28);
  assert.deepEqual(mixedCases.map(c => c.lessonId).sort(), lessons.toSorted());
  assert.equal(new Set(mixedCases.map(c => c.title)).size, lessons.length);
  assert.equal(new Set(mixedCases.map(c => c.scene)).size, lessons.length);
  for (const item of mixedCases) {
    const { method, solve } = item;
    assert.notEqual(method.question, solve.question, item.lessonId);
    for (const step of [method, solve]) {
      assert.equal(step.options.length, 3);
      assert.equal(new Set(step.options.map(o => o.label.toLowerCase().trim())).size, 3);
      assert.ok(step.options[step.correct]);
      assert.ok(step.why.trim() && step.question.trim());
      const distractors = step.options.filter((_, n) => n !== step.correct);
      assert.equal(new Set(distractors.map(o => o.cue)).size, 2, item.lessonId);
      for (const option of distractors) assert.ok(option.cue?.trim(), item.lessonId);
    }
  }
});

test('only registered completions count; prior attempts cannot open another lesson', () => {
  assert.deepEqual(eligibleLessons(new Set(['x', 'momentum'])), ['momentum']);
  assert.equal(firstMix(new Set(['x', 'momentum']), new Set(['power']), 'one'), null);
  const two = firstMix(pair, new Set(['power']), 'two')!;
  assert.deepEqual(new Set(two.lessonIds), pair);
  assert.equal(firstMix(all, fresh, 'test')!.lessonIds.length, 3);
});

test('prioritises a recent Fresh correction by skill, not an unrelated lesson that linked to it', () => {
  const hints = freshPriorities([
    { starter: false, skillId: 'signed-area', attempts: [{ outcome: 'corrected' }] },
    { starter: false, skillId: 'hooke', attempts: [{ outcome: 'independent' }] },
    { starter: false, skillId: 'hooke', attempts: [{ outcome: 'revealed' }] },
    { starter: true, skillId: 'average-speed', attempts: [{ outcome: 'incorrect' }] },
    { starter: false, skillId: 'young', attempts: [{ outcome: 'assisted' }] },
  ]);
  assert.deepEqual([...hints], ['velocity-graph', 'young']);
  const selected = firstMix(all, hints, 'three')!.lessonIds;
  assert.equal(selected[0], 'velocity-graph');
  assert.equal(new Set(selected.map(levelIdOf)).size, 3);
});

function submit(s: MixState, index: number) {
  const chosen = restored(moveMix(s, { type: 'pick', index }));
  return restored(moveMix(chosen, { type: 'check' }));
}

function answer(s: MixState, outcome: 'independent' | 'corrected' | 'revealed') {
  const view = mixView(s);
  const { correct } = view.item[view.phase];
  const checked = submit(s, outcome === 'independent' ? correct : (correct + 1) % 3);
  assert.equal(mixView(checked).verdict, outcome === 'independent' ? 'correct' : 'retry');
  assert.equal(moveMix(checked, { type: 'check' }), checked);
  const moved = restored(moveMix(checked, { type: 'advance' }));
  if (outcome === 'independent') return moved;
  assert.equal(mixView(moved).picked, null);
  assert.equal(mixView(moved).excluded, (correct + 1) % 3);
  assert.equal(moveMix(moved, { type: 'pick', index: (correct + 1) % 3 }), moved);
  const final = submit(moved, outcome === 'corrected' ? correct : (correct + 2) % 3);
  assert.equal(mixView(final).verdict, outcome === 'corrected' ? 'correct' : 'revealed');
  return restored(moveMix(final, { type: 'advance' }));
}
function finish(s: MixState) {
  while (s.stage !== 'complete') s = answer(s, 'independent');
  return s;
}

test('the method and answer are assessed separately, including corrected and revealed attempts', () => {
  const empty = restored(start());
  assert.equal(moveMix(empty, { type: 'advance' }), empty);
  assert.equal(moveMix(empty, { type: 'check' }), empty);
  for (const index of [-1, 0.1, 3, NaN]) assert.equal(moveMix(empty, { type: 'pick', index }), empty);
  const first = answer(empty, 'corrected');
  assert.equal(mixView(first).phase, 'solve');
  assert.equal(mixView(first).index, 0);
  assert.equal(mixView(first).retried, false);
  assert.equal(mixView(first).picked, null);
  const second = answer(first, 'revealed');
  assert.equal(mixView(second).phase, 'method');
  assert.equal(mixView(second).index, 1);
  const result = finish(second);
  assert.deepEqual(mixResults(result).map(({method, solve}) => [method, solve]), [
    ['corrected', 'revealed'], ['independent', 'independent'],
  ]);
  assert.equal(moveMix(result, { type: 'advance' }), result);
  const revisit = restored(nextMix(result, pair, fresh, true, 'set-2'));
  assert.equal(revisit.replay, true);
  assert.deepEqual(revisit.lessonIds, [result.lessonIds[0]]);
  assert.equal(mixView(revisit).picked, null);
  const receipts = (s: MixState) => new Map(s.past.map(r => [r.lessonId, r]));
  assert.deepEqual(receipts(finish(revisit)), receipts(result), 'rehearsal cannot replace first-attempt evidence');
  assert.equal(nextMix(finish(revisit), pair, fresh, true, 'set-3').stage, 'complete');
});

test('the next set rotates topics, with full coverage before cycling and no starvation', () => {
  let s = start(all);
  const covered = new Set<string>();
  for (let i = 0; i < 10; i++) {
    assert.equal(new Set(s.lessonIds).size, 3);
    if (i < 9) for (const id of s.lessonIds) assert.ok(!covered.has(id), 'early repeat: ' + id);
    for (const id of s.lessonIds) covered.add(id);
    const previous = s;
    s = restored(nextMix(finish(s), all, fresh, false, 'round-' + i));
    assert.ok(!s.lessonIds.some(id => previous.lessonIds.includes(id)), 'immediate repeat');
  }
  assert.equal(covered.size, 28);
  assert.ok(s.past.length <= 28);
  const next = nextMix(finish(start()), pair, fresh, false, 'another');
  assert.deepEqual(new Set(next.lessonIds), pair);
  assert.equal(next.stage, 'pick');
  assert.equal(next.replay, true, 'a repeated set is never portrayed as unseen');
});

test('saved choices cannot forge an outcome, skip a step or point to unknown material', () => {
  const s = start();
  for (const bad of [null, {}, { ...s, v: 42 }, { ...s, stage: 'complete' }, { ...s, draft: 5 },
    { ...s, answers: [{ first: -1 }] }, { ...s, lessonIds: ['missing'] }, { ...s, lessonIds: ['work', 'work'] },
    { ...s, past: [{ lessonId: 'work', method: 'correct', solve: 'independent' }] }]) {
    assert.throws(() => readMix(JSON.stringify(bad)));
  }
  assert.equal(readMix(null), null);
  assert.throws(() => readMix('{'));
  assert.throws(() => readMix(' '.repeat(8193)));
});

function memoryStore() {
  const finished = new Set(pair);
  const data = new Map<string, string>([[FRESH_KEY, '{}'], ['streak/v1', 'unchanged']]);
  let tail = Promise.resolve<unknown>(undefined);
  let fail = false;
  const store = createMixedStore({
    getItem: async key => data.get(key) ?? null,
    setItem: async (key, value) => {
      assert.equal(key, MIXED_KEY);
      if (fail) throw Error('Disk full');
      data.set(key, value);
    },
  }, task => {
    const run = tail.then(task);
    tail = run.catch(() => undefined);
    return run;
  }, async () => finished);
  return { data, finished, store, setFail: (b: boolean) => { fail = b; } };
}

test('a concurrent second tab, a failed write and a late answer after reset cannot overwrite state', async () => {
  const { store, data, finished, setFail } = memoryStore();
  const [a, b] = await Promise.all([store.open(), store.open()]);
  assert.deepEqual(a, b);
  assert.ok(a.state);
  const pick = { type: 'pick', index: 0 } as const;
  setFail(true);
  await assert.rejects(store.act(a.state, pick), /Disk full/);
  assert.deepEqual(await store.open(), a);
  setFail(false);
  const next = await store.act(a.state, pick);
  assert.deepEqual(await store.act(a.state, pick), next, 'lost acknowledgement');
  await assert.rejects(store.act(a.state, {type: 'pick', index: 1}), MixChanged);
  assert.equal(data.get(FRESH_KEY), '{}');
  assert.equal(data.get('streak/v1'), 'unchanged');
  finished.clear();
  data.delete(MIXED_KEY);
  await assert.rejects(store.act(next, { type: 'check' }), MixChanged);
  assert.equal((await store.open()).state, null);
  assert.equal(data.has(MIXED_KEY), false);
});

test('a Home link never creates or replaces a mix and only accepts the exact touched eligible ID', async () => {
  const { store, data, finished, setFail } = memoryStore();
  assert.equal((await store.openExisting('gone')).state, null);
  assert.equal(data.has(MIXED_KEY), false);
  const { state: begun } = await store.open();
  assert.ok(begun);
  const untouched = data.get(MIXED_KEY);
  assert.equal(isStartedMix(begun), false);
  assert.equal((await store.openExisting(begun.id)).state, null);
  assert.equal(data.get(MIXED_KEY), untouched);

  const touched = await store.act(begun, { type: 'pick', index: 0 });
  assert.equal(isStartedMix(touched), true, 'an option picked but not checked is real work');
  const bytes = data.get(MIXED_KEY);
  setFail(true); // Prove the existing-entry path does not even attempt a write.
  assert.deepEqual((await store.openExisting(touched.id)).state, touched);
  assert.equal((await store.openExisting('moved')).state, null);
  assert.equal((await store.openExisting('../wrong')).state, null);
  finished.delete(touched.lessonIds[0]);
  assert.equal((await store.openExisting(touched.id)).state, null);
  assert.equal(data.get(MIXED_KEY), bytes);
  finished.add(touched.lessonIds[0]);
  const complete = finish(touched);
  assert.equal(isStartedMix(complete), false);
  data.set(MIXED_KEY, writeMix(complete));
  assert.equal((await store.openExisting(complete.id)).state, null);
  assert.equal(data.get(MIXED_KEY), writeMix(complete));
  data.set(MIXED_KEY, 'broken');
  await assert.rejects(store.openExisting(touched.id), MixDamaged);
  assert.equal(data.get(MIXED_KEY), 'broken');
  assert.equal(data.get(FRESH_KEY), '{}');
  assert.equal(data.get('streak/v1'), 'unchanged');
});

test('corrupt local mixed data needs an explicit restart and never resets unrelated progress', async () => {
  const { store, data } = memoryStore();
  data.set(MIXED_KEY, 'broken');
  await assert.rejects(store.open(), MixDamaged);
  assert.equal(data.get(MIXED_KEY), 'broken');
  const { state } = await store.open(true);
  assert.ok(state);
  assert.deepEqual((await store.open()).state, state);
  assert.equal(data.get(FRESH_KEY), '{}');
});

test('a completed Fresh miss shapes a new mix without settling its pending credit or touching a live draft', async () => {
  const { store, data, finished } = memoryStore();
  finished.add('velocity-graph');
  finished.add('power');
  const courseId = 'mechanics-materials';
  const missed = {
    sessionId: 'f-a-001', courseId, skillId: 'signed-area', starter: false, startedAt: 1, revision: 1,
    itemIds: ['signal'], familyIds: ['signed-family'], index: 0, finishedAt: 2, complete: true,
    attempts: [{ itemId: 'signal', draft: { choice: 'wrong' }, firstAnswer: { choice: 'wrong' },
      submitted: { choice: 'wrong' }, checks: 1, checked: true, correct: false, firstTryCorrect: false,
      usedHint: false, solutionSeen: false, solutionBeforeCorrect: false, outcome: 'incorrect' }],
  };
  const active = {
    sessionId: 'f-a-002', courseId, skillId: 'power', starter: false, startedAt: 3, revision: 0,
    itemIds: ['open'], familyIds: ['next-family'], index: 0, attempts: [{
      itemId: 'open', draft: { value: '12' }, checks: 0, checked: false, correct: false, firstTryCorrect: null,
      usedHint: false, solutionSeen: false, solutionBeforeCorrect: false, outcome: null,
    }],
  };
  const before = JSON.stringify({ v: 1, seenFamilyIds: ['signed-family', 'next-family'], active, history: [missed],
    pendingDay: { at: 2, localDay: '1970-01-01' } });
  data.set(FRESH_KEY, before);
  const a = await store.open();
  assert.equal(a.state?.lessonIds[0], 'velocity-graph');
  assert.equal(data.get(FRESH_KEY), before);
  assert.equal(data.get('streak/v1'), 'unchanged');
  finished.add('young');
  assert.deepEqual((await store.open()).state, a.state, 'new eligibility never swaps out a saved draft');
});

test('balanced selection covers three distinct sections in every full-catalogue set', () => {
  let s = start(all);
  for (let i = 0; i < 10; i++) {
    assert.equal(new Set(s.lessonIds.map(levelIdOf)).size, 3, 'same section repeated: ' + s.lessonIds);
    s = nextMix(finish(s), all, fresh, false, 'balanced-' + i);
  }
});

test('first receipts survive a multi-case revisit and repeated mixes stay bounded', () => {
  let s = start(all);
  while (s.stage !== 'complete') s = answer(s, 'revealed');
  const original = s.past;
  let attempt = finish(nextMix(s, all, fresh, true, 'retry'));
  for (let n = 0; n < 18; n++) attempt = finish(nextMix(attempt, all, fresh, false, 'next-' + n));
  assert.equal(attempt.past.length, lessons.length);
  assert.ok(writeMix(attempt).length < 8192);
  for (const receipt of original) assert.deepEqual(attempt.past.find(r => r.lessonId === receipt.lessonId), receipt);
});

test('many recent mistakes from the same few sections still leave room to interleave', () => {
  const nonMotion = lessons.filter(id => levelIdOf(id) !== 'motion');
  for (const flags of [nonMotion, nonMotion.slice(0, 9), nonMotion.toReversed()]) {
    const hints = new Set(flags);
    let s = firstMix(all, hints, 'warmup')!;
    assert.equal(s.lessonIds[0], flags[0]);
    const covered = new Set<string>();
    for (let i = 0; i < 10; i++) {
      assert.equal(new Set(s.lessonIds.map(levelIdOf)).size, 3, 'unbalanced ' + s.lessonIds);
      s.lessonIds.forEach(id => covered.add(id));
      s = nextMix(finish(s), all, hints, false, 'next-' + i);
    }
    assert.equal(covered.size, 28);
  }
});

test('weak results cannot monopolise an entire section on later passes', () => {
  const missed = new Set(['average-speed', 'distance-direction', 'position-graph']);
  let s = start(all);
  const rotate = (i: number) => {
    while (s.stage !== 'complete') {
      const { phase, item } = mixView(s);
      s = answer(s, phase === 'method' && missed.has(item.lessonId) ? 'corrected' : 'independent');
    }
    s = nextMix(s, all, fresh, false, 'rotate-' + i);
  };
  for (let i = 0; i < 10; i++) rotate(i);
  // Even when all the weak cases are in one section, every eligible lesson
  // must return within one bank-length of ordinary (non-targeted) sets.
  for (let pass = 0; pass < 2; pass++) {
    const seen = new Set<string>();
    for (let i = 0; i < all.size; i++) {
      s.lessonIds.forEach(id => seen.add(id));
      rotate(10 + i + pass * all.size);
    }
    assert.deepEqual(seen, all);
  }
});
