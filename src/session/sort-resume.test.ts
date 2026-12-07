import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { keepingBalance } from '../content/keeping-balance.ts';
import { itemsOf, outcomeOf, parseProgress, recordOutcome, recordSortCheck, startState } from './logic.ts';
import { readSortCheck, restoreSort, solvedPlaced } from './sort.ts';

const sense = keepingBalance.story.find(screen => screen.kind === 'sort')!;
const skill = keepingBalance.skillCheck.find(screen => screen.kind === 'sort')!;
assert.equal(sense.kind, 'sort');
assert.equal(skill.kind, 'sort');
const [left, right, another] = sense.items;
const firstMiss = readSortCheck(sense, {
  v: 1, placed: { ...solvedPlaced(sense), [left.id]: right.bin, [right.id]: left.bin },
})!;
const index = itemsOf(keepingBalance).findIndex(item => item.kind === 'screen' && item.screen.id === sense.id);
const roundTrip = (state: unknown) =>
  parseProgress(JSON.stringify({ v: 2, lessonId: keepingBalance.id, updatedAt: 1, state }), keepingBalance)?.state;

test('a checked story retry restores two wrong tiles from one attempt, not two', () => {
  const reopened = restoreSort(sense, 2, firstMiss, [left.id, right.id], undefined);
  assert.equal(reopened.status, 'retry');
  assert.equal(reopened.misses, 1);
  assert.deepEqual(reopened.wrong, [left.id, right.id]);
  assert.deepEqual(reopened.placed, firstMiss.placed);
  assert.equal(outcomeOf(reopened.misses, 'story'), 'assisted');
});

test('a packet needs the exact valid wrong-ID set before it can restore a retry', () => {
  for (const history of [undefined, [], ['retired-card']]) {
    const reopened = restoreSort(sense, 2, firstMiss, history, undefined);
    assert.equal(reopened.status, 'answering');
    assert.equal(reopened.misses, 0);
    assert.ok(Object.values(reopened.placed).every(bin => bin === null));
  }
  for (const history of [[left.id], [left.id, another.id], [left.id, right.id, another.id]]) {
    const reopened = restoreSort(sense, 2, firstMiss, history, undefined);
    assert.equal(reopened.status, 'retry');
    assert.equal(reopened.misses, 1);
    assert.deepEqual(reopened.wrong, history);
    assert.ok(Object.values(reopened.placed).every(bin => bin === null));
  }
  const normalized = restoreSort(sense, 2, firstMiss, [right.id, 'retired-card', left.id], undefined);
  assert.deepEqual(normalized.placed, firstMiss.placed);
  assert.deepEqual(normalized.wrong, [left.id, right.id]);
});

test('legacy history with distinct wrong cards preserves one attempt without guessing any placements', () => {
  const reopened = restoreSort(sense, 2, undefined, [left.id, 'retired-card', right.id], undefined);
  assert.equal(reopened.status, 'retry');
  assert.deepEqual(reopened.wrong, [left.id, right.id]);
  assert.equal(reopened.misses, 1);
  assert.ok(Object.values(reopened.placed).every(bin => bin === null));
});

test('same legacy item twice proves two attempts; one logged Skill check miss already exhausts the only try', () => {
  const proven = restoreSort(sense, 2, firstMiss, [left.id, right.id, left.id], undefined);
  assert.equal(proven.status, 'revealed');
  assert.equal(proven.recoverReveal, true);
  assert.deepEqual(proven.placed, solvedPlaced(sense));
  const check = restoreSort(skill, 1, undefined, [skill.items[0].id], undefined);
  assert.equal(check.status, 'revealed');
  assert.equal(check.recoverReveal, true);
});

test('saved final outcomes take precedence over checkpoint data and no question is regraded', () => {
  for (const outcome of ['assisted', 'independent', 'revealed'] as const) {
    const reopened = restoreSort(sense, 2, firstMiss, [left.id, right.id], outcome);
    assert.equal(reopened.status, outcome === 'revealed' ? 'revealed' : 'right');
    assert.equal(reopened.recoverReveal, undefined);
    assert.deepEqual(reopened.placed, solvedPlaced(sense));
  }
  assert.equal(restoreSort(sense, 2, undefined, ['not-an-item'], undefined).status, 'answering');
});

test('restore only valid story checkpoints and discard corruption without erasing lesson progress', () => {
  const base = { ...startState, index, picks: { hook: 'same' } };
  const yes = recordSortCheck(base, sense.id, firstMiss);
  assert.deepEqual(roundTrip(yes)?.sortChecks, { [sense.id]: firstMiss });
  const errors = [
    null, [], { v: 2, placed: firstMiss.placed },
    { v: 1, placed: { ...firstMiss.placed, [left.id]: null } },
    { v: 1, placed: { ...firstMiss.placed, [left.id]: 'not-a-bin' } },
    { v: 1, placed: { ...firstMiss.placed, foreign: right.bin } },
    { v: 1, placed: solvedPlaced(sense) }, // Check would already have produced a final outcome.
  ];
  for (const invalid of errors) {
    assert.equal(readSortCheck(sense, invalid), null);
    assert.deepEqual(roundTrip({ ...base, sortChecks: { [sense.id]: invalid } }), base);
  }
  assert.deepEqual(roundTrip({ ...base, sortChecks: { [skill.id]: firstMiss, retired: firstMiss } }), base);
});

test('removing a Sort checkpoint and finalizing leaves old marks and the first outcome intact', () => {
  const base = { ...startState, index, outcomes: { barrow: 'independent' as const }, marks: { barrow: [1, 1] as [number, number] } };
  const yes = recordSortCheck(base, sense.id, firstMiss);
  const completed = recordOutcome(recordSortCheck(yes, sense.id, null), sense.id, 'assisted');
  assert.equal(completed.sortChecks, undefined);
  assert.equal(recordOutcome(completed, sense.id, 'independent'), completed);
  assert.equal(recordSortCheck(completed, sense.id, firstMiss), completed);
  assert.deepEqual(roundTrip(completed)?.marks, base.marks);
  assert.equal(roundTrip(recordOutcome(yes, sense.id, 'revealed'))?.sortChecks, undefined);
});
