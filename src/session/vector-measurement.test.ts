import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeVectorReadings, readVectorDraft, usedWestReference, vectorReading } from './vector-measurement.ts';

test('a scaled route checks length and angle independently against the drawing tolerance', () => {
  assert.deepEqual(gradeVectorReadings({ magnitude: '4,6 m', heading: '139°' }), { magnitude: true, heading: true, marks: 2 });
  assert.deepEqual(gradeVectorReadings({ magnitude: '4.6', heading: '41' }), { magnitude: true, heading: false, marks: 1 });
  assert.deepEqual(gradeVectorReadings({ magnitude: '9', heading: '140' }), { magnitude: false, heading: true, marks: 1 });
  assert.deepEqual(gradeVectorReadings({ magnitude: '4.1', heading: '221' }), { magnitude: false, heading: false, marks: 0 });
});

test('measurement input accepts labelled quantities but rejects invalid, empty and out-of-range readings', () => {
  assert.equal(vectorReading(' 4,60 m ', 'm'), 4.6);
  assert.equal(vectorReading('140 deg', '°'), 140);
  assert.equal(vectorReading('140 cm', '°'), undefined);
  assert.equal(vectorReading('139 + 360', '°'), undefined);
  assert.equal(vectorReading('-4', 'm'), undefined);
  assert.equal(vectorReading('499', '°'), undefined);
  assert.equal(vectorReading('', 'm'), undefined);
});

test('two drafts are restored with no leaked defaults or partial malformed input', () => {
  assert.deepEqual(readVectorDraft('{"magnitude":"4.6","heading":"13"}'), { magnitude: '4.6', heading: '13' });
  assert.deepEqual(readVectorDraft('{"magnitude":4.6,"heading":"13"}'), { magnitude: '', heading: '' });
  assert.deepEqual(readVectorDraft(undefined), { magnitude: '', heading: '' });
});

test('reports the acute west reference only for a compatible direction measurement', () => {
  for (const west of ['41°', '40 deg', '42']) assert.equal(usedWestReference(west), true);
  for (const other of ['139°', '90', '41 m', '-41']) assert.equal(usedWestReference(other), false);
});
