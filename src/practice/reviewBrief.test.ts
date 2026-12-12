import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bankOf } from './bank.ts';
import { emptyMemory, pickReview, type Card, type Memory } from './memory.ts';
import { questions, reviewBrief, reviewLine } from './reviewBrief.ts';

const today = '2026-12-06';
const bank = bankOf(['average-speed', 'distance-direction', 'position-graph']);
const card = (seen: string, n = 2): Card => ({ s: 14, d: 5, n, seen, lapses: 0, last: 'independent' });
const mem = (cards: Card[]): Memory => ({
  ...emptyMemory(),
  cards: Object.fromEntries(cards.map((c, i) => [bank[i].key, c])),
});

test('with no finished-question bank there is nothing to review', () => {
  assert.deepEqual(reviewBrief(mem([card('2025-01-01')]), [], today), {
    kind: 'empty', due: 0, setSize: 0, dueInSet: 0, topics: [], next: null,
  });
  assert.equal(questions(1), '1 question');
  assert.equal(questions(5), '5 questions');
});

test('finished lessons without recorded dates offer extra practice, not a due review', () => {
  const result = reviewBrief(emptyMemory(), bank, today);
  assert.equal(result.kind, 'optional');
  assert.equal(result.due, 0);
  assert.equal(result.setSize, 5);
  assert.equal(result.dueInSet, 0);
  assert.deepEqual(result.topics, ['Reading a position graph', 'Distance, displacement and direction']);
  assert.equal(result.next, null);
});

test('counts the whole backlog rather than calling the first five all due', () => {
  const memory = mem(bank.map(() => card('2025-01-01')));
  const result = reviewBrief(memory, bank, today);
  assert.ok(bank.length > 5);
  assert.equal(result.kind, 'scheduled');
  assert.equal(result.due, bank.length);
  assert.equal(result.setSize, pickReview(memory, bank, today).length);
  assert.equal(result.dueInSet, 5);
  assert.equal(result.next, null);
});

test('distinguishes mixed due and extra questions from later scheduled questions', () => {
  const result = reviewBrief(mem([card('2025-01-01'), card(today)]), bank, today);
  assert.equal(result.kind, 'scheduled');
  assert.equal(result.due, 1);
  assert.equal(result.dueInSet, 1);
  assert.equal(result.setSize, 5);
  assert.match(result.next ?? '', /1 question$/);
});

test('a current practice history with nothing currently ready names the future window', () => {
  const result = reviewBrief(mem(bank.map(() => card(today))), bank, today);
  assert.equal(result.kind, 'caught-up');
  assert.equal(result.due, 0);
  assert.equal(result.setSize, 0);
  assert.deepEqual(result.topics, []);
  assert.match(result.next ?? '', new RegExp(`\\b${bank.length} questions$`));
});

test('the library describes the playable set without hiding the wider backlog or inventing a next review', () => {
  assert.equal(reviewLine(reviewBrief(emptyMemory(), [], today)), 'Finish a lesson first');
  assert.equal(reviewLine(reviewBrief(emptyMemory(), bank.slice(0, 1), today)), '1 question from your lessons');
  const overdue = reviewBrief(mem(bank.map(() => card('2025-01-01'))), bank, today);
  assert.equal(reviewLine(overdue), `5 questions · ${bank.length} due in total`);
  const caughtUp = reviewBrief(mem(bank.map(() => card(today))), bank, today);
  assert.equal(reviewLine(caughtUp), `Next review: ${caughtUp.next}`);
});
