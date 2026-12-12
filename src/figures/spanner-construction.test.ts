import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { SpannerFig } from '../content/types.ts';
import { construction, pullLabels } from './spanner-construction.ts';

const nut: [number, number] = [58, 164];
const priya = { who: 'PRIYA', angle: 30, r: 0.30 } as const;
const figure: SpannerFig = { kind: 'spanner', length: 0.3, F: 40, pulls: [priya], perp: 'shown' };

test('on every step the arm touches the actual line of action and meets it at 90°', () => {
  for (let angle = 0; angle <= 90; angle += 5) {
    const { hand, foot, dir, right } = construction(nut, 780, { ...priya, angle });
    const [dx, dy] = [foot[0] - nut[0], foot[1] - nut[1]];
    assert.ok(Math.abs((hand[0] - foot[0]) * dir[1] - (hand[1] - foot[1]) * dir[0]) < 1e-8);
    assert.ok(Math.abs(dx * dir[0] + dy * dir[1]) < 1e-8);
    assert.ok(Math.abs(Math.hypot(dx, dy) - 234 * Math.sin(angle * Math.PI / 180)) < 1e-8);
    assert.equal(right, angle === 90);
    if (angle === 85) assert.ok(foot[1] < hand[1] - 20);
  }
});

test('the 5° and 85° readings remain distinct from 0° and 90°; a 30° demo does not solve the question', () => {
  for (const [angle, x] of [[0, 'x = 0 cm'], [5, 'x ≈ 2.6 cm'], [30, 'x = 15 cm'], [85, 'x ≈ 29.9 cm'], [90, 'x = 30 cm']] as const) {
    const labels = pullLabels(figure, { ...priya, angle }, true);
    assert.equal(labels.x, x);
    assert.equal(labels.moment, undefined);
  }
  assert.equal(pullLabels(figure, priya, false).x, 'x');
  const hidden = pullLabels({ ...figure, perp: 'afterCheck', moment: 'afterCheck' }, priya, false);
  assert.equal(hidden.x, undefined);
  assert.equal(hidden.moment, 'M = ?');
  assert.doesNotMatch(hidden.description, /15 cm|6\.0 N/);
  const known = pullLabels({ ...figure, moment: 'shown' }, priya, false);
  assert.equal(known.x, 'x = 15 cm');
  assert.equal(known.moment, 'M = 6.0 N m');
});
