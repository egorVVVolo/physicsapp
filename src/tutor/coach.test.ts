import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCue } from './coach.ts';

const intents = ['stuck', 'why'] as const;
const stages = ['unchecked', 'incorrect', 'correct'] as const;

// A guided attempt may prompt a drawing but must never become an answer key.
test('unchecked and retry routes do not supply a sign, equation, or gate speed', () => {
  for (const stage of ['unchecked', 'incorrect'] as const) {
    for (const intent of intents) {
      const { title, body } = makeCue(intent, 'braking', stage);
      assert.doesNotMatch(`${title} ${body}`, /\d|√|²|a\s*=|negative acceleration|acceleration is negative/i);
      assert.match(body, /\?/);
    }
  }
  assert.deepEqual(makeCue('why', 'braking'), makeCue('why', 'braking', 'unchecked'));
});

test('a correct result can lead to a conceptual explanation rather than another calculation', () => {
  const { body } = makeCue('why', 'braking', 'correct');
  assert.match(body, /reverse|flip|reversed/i);
  assert.match(body, /sign/i);
  assert.match(body, /speed|slow/i);
  assert.notDeepEqual(makeCue('why', 'braking', 'correct'), makeCue('why', 'braking', 'unchecked'));
});

test('homework guidance is independent of the cart grade and does not invent an assessment', () => {
  for (const stage of stages) {
    for (const intent of intents) {
      const result = makeCue(intent, 'homework', stage);
      assert.deepEqual(result, makeCue(intent, 'homework'));
      assert.doesNotMatch(result.body, /cart|gate|you (?:got|missed|forgot|used)|your (?:error|mistake)/i);
    }
  }
  assert.notDeepEqual(makeCue('stuck', 'homework'), makeCue('why', 'homework'));
});
