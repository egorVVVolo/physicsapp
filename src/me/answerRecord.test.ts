import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerRecord } from './answerRecord.ts';
import { emptyMemory, recordAnswers } from '../practice/memory.ts';
import type { Outcome } from '../session/logic.ts';

const items = ['graph/a', 'graph/b', 'graph/c', 'cart/a'].map(key => ({ key, lessonId: key.split('/')[0] }));
const results = (values: [string, Outcome][], day = '2026-12-05') =>
  recordAnswers(emptyMemory(), values.map(([key, outcome]) => ({ key, outcome })), [], day);

test('empty record means no observed attempts, not an unsuccessful or unstarted level', () => {
  const outside = results([['old/question', 'revealed'], ['another-level/c', 'assisted']]);
  assert.deepEqual(answerRecord(items, outside), { counts: { independent: 0, assisted: 0, revealed: 0 }, seen: 0 });
});

test('one question counts once, and later independent recall removes the earlier supported response', () => {
  const early = results([['graph/a', 'assisted'], ['graph/b', 'independent'], ['graph/c', 'revealed'], ['cart/a', 'revealed']]);
  const later = recordAnswers(early, [{ key: 'graph/c', outcome: 'independent' }], [], '2026-12-06');
  const r = answerRecord([...items, items[0]], later);
  assert.deepEqual(r.counts, { independent: 2, assisted: 1, revealed: 1 });
  assert.equal(r.seen, 4);
});

test('one independent question is still one question, not a whole level score', () => {
  const r = answerRecord(items, results([['graph/a', 'independent']]));
  assert.equal(r.seen, 1);
  assert.deepEqual(r.counts, { independent: 1, assisted: 0, revealed: 0 });
});
