import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../../content/lessons.ts';
import { startState } from '../../session/logic.ts';
import { trippedUp } from '../../session/breakdown.ts';
import { quickCheckById } from '../../me/quickChecks.ts';
import type { Repair } from '../../practice/second-look.ts';
import { createReceiptBindings, isLessonReceiptBinding, lessonSecondLookHref, receiptReview, sameReceiptRepair } from './receipt-review.ts';

const lesson = lessons['measuring-g'];
const repair: Repair = { lessonId: lesson.id, partId: 'systematic', check: quickCheckById('timer')!, at: 1797425314310 };
const complete = { ...startState, index: 10, finished: true, outcomes: { systematic: 'revealed' as const }, marks: { systematic: [0, 1] as [number, number] } };

test('only the exact finished receipt offers this optional example and a legitimate reason', () => {
  const view = receiptReview(lesson, complete, repair.at, repair);
  assert.ok(view);
  assert.equal(view.id, repair.partId);
  assert.equal(view.action, repair.check.action);
  const old = trippedUp(lesson, complete).find(t => t.id === repair.partId)!;
  assert.ok(old.note.startsWith(view.cue) || view.cue === 'One ungraded question. Your mark stays the same.');
  assert.equal(receiptReview(lesson, startState, repair.at, repair), undefined);
  assert.equal(receiptReview(lesson, complete, repair.at + 1, repair), undefined);
  assert.equal(receiptReview(lesson, complete, repair.at, { ...repair, lessonId: 'velocity-graph' }), undefined);
  assert.equal(receiptReview(lesson, complete, repair.at, { ...repair, partId: 'wrong-part' }), undefined);
  assert.equal(receiptReview(lesson, complete, repair.at, undefined), undefined);
});

test('the bound route contains public identifiers only; newer, sibling and reloaded receipts cannot bind', () => {
  const href = lessonSecondLookHref(repair);
  assert.equal(href.pathname, '/quick-check');
  const { receipt, ...params } = href.params;
  assert.deepEqual(params, { from: 'second-look', source: 'lesson', item: 'timer', lessonId: lesson.id, partId: 'systematic' });
  assert.doesNotMatch(receipt, new RegExp(String(repair.at)));
  assert.equal(isLessonReceiptBinding(receipt, repair), true);
  assert.equal(isLessonReceiptBinding(receipt, { ...repair, at: repair.at + 1 }), false);
  assert.equal(isLessonReceiptBinding(receipt, { ...repair, partId: 'downward' }), false);
  assert.equal(isLessonReceiptBinding(receipt, { ...repair, lessonId: 'motion-workout', partId: 'cp1-trigger' }), false);
  assert.equal(isLessonReceiptBinding([receipt], repair), false);
  assert.equal(isLessonReceiptBinding(undefined, repair), false);
  assert.equal(createReceiptBindings().accepts(receipt, repair), false);
  assert.equal(sameReceiptRepair(repair, { ...repair, check: { ...repair.check } }), true);
  assert.equal(sameReceiptRepair(repair, { ...repair, at: repair.at + 1 }), false);
  assert.equal(sameReceiptRepair(repair, undefined), false);
});

test('preparing new optional links retains a short bounded in-memory ledger', () => {
  const ledger = createReceiptBindings();
  const first = ledger.bind(repair);
  let current = first;
  for (let i = 0; i < 12; i++) current = ledger.bind(repair);
  assert.equal(ledger.accepts(first, repair), false);
  assert.equal(ledger.accepts(current, repair), true);
});
