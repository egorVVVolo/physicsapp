import assert from 'node:assert/strict';
import test from 'node:test';
import { routePlot, positionPlot } from './fresh-plot.ts';
import type { FreshVisual } from './fresh-visual.ts';

test('route reverses its ruler, not the signs of the supplied coordinates', () => {
  const visual = { kind: 'route', positions: [6, -4, 2], positive: 'left' } as const;
  const question = routePlot(visual, false);
  const [start, turn, finish] = question.marks;
  assert.ok(start < finish && finish < turn);
  assert.equal((finish - start) / (turn - start), 4 / 10);
  assert.match(question.description, /positive.*left/i);
  assert.match(question.description, /start.*6 metres.*turn.*minus 4 metres.*finish.*2 metres/i);
  assert.doesNotMatch(question.description, /displacement|10 metres/i);
  assert.equal(question.evidence, undefined);
  const why = routePlot(visual, true);
  assert.deepEqual(why.marks, question.marks);
  assert.deepEqual(why.evidence, { first: -10, second: 6, change: -4 });
  assert.match(why.description, /displacement.*minus 4 metres/i);
});

test('returning to the same point gives one horizontal coordinate, two legs and zero net change', () => {
  const plot = routePlot({ kind: 'route', positions: [2, 8, 2], positive: 'right' }, true);
  assert.equal(plot.marks[0], plot.marks[2]);
  assert.ok(plot.marks[1] > plot.marks[0]);
  assert.deepEqual(plot.evidence, { first: 6, second: -6, change: 0 });
});

test('a below-zero position graph retains the zero line and a uniform metre scale', () => {
  const plot = positionPlot({ kind: 'position', points: [[0, -8], [3, -2]] }, false);
  assert.ok(plot.y(0) < plot.y(-2) && plot.y(-2) < plot.y(-8));
  assert.equal(plot.y(-8) - plot.y(-2), 3 * (plot.y(-2) - plot.y(0)));
  for (const value of [-8, -2, 0]) assert.ok(plot.positions.includes(value));
  assert.match(plot.description, /0 seconds.*minus 8 metres.*3 seconds.*minus 2 metres/);
  assert.doesNotMatch(plot.description, /change|velocity|rise|per second/);
  assert.equal(plot.evidence, undefined);
});

test('a supplied tangent touches the smooth curve; only the worked layer gives changes', () => {
  const visual: FreshVisual = { kind: 'position', points: [[0, 9], [1, 4], [2, 1], [3, 0], [4, 1]], focus: 1, tangent: [[0, 8], [2, 0]] };
  const question = positionPlot(visual, false);
  assert.ok(question.control);
  const [t, x] = question.control;
  for (const [time, position] of visual.points) {
    const u = time / 4;
    assert.equal(2 * (1 - u) * u * t + u * u * 4, time);
    assert.equal((1 - u) ** 2 * 9 + 2 * (1 - u) * u * x + u * u, position);
  }
  assert.deepEqual(question.focus, [1, 4]);
  assert.match(question.description, /tangent.*0 seconds.*8 metres.*2 seconds.*0 metres/i);
  assert.doesNotMatch(question.description, /change|per second|rise|minus 4/);
  assert.equal(question.evidence, undefined);
  const why = positionPlot(visual, true);
  assert.deepEqual(why.evidence, { from: [0, 8], to: [2, 0], dx: -8, dt: 2 });
  assert.match(why.description, /minus 8 metres.*2 seconds/);
});

test('the marked time uses the local line even at a crossing or between two samples', () => {
  const crossing = positionPlot({ kind: 'position', points: [[0, -4], [2, 0], [4, 4], [6, 0]], focus: 2 }, true);
  assert.deepEqual(crossing.focus, [2, 0]);
  assert.deepEqual(crossing.evidence, { from: [0, -4], to: [4, 4], dx: 8, dt: 4 });
  const flat = positionPlot({ kind: 'position', points: [[0, 5], [2, 5], [4, -3]], focus: 1 }, true);
  assert.deepEqual(flat.focus, [1, 5]);
  assert.deepEqual(flat.evidence, { from: [0, 5], to: [2, 5], dx: 0, dt: 2 });
});

test('a whole-journey read uses both endpoints, not just the final segment', () => {
  const plot = positionPlot({ kind: 'position', points: [[0, -4], [2, 2], [6, -1]] }, true);
  assert.deepEqual(plot.evidence, { from: [0, -4], to: [6, -1], dx: 3, dt: 6 });
  assert.equal(plot.x(6) - plot.x(2), 2 * (plot.x(2) - plot.x(0)));
});

test('moving the origin only relabels the worked view; the geometry and net change stay put', () => {
  const visual = { kind: 'route', positions: [-3, 6, 1], positive: 'right', originAtTurn: true } as const;
  const before = routePlot(visual, false), why = routePlot(visual, true);
  assert.deepEqual(before.readings, [-3, 6, 1]);
  assert.deepEqual(why.readings, [-9, 0, -5]);
  assert.deepEqual(before.marks, why.marks);
  assert.equal(why.evidence?.change, 4);
  assert.doesNotMatch(before.description, /minus 9|minus 5|Displacement/);
  assert.match(why.description, /minus 9 metres.*0 metres.*minus 5 metres.*4 metres/);
});

test('the plotted tangent has the same slope as the curve at the marked instant', () => {
  const visual: FreshVisual = { kind: 'position', points: [[0, 9], [1, 4], [2, 1], [3, 0], [4, 1]], focus: 1, tangent: [[0, 8], [2, 0]] };
  const { control, evidence } = positionPlot(visual, true);
  assert.ok(control && evidence);
  const u = 1 / 4;
  const slopeAtOne = (2 * (1 - u) * (control[1] - 9) + 2 * u * (1 - control[1])) / 4;
  assert.equal(slopeAtOne, -4);
  assert.equal(evidence.dx / evidence.dt, slopeAtOne);
});

test('the finishing tick one metre below zero has its own vertical label space', () => {
  const plot = positionPlot({ kind: 'position', points: [[0, -4], [2, 2], [6, -1]] }, false);
  assert.ok(plot.positions.includes(-1) && plot.positions.includes(0));
  for (const a of plot.positions) for (const b of plot.positions) {
    if (a !== b) assert.ok(Math.abs(plot.y(a) - plot.y(b)) >= 24);
  }
});
