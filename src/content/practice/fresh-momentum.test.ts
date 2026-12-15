import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeFresh } from '../../practice/fresh-player.ts';
import { responseMissCue } from '../../session/measurement.ts';
import { momentumItems } from './fresh-momentum.ts';

const clean = (s: string) => s.replace(/\s/g, ' ');

test('momentum and moments: one illustrated, mixed-format set per finished lesson', () => {
  for (const lesson of ['momentum', 'collisions', 'moments', 'balance']) {
    const set = momentumItems.filter(item => item.lessonId === lesson);
    assert.equal(set.length, 3, lesson);
    assert.deepEqual(new Set(set.map(it => it.screen.kind)), new Set(['choice', 'response']));
    assert.ok(set.some(it => it.visual), lesson);
    for (const item of set) {
      assert.equal(item.skillId, lesson);
      assert.deepEqual(item.prerequisites, [lesson]);
      assert.equal(item.starter, false);
    }
  }
});

// Solve from the readings, independent of the physics helpers that generate the questions.
test('momentum and moments: check every key, reversible sign and targeted second attempt', () => {
  const keys: Record<string, string | [number, string]> = {
    'mv-meter': '−2 kg m/s', // 0.2 kg × (−10 m/s)
    'mv-cancel': [4 * 3 / 2, 'm/s'],
    'mv-rewind': [(2 * 1 - 8) / 2, 'm/s'],
    'collision-catch': [(5 + 3 * 1) / 4, 'm/s'],
    'collision-push': '1 m/s left', // −(2 × 3) / 6
    'collision-edge': 'Left', // +6 − (+9) < 0
    'moment-slide': 'Clockwise', // left: 6 × (2/2); right: 3 × 3
    'moment-crane': [20 * 3, 'N m'],
    'moment-hatch': [12 / (50 / 100), 'N'],
    'balance-stage': [8 * 1.5 / 2, 'N'],
    'balance-clip': 'Only the support force',
    'balance-scales': [10 * 4 / (30 + 10), 'm'],
  };
  assert.deepEqual(momentumItems.map(it => it.id).sort(), Object.keys(keys).sort());
  for (const item of momentumItems) {
    const { id, screen } = item;
    const key = keys[id];
    if (screen.kind === 'choice') {
      assert.deepEqual(screen.options.filter(o => o.correct).map(o => clean(o.label)), [key], id);
      for (const o of screen.options) {
        assert.equal(gradeFresh(item, { choice: o.id }), clean(o.label) === key, id);
        if (!o.correct) assert.ok(o.hint && o.hint !== item.hint, id);
      }
    } else {
      assert.ok(Array.isArray(key), id);
      const [value, unit] = key;
      assert.ok(clean(screen.prompt).includes(unit), id);
      assert.equal(screen.answer.unit, unit, id);
      assert.equal(gradeFresh(item, { value: value + ' ' + unit }), true, id);
      assert.equal(gradeFresh(item, { value: String(value) }), null, id);
      assert.equal(gradeFresh(item, { value: value + ' s' }), null, id);
      const misses = screen.missCues ?? [];
      assert.ok(misses.length >= 2, id);
      assert.equal(new Set(misses.map(x => x.value)).size, misses.length, id);
      for (const { value: wrong, cue } of misses) {
        const input = wrong + ' ' + unit;
        assert.equal(gradeFresh(item, { value: input }), false, id);
        assert.equal(responseMissCue(screen, input), cue, id);
        assert.notEqual(cue, item.hint, id);
      }
    }
  }
});

test('the diagrams show the original readings, never a corrected setting or the hidden load', () => {
  const picture = (id: string) => momentumItems.find(it => it.id === id)?.visual;
  assert.deepEqual(picture('mv-cancel'), {
    kind: 'carts', left: { kg: 4, velocity: 3 }, right: { kg: 2, velocity: -4 }, target: 'zero',
  });
  assert.deepEqual(picture('collision-catch'), {
    kind: 'carts', left: { kg: 1, velocity: 5 }, right: { kg: 3, velocity: 1 },
  });
  assert.deepEqual(picture('moment-slide'), {
    kind: 'balance', left: { force: 6, arm: 2 }, right: { force: 3, arm: 3 }, leftAfter: 1,
  });
  assert.deepEqual(picture('balance-stage'), {
    kind: 'balance', left: { force: 8, arm: 1.5 }, right: { force: null, arm: 2 }, balanced: true,
  });
});
