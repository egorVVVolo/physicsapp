import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeFresh } from '../../practice/fresh-player.ts';
import { responseMissCue } from '../../session/measurement.ts';
import { energyItems } from './fresh-energy.ts';

test('Energy: each lesson has three distinct tasks including a visual and a conceptual check', () => {
  for (const id of ['work', 'ke-gpe', 'conservation', 'power']) {
    const set = energyItems.filter(item => item.skillId === id);
    assert.equal(set.length, 3, id);
    assert.ok(set.every(item => item.lessonId === id && !item.starter), id);
    assert.ok(set.some(item => item.visual), id);
    assert.deepEqual(new Set(set.map(item => item.screen.kind)), new Set(['choice', 'response']), id);
  }
});

test('Energy: an independent calculation, the unit and the clue agree for each marked response', () => {
  const keys: Record<string, string | [number, string]> = {
    'work-tray': 'Lowering the tray',
    'work-brake': [-7 * 4, 'J'],
    'work-angle': [45 / (5 * 0.5), 'N'],
    'stores-race': 'Half B’s speed', // 4vA² = vB²
    'stores-lift': [12 * ((9 - 4) + (7 - 9)), 'J'],
    'stores-mass': [2 * 16 / (25 - 9), 'kg'],
    'budget-rough': 'Lower than the start',
    'budget-sled': [12 + 8 - 5, 'J'],
    'budget-ball': [4 - 5 / 5, 'm'],
    'rate-lift': 'Average useful power',
    'rate-fan': [100 - 100 * 20 / 50, '%'],
    'rate-winch': [2 * (40 * 3), 'W'],
  };
  assert.deepEqual(energyItems.map(item => item.id).sort(), Object.keys(keys).sort());
  for (const item of energyItems) {
    const { id, screen } = item, expected = keys[id];
    if (screen.kind === 'choice') {
      assert.deepEqual(screen.options.filter(o => o.correct).map(o => o.label), [expected], id);
      for (const choice of screen.options) {
        assert.equal(gradeFresh(item, { choice: choice.id }), choice.label === expected, id);
        if (!choice.correct) assert.ok(choice.hint && choice.hint !== item.hint, id);
      }
    } else {
      assert.ok(Array.isArray(expected));
      const [value, unit] = expected;
      assert.equal(screen.answer.unit, unit, id);
      assert.equal(gradeFresh(item, { value: value + ' ' + unit }), true, id);
      assert.equal(gradeFresh(item, { value: String(value) }), null, id);
      assert.ok(screen.missCues && screen.missCues.length >= 2, id);
      for (const { value: miss, cue } of screen.missCues) {
        const entry = miss + ' ' + unit;
        assert.equal(gradeFresh(item, { value: entry }), false, id);
        assert.equal(responseMissCue(screen, entry), cue, id);
      }
    }
  }
});

test('Energy: diagrams, units and worked labels match the stated transfers', () => {
  const diagrams = energyItems.filter(item => item.visual);
  assert.equal(diagrams.length, 4);
  for (const { id, visual, screen } of diagrams) {
    assert.ok(screen.kind === 'response');
    const value = screen.answer.value;
    if (visual?.kind === 'work') {
      assert.equal(visual.distance * visual.force, value);
      continue;
    }
    assert.ok(visual?.kind === 'bars');
    const [a, b, c] = visual.entries.map(entry => entry.value);
    assert.equal(visual.unit, ({ 'stores-lift': 'm', 'budget-sled': 'J', 'rate-fan': 'W' } as Record<string, string>)[id]);
    const reading = id === 'stores-lift' ? (c - a) * 12 : id === 'budget-sled' ? a + b - c : 100 * (a - b) / a;
    assert.equal(reading, value, id);
    assert.ok(visual.result?.includes(String(value)), id);
  }
});
