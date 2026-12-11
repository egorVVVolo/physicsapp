import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRESH_COURSE_ID, freshItem, freshOffer, type FreshItem } from './fresh-bank.ts';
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
  for (let set = 0; set < 7; set++) {
    if (set === 1) ['average-speed','velocity-graph','constant-acceleration'].forEach(id => finished.add(id));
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
  assert.equal(done.seenFamilyIds.length, 19);
  assert.equal(freshOffer({ ...learner, seenFamilyIds:done.seenFamilyIds }), null);
  assert.deepEqual([...device.keys()], [FRESH_KEY], 'the writer cannot modify lesson grades, memory or review');
});

test('the real writer checks eligibility at the point of reservation, not the age of a menu snapshot', async () => {
  let raw: string | null = null;
  const previous = new Set(['average-speed','velocity-graph']);
  const fresh = createFreshPractice({ async getItem() { return raw; }, async setItem(_, value) { raw = value; } },
    async () => new Set(), async () => {});
  for (const skillId of ['average-speed','signed-area']) {
    await assert.rejects(fresh.start({ courseId:FRESH_COURSE_ID, skillId, registeredFinished:previous, expectedCount:3 }), FreshConflict);
  }
  assert.equal(raw, null);
});
