import test from 'node:test';
import assert from 'node:assert/strict';
import { bankOf } from './bank.ts';
import { emptyMemory, recordAnswers } from './memory.ts';
import { MOTION_RETRY_MODE, motionRetry } from './motion-retry.ts';
import { packPractice, unpackPractice } from './tab-checkpoint.ts';

const original = 'distance-direction/recall-crossing';
const next = 'constant-acceleration/without-time';
const outsider = 'f-ma/lab-a';

test('retry names one recorded Motion question, not new work, other levels or unfinished lessons', () => {
  const mem = recordAnswers(emptyMemory(), [
    { key: original, outcome: 'assisted' },
    { key: next, outcome: 'independent' },
    { key: outsider, outcome: 'revealed' },
    { key: 'distance-direction/deleted-screen', outcome: 'revealed' },
  ], [], '2026-12-01');
  assert.equal(motionRetry(mem, bankOf(['constant-acceleration', 'f-ma'])), undefined);
  const retry = motionRetry(mem, bankOf(['constant-acceleration', 'f-ma', 'distance-direction']));
  assert.equal(retry?.item.key, original);
  assert.equal(retry?.lessonTitle, 'Distance, displacement and direction');
});

test('a written self-mark stays in the library rather than offering an automatically checked retry', () => {
  const bank = bankOf(['one-clock']);
  const mem = recordAnswers(emptyMemory(), [{ key: 'one-clock/shelf', outcome: 'revealed' }], [], '2026-12-01');
  assert.equal(motionRetry(mem, bank), undefined);
});

test('an independent retry removes that question, opening the next unfinished retry', () => {
  const bank = bankOf(['constant-acceleration', 'distance-direction']);
  const before = recordAnswers(recordAnswers(emptyMemory(), [{ key: original, outcome: 'revealed' }], [], '2026-12-01'),
    [{ key: next, outcome: 'assisted' }], [], '2026-12-02');
  assert.equal(motionRetry(before, bank)?.item.key, original);
  const after = recordAnswers(before, [{ key: original, outcome: 'independent' }], [], '2026-12-03');
  assert.equal(motionRetry(after, bank)?.item.key, next);
  assert.equal(motionRetry(recordAnswers(after, [{ key: next, outcome: 'independent' }], [], '2026-12-03'), bank), undefined);
});

test('a same-day repeat is behind another question that has not had a second try', () => {
  const bank = bankOf(['distance-direction', 'constant-acceleration']);
  const first = recordAnswers(emptyMemory(), [{ key: original, outcome: 'revealed' }, { key: next, outcome: 'revealed' }], [], '2026-12-01');
  assert.equal(motionRetry(first, bank)?.item.key, original);
  const retried = recordAnswers(first, [{ key: original, outcome: 'revealed' }], [], '2026-12-01');
  assert.equal(motionRetry(retried, bank)?.item.key, next);
});

test('a same-tab reload only restores the currently proposed question', () => {
  const bank = bankOf(['distance-direction', 'constant-acceleration']);
  const before = recordAnswers(emptyMemory(), [{ key: original, outcome: 'revealed' }], [], '2026-12-01');
  const current = [motionRetry(before, bank)!.item];
  const ctx = { mode: MOTION_RETRY_MODE, today: '2026-12-03', now: 1_000, memory: before };
  const draft = packPractice(current, { outcomes: { [original]: 'independent' }, marks: {}, wrong: {} }, null, ctx);
  assert.ok(draft);
  assert.deepEqual(unpackPractice(draft, current, ctx)?.items, current);
  // A different item became eligible and is now older. The old snapshot itself hasn't changed.
  const newer = recordAnswers(before, [{ key: next, outcome: 'assisted' }], [], '2026-11-27');
  const replacement = [motionRetry(newer, bank)!.item];
  assert.equal(replacement[0].key, next);
  assert.equal(unpackPractice(draft, replacement, { ...ctx, memory: newer }), null);
});
