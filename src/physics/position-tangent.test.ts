import assert from 'node:assert/strict';
import test from 'node:test';
import { examTangent, gradeTangentExam, practiceTangent, tangentPosition } from './position-tangent.ts';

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
