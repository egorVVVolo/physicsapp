import assert from 'node:assert/strict';
import test from 'node:test';
import { gaugeRun } from './micrometer.ts';

test('closed jaws give the signed zero error, not a correction to add', () => {
  const a = gaugeRun('A'), b = gaugeRun('B');
  assert.deepEqual([a.reading, a.zero, a.corrected], [0.62, 0.02, 0.60]);
  assert.deepEqual([b.reading, b.zero, b.corrected], [0.38, -0.02, 0.40]);
  for (const run of [a, b]) {
    assert.ok(Math.abs((run.corrected + run.zero) - run.reading) < 1e-12);
    assert.equal(new Set(run.options).size, 3);
    assert.deepEqual([...run.options].sort(), run.options);
    assert.ok(run.options.includes(run.corrected) && run.options.includes(run.reading));
  }
});

test('same gradient and gauge length: the inverse-square change reverses on the second wire', () => {
  for (const [id, k, rawRadius, radius, before, after] of [
    ['A', 37_700, 0.00031, 0.00030, 187, 200],
    ['B', 5_800, 0.00019, 0.00020, 77, 69],
  ] as const) {
    const run = gaugeRun(id);
    assert.equal(run.length, 1.50);
    assert.equal(run.gradient * 1000, k);
    for (const [sample, r, nearest] of [[run.raw, rawRadius, before], [run.fixed, radius, after]] as const) {
      // Check independently with a 1 mm elastic extension, stress / strain.
      const stressPa = k * 0.001 / (Math.PI * r ** 2);
      const strain = 0.001 / 1.5;
      assert.ok(Math.abs(sample.gpa - stressPa / strain / 1e9) < 1e-10);
      assert.ok(Math.abs(sample.area - Math.PI * r ** 2 * 1e6) < 1e-12);
      assert.equal(Math.round(sample.gpa), nearest);
    }
    assert.ok(Math.abs((run.fixed.gpa / run.raw.gpa) - (rawRadius / radius) ** 2) < 1e-12);
    assert.equal(run.fixed.gpa > run.raw.gpa, id === 'A');
  }
});
