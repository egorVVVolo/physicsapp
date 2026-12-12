import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepingBalance } from '../content/keeping-balance.ts';
import { examFigure, revealed } from './reveal.ts';

const card = keepingBalance.skillCheck.find(s => s.id === 'trestles');
const painter = keepingBalance.story.find(s => s.id === 'painter');
assert.ok(card?.kind === 'examCard' && card.fig?.kind === 'beam');
assert.ok(painter?.kind === 'build' && painter.fig?.kind === 'beam');
const figure = card.fig;

test('only the right reaction is known in trestles b, including after a restored first answer', () => {
  const key = 'balance/trestles';
  assert.equal(examFigure(figure, key, 'a', false), figure);
  assert.deepEqual(examFigure(figure, key, 'b', false), { ...figure, pushes: { known: [1], asked: 0 } });
  assert.deepEqual(examFigure(figure, key, 'b', true), { ...figure, answer: 'shown', pushes: { known: [0, 1] } });
  assert.deepEqual(figure.pushes, { known: [], asked: 1 });
  assert.equal(figure.answer, 'afterCheck');
});

test('same shapes on other cards and the separate painter check keep their own reveal boundary', () => {
  for (const key of [undefined, 'balance/painter', 'other/trestles', 'balance/trestles|salt']) {
    assert.equal(examFigure(figure, key, 'b', false), figure);
    assert.deepEqual(examFigure(figure, key, 'b', true), revealed(figure));
  }
  assert.ok(painter?.kind === 'build' && painter.fig?.kind === 'beam');
  const solved = revealed(painter.fig);
  assert.ok(solved.kind === 'beam');
  assert.deepEqual(solved.pushes, { known: [], asked: 1 });
});
