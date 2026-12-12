import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bankOf, examCardsOf } from './bank.ts';
import { checkedSet, type PracticeResult } from './checked-set.ts';
import { emptyMemory, recordAnswers } from './memory.ts';
import { packPractice, unpackPractice, LIMIT_AGE } from './tab-checkpoint.ts';

const ids = ['momentum','collisions','moments','balance'];
const pool = [...bankOf(ids), ...examCardsOf(ids)];
const ctx = { mode: 'mock', today:'2026-12-12', now: 20_000_000, memory: emptyMemory() };
const result = (): PracticeResult => ({ outcomes: {}, marks: {}, wrong: {} });
const item = (key: string) => pool.find(q => q.key === key)!;
const prior = (keys: string[], checked: PracticeResult, tags: string[]) => {
  const d = JSON.parse(packPractice(keys.map(item), checked, null, ctx)!);
  d.queue.forEach((row: string[], i: number) => { if (tags[i]) row[1] = tags[i] + '|-'; });
  return JSON.stringify(d);
};

test('a Why-only change resumes the unmarked part with zero, partial or full marks still locked', () => {
  for (const [outcome, earned] of [['independent', 2], ['assisted', 1], ['revealed', 0]] as const) {
    const checked = result();
    checked.outcomes['balance/trestles.a'] = outcome;
    checked.marks['balance/trestles.a'] = [earned, 2];
    const raw = prior(['balance/trestles'], checked, ['1751:1i739rr']);
    const resumed = unpackPractice(raw, pool, ctx);
    assert.ok(resumed);
    assert.equal(resumed.blocked, false);
    assert.deepEqual(resumed.result, checked);
    assert.deepEqual(resumed.partScores, [earned]);
    assert.equal(resumed.index, 0);
  }
  const done = result();
  done.outcomes['momentum/tennis'] = 'revealed';
  const raw = prior(['momentum/tennis', 'balance/sense'], done, ['540:1c44k4x', '1012:6ywc5']);
  const next = unpackPractice(raw, pool, ctx);
  assert.ok(next && !next.blocked);
  assert.equal(next.index, 1);
  assert.deepEqual(next.result, done);
});

test('an updated prompt anywhere in the old queue offers checked work only, never a new attempt', () => {
  const checked = result();
  checked.outcomes['momentum/skaters'] = 'revealed';
  checked.wrong['momentum/skaters'] = ['plusB'];
  checked.outcomes['moments/bolt.a'] = 'assisted';
  checked.marks['moments/bolt.a'] = [1,2];
  const raw = prior(['momentum/skaters', 'moments/bolt', 'balance/box'], checked, ['', '1501:106eo3f', '1636:16dak88']);
  const before = JSON.stringify(ctx.memory);
  const resumed = unpackPractice(raw, pool, ctx);
  assert.ok(resumed?.blocked && resumed.updated);
  assert.deepEqual(resumed.result, checked);
  const receipt = checkedSet(resumed.items, resumed.result);
  assert.equal(receipt.complete, false);
  assert.equal(receipt.unchecked, 2);
  assert.deepEqual(receipt.marks, [1,2]);
  assert.deepEqual(receipt.graded.map(x => x.key), ['momentum/skaters']);
  assert.equal(JSON.stringify(ctx.memory), before);
  const first = result();
  first.outcomes['momentum/skaters'] = 'revealed';
  const tail = prior(['momentum/skaters','momentum/dropped-sign'], first, ['', '824:bupcw1']);
  assert.ok(unpackPractice(tail, pool, ctx)?.blocked);
  const changed = result();
  changed.outcomes['momentum/dropped-sign'] = 'revealed';
  const last = prior(['momentum/dropped-sign'], changed, ['824:bupcw1']);
  const closed = unpackPractice(last, pool, ctx);
  assert.ok(closed?.blocked && closed.updated);
  assert.equal(closed.index, 1);
});

test('both source fingerprints, memory, date, age, eligibility, ordered checks and marks must all match', () => {
  const checked = result();
  checked.outcomes['balance/trestles.a'] = 'assisted';
  checked.marks['balance/trestles.a'] = [1,2];
  const key = 'balance/trestles';
  const raw = prior([key], checked, ['1751:1i739rr']);
  const memory = recordAnswers(ctx.memory, [{key, outcome:'independent'}], [], ctx.today);
  assert.ok(unpackPractice(raw, pool, {...ctx, now: ctx.now + LIMIT_AGE}));
  for (const change of [{today:'2026-12-13'}, {now:ctx.now-1}, {now:ctx.now+LIMIT_AGE+1}, {mode:'review'}, {memory}])
    assert.equal(unpackPractice(raw, pool, {...ctx, ...change}), null);
  assert.equal(unpackPractice(raw, [], ctx), null);
  const card = item(key);
  assert.ok(card.screen.kind === 'examCard');
  assert.equal(unpackPractice(raw, [{...card,screen:{...card.screen, context:'Future question'}}], ctx), null);
  for (const edited of [
    raw.replace('1751:1i739rr','1501:106eo3f'), raw.replace('1751:1i739rr','1751:1i739rs'),
    raw.replace('|-', '|-x'), raw.replace('.a"', '.b"'), raw.replace('[1,2]', '[3,2]'),
    raw.replace('"v":1','"v":2'), raw.replace('"assisted"','"forged"'),
  ]) assert.equal(unpackPractice(edited, pool, ctx), null);
});
