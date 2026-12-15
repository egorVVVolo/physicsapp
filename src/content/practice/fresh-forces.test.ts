import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeFresh } from '../../practice/fresh-player.ts';
import { responseMissCue } from '../../session/measurement.ts';
import { forcesItems } from './fresh-forces.ts';

test('Forces: each lesson unlocks one coherent set with its own force diagram', () => {
  for (const id of ['free-body', 'f-ma', 'normal-reaction', 'terminal-velocity']) {
    const set = forcesItems.filter(item => item.skillId === id);
    assert.equal(set.length, 3, id);
    assert.ok(set.every(item => item.lessonId === id && !item.starter), id);
    assert.ok(set.some(item => item.visual?.kind === 'forces'), id);
    assert.deepEqual(new Set(set.map(item => item.screen.kind)), new Set(['choice', 'response']), id);
  }
});

test('Forces: verify directions, boundaries and each specific wrong-answer clue', () => {
  const keys: Record<string, string | [number, string]> = {
    'body-wall': 'Up the wall',
    'body-ring': [13 - 9, 'N'],
    'body-tray': 'Mug on tray',
    'mass-race': 'Cart B', // aB/aA = 3/2
    'mass-glider': [(10 - 4) / 2, 'm/s²'],
    'mass-supply': [4 * (6 / 4 - 1), 'kg'],
    'normal-gym': 'Accelerate up',
    'normal-parcel': [35 / 5 - 10, 'm/s²'],
    'normal-cat': [3 * (10 + 2), 'N'],
    'drag-ballast': 'Slows as it falls',
    'drag-pod': [3 * Math.sqrt(36 / 9), 'm/s'],
    'drag-tunnel': [15 - 12, 'm/s'],
  };
  assert.deepEqual(forcesItems.map(item => item.id).sort(), Object.keys(keys).sort());
  for (const item of forcesItems) {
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

test('Forces: the values actually drawn support the numerical answer', () => {
  const diagrams = forcesItems.filter(item => item.visual?.kind === 'forces');
  assert.equal(diagrams.length, 4);
  for (const { id, visual, screen } of diagrams) {
    assert.ok(visual?.kind === 'forces' && visual.positive !== null && visual.negative !== null && screen.kind === 'response');
    const net = visual.positive - visual.negative;
    const value = screen.answer.value;
    if (id === 'body-ring') {
      assert.equal(visual.axis, 'horizontal');
      assert.equal(net - value, 0);
    } else if (id === 'drag-pod') {
      assert.equal(visual.axis, 'vertical');
      assert.equal(visual.positive * (value / 3) ** 2, visual.negative);
    } else {
      assert.equal(visual.axis, id === 'mass-glider' ? 'horizontal' : 'vertical');
      assert.equal(visual.kg! * value, net, id);
    }
  }
});
