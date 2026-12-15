import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRESH_COURSE_ID, freshItem, freshOffer, type FreshItem } from './fresh-bank.ts';
import { readyRefs } from '../session/progress.ts';
import { createFreshPractice } from './fresh-storage.ts';
import { FRESH_KEY, FreshConflict, type FreshDraft } from './fresh-state.ts';

function answer(item: FreshItem): FreshDraft {
  const screen = item.screen;
  if (screen.kind === 'choice') return { choice: screen.options.find(o => o.correct)!.id };
  return { value: screen.answer.value + ' ' + screen.answer.unit };
}

test('the real player, eligibility check and local writer agree on all authored item IDs and unit grading', async () => {
  const finished = new Set<string>(), days: Date[] = [];
  const device = new Map<string, string>();
  const connect = () => createFreshPractice({
    async getItem(k) { return device.get(k) ?? null; },
    async setItem(k, v) { device.set(k, v); },
  }, async () => finished, async date => days.push(date));
  const service = connect();
  const learner = { courseId: FRESH_COURSE_ID, registeredFinished: finished };
  // A returning learner may have exhausted all 31 Motion families before finishing the other sections.
  for (let set = 0; set < 29; set++) {
    if (set === 11) {
      assert.equal((await service.load()).seenFamilyIds.length, 31);
      readyRefs.forEach(({ r }) => finished.add(r.id));
    }
    if (set === 1) ['average-speed', 'velocity-graph', 'constant-acceleration', 'distance-direction', 'position-graph'].forEach(id => finished.add(id));
    const { seenFamilyIds } = await service.load();
    const offer = freshOffer({ ...learner, seenFamilyIds })!;
    const start = { ...learner, skillId: offer.skillId, expectedCount: offer.count };
    const begun = await service.start(start);
    for (let index = 0; index < offer.count; index++) {
      const current = (await connect().load()).active!;
      const item = freshItem(current.itemIds[index])!;
      assert.equal(current.index, index);
      assert.equal(current.sessionId, begun.active!.sessionId);
      assert.equal(current.attempts[index].itemId, item.id);
      assert.equal(item.familyId, current.familyIds[index]);
      if (item.screen.kind === 'response') {
        const d = { value: String(item.screen.answer.value) };
        await assert.rejects(service.act(current, { type:'check', draft: d, correct:false }), FreshConflict);
        assert.equal((await connect().load()).active!.attempts[index].checks, 0);
      }
      const checked = await service.act(current, { type: 'check', draft: answer(item), correct: true });
      const viewed = await connect().act(checked.active!, { type:'why' });
      await service.act(viewed.active!, { type:'next' });
    }
    const result = await service.load();
    assert.equal(result.active, null);
    assert.equal(result.history[0].attempts.length, offer.count);
    assert.ok(result.history[0].attempts.every(a => a.outcome === 'independent' && a.solutionSeen));
    assert.equal(days.length, set, 'one day event per full regular set; none for the starter');
  }
  const done = await service.load();
  assert.equal(done.seenFamilyIds.length, 85);
  assert.equal(freshOffer({ ...learner, seenFamilyIds:done.seenFamilyIds }), null);
  assert.deepEqual([...device.keys()], [FRESH_KEY], 'the writer cannot modify lesson grades, memory or review');
});

test('the real writer checks eligibility at the point of reservation, not the age of a menu snapshot', async () => {
  let raw: string | null = null;
  const previous = new Set(['average-speed', 'velocity-graph', 'distance-direction', 'position-graph']);
  const fresh = createFreshPractice({ async getItem() { return raw; }, async setItem(_, value) { raw = value; } },
    async () => new Set(), async () => {});
  for (const skillId of ['average-speed', 'signed-area', 'displacement', 'position-slope']) {
    await assert.rejects(fresh.start({ courseId:FRESH_COURSE_ID, skillId, registeredFinished:previous, expectedCount:3 }), FreshConflict);
  }
  assert.equal(raw, null);
});

test('a numeric retry preserves the editable value, but reformatting it is not another attempt', async () => {
  let raw: string | null = null;
  const connect = () => createFreshPractice({
    async getItem() { return raw; }, async setItem(_, value) { raw = value; },
  }, async () => new Set(['average-speed']), async () => {});
  const service = connect();
  const active = (await service.start({ courseId: FRESH_COURSE_ID, skillId: 'average-speed' })).active!;
  assert.equal(active.itemIds[0], 'pace-wait');
  const check = (value: string, correct = false) => ({ type: 'check' as const, draft: { value }, correct });
  const wrong = (await service.act(active, check('45 s'))).active!;
  const retry = (await service.act(wrong, { type: 'retry' })).active!;
  const saved = raw;
  assert.deepEqual((await connect().load()).active?.attempts[0].draft, { value: '45 s' });
  for (const value of ['45 s', '45,00 s', '+4.5e1s', '45', '45 kg', '']) {
    await assert.rejects(connect().act(retry, check(value)), FreshConflict, value);
    assert.equal(raw, saved);
  }
  const answer = (await service.act(retry, check('15 s', true))).active!.attempts[0];
  assert.equal(answer.checks, 2);
  assert.equal(answer.firstAnswer?.value, '45 s');
  assert.equal(answer.submitted?.value, '15 s');
  assert.equal(answer.outcome, 'corrected');
});

test('a saved v1 attempt from the original catalogue continues unchanged after the new skills unlock', async () => {
  // Fixed legacy wire data, not generated from the current bank.
  const families = ['kinematics/infer-stationary-time', 'kinematics/turning-mark-mean-speed', 'kinematics/infer-weights-from-midpoint'];
  const session = {
    sessionId: 'f-20261213-a', courseId: 'mechanics-materials', skillId: 'average-speed',
    startedAt: 12345, revision: 4, starter: false, index: 1,
    itemIds: ['pace-wait', 'pace-turn', 'pace-share'], familyIds: families,
    attempts: [
      {
        itemId: 'pace-wait', draft: { value: '15 s' }, submitted: { value: '15 s' }, firstAnswer: { value: '15 s' },
        checked: true, checks: 1, correct: true, firstTryCorrect: true, usedHint: false,
        solutionSeen: false, solutionBeforeCorrect: false, outcome: 'independent',
      },
      {
        itemId: 'pace-turn', draft: { value: '2.' }, checked: false, checks: 0, correct: false,
        firstTryCorrect: null, usedHint: false, solutionSeen: false, solutionBeforeCorrect: false, outcome: null,
      },
    ],
  };
  const saved = JSON.stringify({ v: 1, active: session, seenFamilyIds: families.slice(0, 2), history: [] });
  let raw = saved;
  const connect = () => createFreshPractice({
    async getItem() { return raw; }, async setItem(_, value) { raw = value; },
  }, async () => new Set(['average-speed', 'distance-direction', 'position-graph']), async () => {});
  assert.deepEqual((await connect().load()).active, session);
  await assert.rejects(connect().start({ courseId: FRESH_COURSE_ID, skillId: 'displacement' }), FreshConflict);
  assert.equal(raw, saved);
  const loaded = (await connect().start({ courseId: FRESH_COURSE_ID, skillId: 'average-speed' })).active!;
  assert.deepEqual(loaded, session);
  const checked = await connect().act(loaded, { type: 'check', draft: { value: '2 m/s' }, correct: true });
  const next = await connect().act(checked.active!, { type: 'next' });
  assert.equal(next.active!.attempts[2].itemId, 'pace-share');
  assert.deepEqual(next.seenFamilyIds, families);
});

test('stale lesson context or count cannot spend a family even after both new lessons are complete', async () => {
  let raw: string | null = null;
  const service = createFreshPractice({
    async getItem() { return raw; }, async setItem(_, value) { raw = value; },
  }, async () => new Set(['distance-direction', 'position-graph']), async () => {});
  const start = { courseId: FRESH_COURSE_ID, skillId: 'displacement', lessonId: 'distance-direction', expectedCount: 3 };
  await assert.rejects(service.start({ ...start, lessonId: 'position-graph' }), FreshConflict);
  await assert.rejects(service.start({ ...start, expectedCount: 1 }), FreshConflict);
  assert.equal(raw, null);
  const valid = await service.start(start);
  assert.equal(valid.active!.itemIds[0], 'route-home');
  assert.equal(valid.seenFamilyIds.length, 1);
});
