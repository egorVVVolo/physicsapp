import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { checkMeasurement, hasMissingOrDifferentUnit, readMeasurement, sameMeasurement } from './measurement.ts';
test('numbers need the requested physical unit and accept equivalent notation', () => {
  const target={value:-4.905,tolerance:.051,unit:'m/s²'};
  for(const s of ['−4.9 m/s²','-4,9 m s^-2','-4.90 m/s^2'])assert.ok(checkMeasurement(s,target));
  for(const s of ['-4.9','-4.9 m/s','-4.9 km/s²','junk -4.9 m/s²','-4.9 m/s² extra'])assert.ok(!checkMeasurement(s,target));
});

test('the unit cue is format-only and accepts the same supported equivalents', () => {
  for (const input of ['4.9', '9e1', '−2 m/s', '−5 km/s²']) assert.ok(hasMissingOrDifferentUnit(input, 'm/s²'));
  for (const input of ['4.9 m/s²', '-67,0ms⁻²', '87 m s^-2', 'not a number', '']) assert.ok(!hasMissingOrDifferentUnit(input, 'm/s²'));
});

test('draft validation recognises entries without revealing any part of the target', () => {
  for (const raw of ['', ' ', '−', 'm/s', 'five', '1e-', '1e500 m/s', '7.8.9 m', '3,4,5', '12/3', '4 + 8', '2×3', '2 3 m']) {
    assert.equal(readMeasurement(raw), undefined, raw);
  }
  // Missing and incorrect units remain graded errors in a lesson.
  assert.deepEqual(readMeasurement('7'), { value: 7, unit: '' });
  assert.deepEqual(readMeasurement('-7 km/s'), { value: -7, unit: 'km/s' });
  assert.deepEqual(readMeasurement('−.49e1 m s⁻²'), { value: -4.9, unit: 'm/s2' });
  assert.deepEqual(readMeasurement('80 %'), { value: 80, unit: '%' });
  assert.deepEqual(readMeasurement('0.2 GPa'), { value: .2, unit: 'GPa' });
});

test('all displayed numerical units can be submitted as written', () => {
  const units = new Set(['µN', 'μN', 'kg m⁻³', 'cm³', 'kg m s⁻¹', 'm s^-2', '%', 'GPa', 's']);
  for (const lesson of Object.values(lessons)) {
    for (const screen of [...lesson.story, ...lesson.skillCheck]) {
      if (screen.kind === 'response' && 'unit' in screen.answer) units.add(screen.answer.unit);
    }
  }
  for (const unit of units) {
    const raw = '7 ' + unit;
    assert.ok(readMeasurement(raw), raw);
    assert.ok(checkMeasurement(raw, { value: 7, unit, tolerance: 0 }), raw);
  }
});

test('retry requires a new measurement, including revisions to the unit', () => {
  for (const raw of ['−4.90 m/s²', '-4,900m s^-2', '-49e-1 m/s^2']) {
    assert.ok(sameMeasurement(raw, '-4.9 m/s²'), raw);
  }
  assert.ok(!sameMeasurement('7 m/s', '−7 m/s'));
  assert.ok(!sameMeasurement('7 m/s', '7 m'));
  assert.ok(!sameMeasurement('7 m/s', '7'));
  assert.ok(!sameMeasurement('7 MN', '7 mN'));
});
