import assert from 'node:assert/strict';
import test from 'node:test';
import { examTangent, gradeTangentExam, practiceAverage, practiceTangent, practiceTimes, tangentPosition, tangentReading } from './position-tangent.ts';

test('the secant distractor is a valid interval average, distinct from the velocity at the marked instant', () => {
  assert.deepEqual(practiceTimes.map(practiceTangent.position), [15, 3]);
  assert.equal(practiceAverage, -4);
  const [a, b] = practiceTimes;
  assert.equal((tangentPosition(practiceTangent, b) - tangentPosition(practiceTangent, a)) / (b - a), -3);
  assert.equal(new Set([practiceAverage, practiceTangent.slope, -practiceTangent.slope]).size, 3);
});

test('the worked readings lie on the tangent rather than the position curve', () => {
  assert.equal(practiceTangent.position(2), 5);
  assert.equal(tangentPosition(practiceTangent, 0), 11);
  assert.equal(tangentPosition(practiceTangent, 3), 2);
  assert.equal(practiceTangent.slope, -3);
  assert.equal(practiceTangent.position(0), 15);
  assert.equal(practiceTangent.position(3), 3);
  assert.equal(examTangent.position(4), 8);
  assert.equal(tangentPosition(examTangent, 2), 0);
  assert.equal(tangentPosition(examTangent, 6), 16);
});

test('the exam awards independent construction and velocity marks at both inclusive limits', () => {
  assert.deepEqual(gradeTangentExam(3.5, '4,5'), { line: true, velocity: true, marks: 2 });
  assert.deepEqual(gradeTangentExam(4.5, '+3.5'), { line: true, velocity: true, marks: 2 });
  assert.deepEqual(gradeTangentExam(3.49, '4'), { line: false, velocity: true, marks: 1 });
  assert.deepEqual(gradeTangentExam(4, '4.51'), { line: true, velocity: false, marks: 1 });
  assert.deepEqual(gradeTangentExam(6, '0x4'), { line: false, velocity: false, marks: 0 });
});

test('tangent practice distinguishes the curve average, sign, height and position change', () => {
  assert.equal(tangentReading(-3), 'correct');
  assert.equal(tangentReading(-4), 'secant');
  assert.equal(tangentReading(3), 'sign');
  assert.equal(tangentReading(5), 'height');
  assert.equal(tangentReading(-9), 'change');
  assert.equal(tangentReading(-3.2), 'other');
});
