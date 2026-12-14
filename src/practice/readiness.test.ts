import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unitOneCheck as bank } from '../content/diagnostic/unit-one.ts';
import {
  createReadinessStore, initialCheck, moveCheck, readCheck, writeCheck, checkIndex, checkResult,
  READINESS_KEY, ReadinessChanged, type Checkpoint,
} from './readiness.ts';

const wrong = (i: number) => bank[i].options.filter(option => option.id !== bank[i].correctId);
const pick = (s: Checkpoint, choice: string) => moveCheck(s, { type: 'pick', choice });
const submit = (s: Checkpoint, choice: string) => moveCheck(pick(s, choice), { type: 'check' });
const next = (s: Checkpoint) => moveCheck(s, { type: 'next' });
const retry = (s: Checkpoint) => moveCheck(s, { type: 'retry' });
const roundTrip = (s: Checkpoint) => {
  const snapshot = writeCheck(s);
  const resumed = readCheck(snapshot);
  assert.deepEqual(resumed, s);
  assert.equal(writeCheck(resumed), snapshot);
  return resumed;
};

test('a selection is not evidence; empty, stale and duplicate actions cannot spend a try or skip a question', () => {
  const s = readCheck(null);
  assert.deepEqual(s, initialCheck);
  assert.equal(checkIndex(s), 0);
  assert.equal(checkResult(s), null);
  assert.equal(pick(s, 'not-an-option'), s);
  assert.equal(next(s), s);
  assert.equal(retry(s), s);
  assert.equal(moveCheck(s, { type: 'check' }), s);
  const draft = roundTrip(pick(pick(s, wrong(0)[0].id), bank[0].correctId));
  assert.deepEqual(draft.answers, []);
  const checked = moveCheck(draft, { type: 'check' });
  assert.equal(checked.stage, 'settled');
  assert.equal(retry(checked), checked);
  assert.equal(submit(checked, wrong(0)[0].id), checked);
  assert.equal(moveCheck(checked, { type: 'check' }), checked);
  const following = next(checked);
  assert.equal(following.choice, null);
  assert.equal(checkIndex(following), 1);
  assert.equal(next(following), following);
});

test('each misconception gets exactly one retry after a hint; the first pick remains immutable on every screen', () => {
  let s = initialCheck;
  for (const [i, item] of bank.entries()) {
    const [a, b] = wrong(i);
    const hint = roundTrip(submit(s, a.id));
    assert.equal(hint.stage, 'hint');
    assert.equal(next(hint), hint);
    assert.equal(submit(hint, item.correctId), hint);
    const edit = roundTrip(retry(hint));
    assert.equal(edit.choice, null);
    assert.equal(moveCheck(edit, { type: 'check' }), edit);
    assert.equal(pick(edit, a.id), edit);
    assert.equal(retry(edit), edit);
    const second = i % 2 ? b.id : item.correctId;
    const draft = roundTrip(pick(edit, second));
    const judged = roundTrip(moveCheck(draft, { type: 'check' }));
    assert.equal(judged.stage, 'settled');
    assert.equal(retry(judged), judged);
    assert.deepEqual(judged.answers[i], { id: item.id, first: a.id, second });
    assert.equal(checkResult(judged), null, 'the last explanation precedes the result');
    s = roundTrip(next(judged));
  }
  assert.equal(s.stage, 'complete');
  assert.equal(next(s), s);
  assert.equal(submit(s, bank[0].correctId), s);
  const result = checkResult(s)!;
  assert.equal(result.independent, 0);
  assert.deepEqual(result.rows.map(row => row.status), ['review', 'review', 'review', 'helped', 'helped', 'helped']);
  assert.deepEqual(result.rows.map(row => row.item.lessonId), [1,3,5,0,2,4].map(i => bank[i].lessonId));
});

test('every mix of first, corrected and revealed answers gives an honest item count, not a lesson grade', () => {
  for (let mask = 0; mask < 3 ** bank.length; mask++) {
    let s = initialCheck, independent = 0;
    for (const [i, item] of bank.entries()) {
      const kind = Math.floor(mask / 3 ** i) % 3;
      s = submit(s, kind === 0 ? item.correctId : wrong(i)[0].id);
      if (kind) s = submit(retry(s), kind === 1 ? item.correctId : wrong(i)[1].id);
      else independent++;
      s = next(s);
    }
    const result = checkResult(roundTrip(s))!;
    assert.equal(result.rows.length, bank.length);
    assert.equal(result.independent, independent);
    assert.equal(result.rows.filter(row => row.status === 'independent').length, independent);
    assert.equal(new Set(result.rows.map(row => row.item.id)).size, bank.length);
  }
});

test('only reachable drafts restore; never trust injected results, impossible retries, or a stale question order', () => {
  const first = submit(initialCheck, wrong(0)[0].id);
  const stale = JSON.parse(writeCheck(first));
  stale.order.reverse();
  for (const raw of [
    '', '{', '[]', 'null', '0'.repeat(10000), JSON.stringify(stale),
    writeCheck({ ...first, stage: 'complete' }),
    writeCheck({ ...first, stage: 'settled' }),
    writeCheck({ ...first, stage: 'pick' }),
    writeCheck({ ...initialCheck, stage: 'retry' }),
    writeCheck({ ...initialCheck, choice: 'future' }),
    writeCheck({ ...first, choice: bank[0].correctId }),
    writeCheck({ ...first, answers: [{ ...first.answers[0], id: bank[1].id }] }),
    writeCheck({ ...first, answers: [{ ...first.answers[0], first: 'bogus' }] }),
    writeCheck({ ...first, stage: 'retry', choice: first.answers[0].first }),
    writeCheck({ ...first, stage: 'settled', answers: [{ ...first.answers[0], second: first.answers[0].first }] }),
    writeCheck({ ...first, stage: 'settled', answers: [{ ...first.answers[0], first: bank[0].correctId, second: wrong(0)[0].id }] }),
  ]) assert.throws(() => readCheck(raw), raw.slice(0, 100));
});

test('storage touches only the diagnostic; stale tabs and a failed save cannot overwrite a checked answer', async () => {
  const values = new Map([['progress/fresh/v1', 'fresh'], ['streak/v1', 'seven'], ['runs/v1/velocity-graph', 'lesson']]);
  const before = [...values];
  let fail = true;
  const store = createReadinessStore({
    getItem: async key => values.get(key) ?? null,
    setItem: async (key, value) => {
      if (fail) throw new Error('full');
      values.set(key, value);
    },
  }, task => task());
  const draft = pick(initialCheck, wrong(0)[0].id);
  assert.deepEqual(await store.load(), initialCheck);
  await assert.rejects(store.save(initialCheck, draft), /full/);
  assert.deepEqual([...values], before);
  fail = false;
  await store.save(initialCheck, draft);
  const hint = moveCheck(draft, { type: 'check' });
  await store.save(draft, hint);
  await store.save(draft, hint); // a lost acknowledgement is safe to retry
  await assert.rejects(store.save(draft, pick(draft, bank[0].correctId)), ReadinessChanged);
  assert.deepEqual(await store.load(), hint);
  assert.deepEqual([...values].filter(([key]) => key !== READINESS_KEY), before);
  values.set(READINESS_KEY, 'bad');
  await assert.rejects(store.load());
  await assert.rejects(store.save(initialCheck, draft));
  assert.equal(values.get(READINESS_KEY), 'bad');
});
