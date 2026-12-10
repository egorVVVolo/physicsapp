import test from 'node:test';
import assert from 'node:assert/strict';
import { bankOf } from './bank.ts';
import { retryCardFor } from './motion-retry-card.ts';
import { motionRefs } from '../content/motion/outline.ts';

test('a Wall miss points to the earned projectile card, not the generic Workout card', () => {
  const earned = new Set(['motion-workout', 'one-clock']);
  for (const outcome of ['assisted', 'revealed'] as const) {
    assert.equal(retryCardFor('motion-workout/runway-clearance', outcome, earned)?.card, 'one-clock');
  }
  assert.equal(retryCardFor('motion-workout/runway-clearance', 'revealed', new Set(['motion-workout'])), undefined);
  assert.equal(retryCardFor('motion-workout/runway-clearance', 'independent', earned), undefined);
  assert.equal(retryCardFor('motion-workout/runway-clearance', undefined, earned), undefined);
});

test('a retry only links to a principle the notebook actually explains', () => {
  const all = new Set(motionRefs.map(x => x.id));
  const card = (key: string) => retryCardFor(key, 'revealed', all)?.card;
  assert.equal(card('distance-direction/recall-crossing'), 'distance-direction');
  assert.equal(card('motion-workout/encoder'), 'velocity-graph');
  assert.equal(card('motion-workout/cp1-raw-g'), 'measuring-g');
  assert.equal(card('motion-workout/cp1-trigger'), undefined); // timing bias is not on the h–t² card
  assert.equal(card('f-ma/lab-a'), undefined);
  assert.equal(card('motion-workout/unknown'), undefined);
  const known = bankOf(all);
  assert.ok(known.filter(it => card(it.key)).length >= 20);
  assert.ok(known.filter(it => card(it.key)).every(it => all.has(card(it.key)!)));
});
