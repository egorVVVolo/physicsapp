import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../session/streak.ts';
import { bankOf } from './bank.ts';
import { focusTopics } from './focus.ts';
import { emptyMemory, mistakesOf, type Card, type Memory } from './memory.ts';

const T = '2026-12-01';
const card = (s: number, seen: string, last: Card['last'] = 'independent'): Card => ({ s, d: 5, seen, n: 2, lapses: 0, last });
const bank = bankOf(['vectors-signs', 'motion-graphs', 'f-ma']);
const of = (lesson: string) => bank.filter((it) => it.lessonId === lesson);

test('nothing to look at: no cards for a new learner or for answers that were all right and fresh', () => {
  assert.deepEqual(focusTopics(emptyMemory(), bank, T), []);
  const mem: Memory = { v: 1, cards: Object.fromEntries(bank.map((it) => [it.key, card(10, T)])), slips: [] };
  assert.deepEqual(focusTopics(mem, bank, T), []);
});

test('a lesson where two answers needed help gets a card; one such answer is not enough', () => {
  const [a, b] = of('vectors-signs');
  const one: Memory = { v: 1, cards: { [a.key]: card(1, T, 'assisted') }, slips: [] };
  assert.deepEqual(focusTopics(one, bank, T), []);
  const two: Memory = { v: 1, cards: { [a.key]: card(1, T, 'assisted'), [b.key]: card(0.5, T, 'revealed') }, slips: [] };
  const [f] = focusTopics(two, bank, T);
  assert.equal(f.lessonId, 'vectors-signs');
  assert.equal(f.reason, 'You needed help on 2 questions here.');
  assert.deepEqual(f.items.map((i) => i.key).sort(), [a.key, b.key].sort());
});

test('fading comes before help; the repeated mistake comes first; one card per lesson, three at most', () => {
  const old = addDays(T, -60);
  const fading = of('motion-graphs').slice(0, 4);
  const shaky = of('f-ma').slice(0, 2);
  const cards: Record<string, Card> = {};
  for (const it of fading) cards[it.key] = card(10, old);
  for (const it of shaky) cards[it.key] = card(1, T, 'assisted');
  const list = focusTopics({ v: 1, cards, slips: [] }, bank, T);
  assert.deepEqual(list.map((f) => f.lessonId), ['motion-graphs', 'f-ma']);
  assert.equal(list[0].reason, '4 questions here are starting to fade.');
  assert.equal(list[0].items.length, 3);

  const tagged = bank.filter((it) => mistakesOf(it.screen).includes('K-SIGN-CONV'));
  assert.ok(tagged.length > 0, 'the bank has questions about lost signs');
  const slips = [
    { mistake: 'K-SIGN-CONV', key: 'motion-graphs/x', day: addDays(T, -3) },
    { mistake: 'K-SIGN-CONV', key: 'vectors-signs/flip', day: T },
  ];
  const withSpot = focusTopics({ v: 1, cards, slips }, bank, T);
  assert.equal(withSpot[0].lessonId, 'vectors-signs', 'the lesson of the latest slip');
  assert.equal(withSpot[0].reason, 'You lost a sign twice, in 2 lessons.');
  assert.deepEqual(withSpot.map((f) => f.lessonId), ['vectors-signs', 'motion-graphs', 'f-ma']);
  assert.equal(focusTopics({ v: 1, cards, slips }, bank, T, 1).length, 1);
});
