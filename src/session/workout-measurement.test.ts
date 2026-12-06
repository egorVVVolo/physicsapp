import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeWorkoutReadings, readWorkoutDraft, workoutReading } from './workout-measurement.ts';

test('independent marks for matching speeds and meeting again, with inclusive tolerance', () => {
  assert.deepEqual(gradeWorkoutReadings({ speedTime: '3,10 s', positionTime: '5.90 s' }), {
    speedTime: true, positionTime: true, marks: 2,
  });
  assert.deepEqual(gradeWorkoutReadings({ speedTime: '3.101', positionTime: '6.1' }), {
    speedTime: false, positionTime: true, marks: 1,
  });
  assert.deepEqual(gradeWorkoutReadings({ speedTime: '3', positionTime: '0' }), {
    speedTime: true, positionTime: false, marks: 1,
  });
  assert.deepEqual(gradeWorkoutReadings({ speedTime: '6', positionTime: '3' }), {
    speedTime: false, positionTime: false, marks: 0,
  });
});

test('parser accepts a decimal comma and an optional seconds suffix, not other units or formulas', () => {
  assert.equal(workoutReading(' 6,00 s '), 6);
  assert.equal(workoutReading('+.5s'), 0.5);
  for (const bad of ['', '-3', '3 min', '24 m', '4 + 2', 'NaN']) assert.equal(workoutReading(bad), undefined);
});

test('draft recovery preserves only the two expected string readings', () => {
  assert.deepEqual(readWorkoutDraft('{"speedTime":"2,9","positionTime":" 6 "}'), { speedTime: '2,9', positionTime: ' 6 ' });
  for (const saved of ['{', 'null', '[]', '{"speedTime":3,"positionTime":"6"}', '{"time":"3","range":"6"}', undefined]) {
    assert.deepEqual(readWorkoutDraft(saved), { speedTime: '', positionTime: '' });
  }
});
