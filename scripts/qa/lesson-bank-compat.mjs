// Run against the checkout immediately before an additive lesson revision.
// Unlike answer equivalence, these checks catch a changed bank fingerprint or
// a missing item, both of which would discard a pupil's checked Practice tab.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const [base, current = '.', flag] = process.argv.slice(2);
assert.ok(!flag || flag === '--allow-motion-lesson-polish', 'Unrecognized comparison option');
assert.ok(base, 'Usage: node scripts/qa/lesson-bank-compat.mjs <prior checkout> [candidate checkout]');
async function read(root) {
  const src = file => import(pathToFileURL(resolve(root, 'src', file + '.ts')).href);
  const [{ course }, { lessons }, { bankOf, examCardsOf }, checkpoint] = await Promise.all([
    src('content/course'), src('content/lessons'), src('practice/bank'), src('practice/tab-checkpoint'),
  ]);
  const ids = course.levels.flatMap(l => l.lessons.filter(r => r.ready).map(r => r.id));
  const bank = bankOf(ids);
  const exams = examCardsOf(ids);
  const pool = [...bank, ...exams];
  const byKey = new Map(pool.map(item => [item.key, item]));
  assert.equal(byKey.size, pool.length, 'duplicate Practice key');
  return { course, lessons, ids, bank, exams, pool, byKey, ...checkpoint };
}
const [prior, next] = await Promise.all([read(base), read(current)]);
assert.deepEqual(next.ids, prior.ids, 'the course gained or lost a lesson');
const movement = prior.course.levels.find(l => l.id === 'motion').lessons.filter(l => l.ready);
// Broader releases may change Motion narrative while still preserving every saved bank item.
for (const { id } of flag ? [] : movement) {
  assert.ok(JSON.stringify(next.lessons[id]) === JSON.stringify(prior.lessons[id]), id + ': Motion content changed');
}

const ctx = {
  mode: 'mock', today: '2026-12-14', now: Date.UTC(2026, 11, 14),
  memory: { v: 1, cards: {}, slips: [] },
};
const fresh = next.pool.filter(it => !prior.byKey.has(it.key)).map(it => it.key);
const missing = [], different = [], lost = [];
let resumes = 0;
for (const [index, item] of prior.pool.entries()) {
  const candidate = next.byKey.get(item.key);
  if (!candidate) missing.push(item.key);
  else if (JSON.stringify(candidate.screen) !== JSON.stringify(item.screen)) different.push(item.key);

  // The next question is intentionally unfinished. For an exam card, also
  // round-trip the intermediate state after every individual part.
  const queue = [item, prior.pool[(index + 1) % prior.pool.length]];
  const exam = item.screen.kind === 'examCard';
  const slots = exam ? item.screen.parts.map(p => [item.key + '.' + p.id, p.marks])
    : [[item.key, item.screen.kind === 'response' ? 1 : 0]];
  const result = { outcomes: {}, wrong: {}, marks: {} };
  for (const [i, [key, total]] of slots.entries()) {
    result.outcomes[key] = 'independent';
    if (total) result.marks[key] = [total, total];
    const raw = prior.packPractice(queue, result, null, ctx);
    assert.ok(raw, key + ': invalid legacy fixture');
    const restored = next.unpackPractice(raw, next.pool, ctx);
    if (!restored || restored.blocked) {
      lost.push(key);
      continue;
    }
    assert.equal(restored.index, i + 1 === slots.length ? 1 : 0, key);
    assert.deepEqual(restored.items.map(it => it.key), queue.map(it => it.key), key);
    assert.deepEqual(restored.result, result, key);
    assert.deepEqual(restored.partScores, restored.index === 0 ? slots.slice(0, i + 1).map(s => s[1]) : [], key);
    resumes++;
  }
}
console.log({ motion: movement.length, bank: prior.bank.length, exams: prior.exams.length, resumes, fresh, missing, different, lost });
assert.deepEqual(missing, [], 'old Practice items absent');
assert.deepEqual(different, [], 'stored Practice data changed: project the new copy instead');
assert.deepEqual(lost, [], 'checked Practice work lost or blocked');
