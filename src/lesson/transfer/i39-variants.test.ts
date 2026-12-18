import assert from 'node:assert/strict';
import test from 'node:test';
import { checkForLessonPart, exampleById } from './index.ts';
import { secondLookVariant } from './i39-variants.ts';

const signed = (n: number) => n >= 0 ? '+' + n : '−' + -n;
const cases = [
  ['another-seat/camera-speed', 'camera', (3 - -4) + ' m/s east'],
  ['velocity-graph/greenhouse-cart.gradient', 'gradient', signed((8 - -4) / (5 - 1)) + ' m/s²'],
  ['average-speed/photo-speed-si', 'five-photos', (18 - 6) / ((4 - 1) * 1) + ' m/s'],
  ['normal-reaction/passenger.b', 'lift', 20 * (10 + 3) + ' N'],
  ['momentum/tennis', 'left-rebound', signed(2 * (-1 - 5)) + ' kg m/s'],
  ['work/stairs.b', 'work', signed(-40 * 2 + 0 * 3) + ' J'],
  ['density-upthrust/ice.a', 'float', 6 / 1.2 + ' litres'],
  ['hooke/pair-error', 'spring-readings', (7 - 3) / ((14 - 9) / 100) + ' N/m'],
] as const;

for (const [part, originalId, expectedAnswer] of cases) {
  test('an independent example on the same skill: ' + part, () => {
    const original = checkForLessonPart(part);
    assert.ok(original);
    assert.equal(original.id, originalId);
    const variant = secondLookVariant(original);
    assert.ok(variant);
    assert.equal(variant.id, originalId + '-recheck');
    assert.equal(variant.options.length, 3);
    assert.equal(new Set(variant.options).size, 3);
    assert.equal(variant.options[variant.correct], expectedAnswer);
    assert.notEqual(variant.prompt, original.prompt);
    assert.ok(variant.prompt.length <= 92, 'Keep the compact setup in one prompt group');
    assert.notEqual(variant.hint, original.hint);
    assert.notEqual(variant.why, original.why);
    assert.notEqual(variant.correct, original.correct);
    assert.notEqual(variant.options[variant.correct], original.options[original.correct]);
    assert.deepEqual(variant.sources, original.sources);
    assert.notEqual(variant.sources, original.sources);
    // A public bookmark cannot open a variant and claim a repair.
    assert.equal(exampleById(variant.id), undefined);
  });
}

test('no novel question is promised when no variant has been authored', () => {
  const original = checkForLessonPart('another-seat/overtake');
  assert.ok(original);
  assert.equal(secondLookVariant(original), undefined);
  assert.equal(secondLookVariant({ ...original, id: '__proto__' }), undefined);
});
