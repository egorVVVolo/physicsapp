import test from 'node:test';
import assert from 'node:assert/strict';
import { beamPivot, extensionPlot, physicsReadout, scaledPair } from './fresh-physics.ts';
import type { PhysicsVisual } from './fresh-visual.ts';

test('arrow lengths use a single scale; zero is still, not a short arrow', () => {
  assert.deepEqual(scaledPair(36, 9, 60), [60, 15]);
  assert.deepEqual(scaledPair(5, 1, 100), [100, 20]);
  assert.deepEqual(scaledPair(0, 0, 110), [0, 0]);
  assert.deepEqual(scaledPair(0, 7, 56), [0, 56]);
  assert.deepEqual(scaledPair(5, null, 50), [50, 50], 'an unknown length must not give away its magnitude');
  assert.equal(beamPivot(2, 3), 38 + 224 * 2 / 5);
});

test('both the written and the spoken solution wait until a correct answer or explicit reveal', () => {
  const cases: [PhysicsVisual, string][] = [
    [{ kind: 'forces', axis: 'horizontal', negative: 9, positive: 13, shape: 'ring' }, 'Net: 4 N right'],
    [{ kind: 'forces', axis: 'vertical', negative: 36, positive: 9 }, 'Net: 27 N down'],
    [{ kind: 'forces', axis: 'vertical', negative: 36, positive: 9, result: 'Drag must reach 36 N' }, 'Drag must reach 36 N'],
    [{ kind: 'forces', axis: 'vertical', negative: 80, positive: 80 }, 'Net: 0 N'],
    [{ kind: 'work', force: -5, distance: 3 }, 'Work: −15 J'],
    [{ kind: 'carts', left: { kg: 3, velocity: 2 }, right: { kg: 1, velocity: -4 } }, 'Initial p: +6, −4 kg m/s'],
    [{ kind: 'balance', left: { force: 6, arm: 2 }, right: { force: 3, arm: 3 } }, 'Initially: 12 vs 9 N m'],
    [{ kind: 'balance', left: { force: 8, arm: 1.5 }, right: { force: null, arm: 2 }, balanced: true }, '12 N m each'],
    [{ kind: 'bars', unit: 'mm', entries: [{ label: 'A', value: 1 }, { label: 'B', value: 4 }], result: 'B: twice the strain' }, 'B: twice the strain'],
    [{ kind: 'fall', gap: 6, times: [2, 5, 8] }, '6 cm every 3 s'],
    [{ kind: 'cylinder', before: 40, after: 70 }, 'Rise: 30 cm³'],
    [{ kind: 'extension', unit: 'm', points: [[0, 0], [0.2, 20], [0.4, 30]], shade: true, result: '7 J' }, '7 J'],
  ];
  for (const [v, evidence] of cases) {
    const ask = physicsReadout(v, false), why = physicsReadout(v, true);
    assert.equal(ask.evidence, undefined, v.kind);
    assert.ok(!ask.description.includes(evidence), v.kind);
    assert.equal(why.evidence, evidence, v.kind);
    assert.ok(why.description.startsWith(ask.description) && why.description.length > ask.description.length, v.kind);
  }
});

test('reading an unknown balancing force does not disclose its value, even in alt text', () => {
  const v: PhysicsVisual = { kind: 'balance', left: { force: 8, arm: 1.5 }, right: { force: null, arm: 2 }, balanced: true };
  const ask = physicsReadout(v, false), why = physicsReadout(v, true);
  assert.match(ask.description, /unknown/);
  assert.doesNotMatch(ask.description, /6 N|12 N/);
  assert.equal(ask.balancingForce, undefined);
  assert.equal(why.balancingForce, 6);
  assert.match(why.description, /6 N/);
});

test('the force graph preserves readings, axis scales and chronological unloading', () => {
  const v: PhysicsVisual = { kind: 'extension', unit: 'mm', points: [[0, 0], [2, 8], [5, 12], [2, 0]], result: '3 mm recovered' };
  const { x, y, xs, ys, segments } = extensionPlot(v);
  assert.deepEqual(xs, [0, 2, 5]);
  assert.deepEqual(ys, [0, 8, 12]);
  assert.ok(Math.abs((x(2) - x(0)) / (x(5) - x(0)) - 0.4) < 1e-8);
  assert.ok(Math.abs((y(8) - y(0)) / (y(12) - y(0)) - 2 / 3) < 1e-8);
  assert.deepEqual(segments.map(s => s.unloading), [false, false, true]);
  assert.match(physicsReadout(v, false).description, /unload.*2 mm.*0 N/i);
  assert.doesNotMatch(physicsReadout(v, false).description, /recovered/);
});

test('worked diagrams show the target speed and shorter lever arm, not unrelated initial results', () => {
  const carts: PhysicsVisual = { kind: 'carts', left: { kg: 4, velocity: 3 }, right: { kg: 2, velocity: -4 }, target: 'zero' };
  const beam: PhysicsVisual = { kind: 'balance', left: { force: 6, arm: 2 }, right: { force: 3, arm: 3 }, leftAfter: 1 };
  assert.equal(physicsReadout(carts, false).targetVelocity, undefined);
  assert.equal(physicsReadout(carts, true).targetVelocity, -6);
  assert.equal(physicsReadout(carts, true).evidence, 'Target: +12, −12 kg m/s');
  assert.match(physicsReadout(carts, true).description, /6 m\/s left/);
  assert.equal(physicsReadout(beam, false).newArm, undefined);
  assert.equal(physicsReadout(beam, true).newArm, 1);
  assert.equal(physicsReadout(beam, true).evidence, 'Now: 6 vs 9 N m');
  assert.match(physicsReadout(beam, true).description, /1 m from the pivot/);
});
