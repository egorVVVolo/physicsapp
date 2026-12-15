import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeFresh } from '../../practice/fresh-player.ts';
import { responseMissCue } from '../../session/measurement.ts';
import { materialsItems } from './fresh-materials.ts';

test('Materials: independently recompute each numerical key and probe misconception feedback', () => {
  const keys: Record<string, [number, string, number]> = {
    'spring-parcel': [(21 - 14) * (6 - 2) / (18 - 14), 'N', 9],
    'spring-chain': [(2 + 3) * 12 / 6, 'cm', 5],
    'young-fibre': [2000 * 50 / 50000, 'mm', 0.002],
    'young-calipers': [30 * 2 ** 2, 'GPa', 60],
    'graph-return': [5 - 2, 'mm', 2],
    'graph-fracture': [250 * 2, 'N', 600],
    'elastic-stretch': [(20 + 40) / 2 * 0.2, 'J', 2],
    'elastic-lost': [0.2 * (10 + 25) - 4, 'J', 7],
  };
  for (const [id, [answer, unit, miss]] of Object.entries(keys)) {
    const item = materialsItems.find(q => q.id === id);
    assert.ok(item?.screen.kind === 'response', id);
    assert.equal(gradeFresh(item, { value: answer + ' ' + unit }), true, id);
    assert.equal(gradeFresh(item, { value: String(answer) }), null, id);
    const wrong = miss + ' ' + unit;
    assert.equal(gradeFresh(item, { value: wrong }), false, id);
    assert.ok(responseMissCue(item.screen, wrong), id);
  }
});

test('Materials: check tension, strain ratio, reversibility and equal energy separately', () => {
  const keys = new Map([
    ['spring-duel', '5 N'], ['young-pads', 'A is twice B'],
    ['graph-pad', 'Elastic but not proportional'], ['elastic-equal', 'A stretches twice as far'],
  ]);
  assert.equal(materialsItems.length, 12);
  for (const [id, expected] of keys) {
    const item = materialsItems.find(q => q.id === id);
    assert.ok(item?.screen.kind === 'choice', id);
    const { options } = item.screen;
    assert.equal(options.filter(o => o.correct).length, 1, id);
    for (const option of options) {
      assert.equal(gradeFresh(item, { choice: option.id }), option.label.replace(/\s/g, ' ') === expected, id);
      if (!option.correct) assert.ok(option.hint && option.hint !== item.hint, id);
    }
  }
});

test('Materials: on the graph, unload from the peak; shade only the loading work', () => {
  const strip = materialsItems.find(q => q.id === 'graph-return')?.visual;
  const strap = materialsItems.find(q => q.id === 'elastic-lost')?.visual;
  assert.ok(strip?.kind === 'extension' && strap?.kind === 'extension');
  assert.deepEqual(strip.points.slice(-2), [[5, 12], [2, 0]]);
  assert.equal(strip.unit, 'mm');
  assert.ok(!strip.shade);
  assert.deepEqual(strap.points, [[0, 0], [0.2, 20], [0.4, 30]]);
  assert.equal(strap.unit, 'm');
  assert.ok(strap.shade);
});

test('Materials: stress readings stay with their MPa and GPa units on narrow screens', () => {
  for (const { id, hint, screen } of materialsItems) {
    assert.doesNotMatch([screen.prompt, screen.why, hint].join(' '), /\d [MG]Pa\b/, id);
  }
});
