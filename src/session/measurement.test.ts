import test from 'node:test';
import assert from 'node:assert/strict';
import { checkMeasurement, hasMissingOrDifferentUnit } from './measurement.ts';
test('numbers need the requested physical unit and accept equivalent notation', () => {
  const target={value:-4.905,tolerance:.051,unit:'m/s²'};
  for(const s of ['−4.9 m/s²','-4,9 m s^-2','-4.90 m/s^2'])assert.ok(checkMeasurement(s,target));
  for(const s of ['-4.9','-4.9 m/s','-4.9 km/s²','junk -4.9 m/s²','-4.9 m/s² extra'])assert.ok(!checkMeasurement(s,target));
});

test('the unit cue is format-only and accepts the same supported equivalents', () => {
  for (const input of ['4.9', '9e1', '−2 m/s', '−5 km/s²']) assert.ok(hasMissingOrDifferentUnit(input, 'm/s²'));
  for (const input of ['4.9 m/s²', '-67,0ms⁻²', '87 m s^-2', 'not a number', '']) assert.ok(!hasMissingOrDifferentUnit(input, 'm/s²'));
});
