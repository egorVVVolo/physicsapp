import test from 'node:test';
import assert from 'node:assert/strict';
import { trayTransfer } from '../physics/projectile-lesson.ts';
import { gradeProjectileReadings, projectileReading, readProjectileDraft } from './projectile-measurement.ts';

test('independent marks for arrival time and horizontal offset, including exact tolerance edges', () => {
  const time = String(trayTransfer.landingTime + 0.002);
  const range = String(trayTransfer.range - 0.01);
  assert.deepEqual(gradeProjectileReadings({ time, range }), { time: true, range: true, marks: 2 });
  assert.deepEqual(gradeProjectileReadings({ time: String(trayTransfer.landingTime + 0.0021), range }), {
    time: false, range: true, marks: 1,
  });
  assert.deepEqual(gradeProjectileReadings({ time, range: '0,80 ft' }), { time: true, range: false, marks: 1 });
  assert.deepEqual(gradeProjectileReadings({ time: '0.335 m', range: '' }), { time: false, range: false, marks: 0 });
});

test('consistent three-significant-figure readings pass without admitting a prematurely rounded time', () => {
  assert.deepEqual(gradeProjectileReadings({ time: '0.335 s', range: '0.804 m' }), { time: true, range: true, marks: 2 });
  assert.deepEqual(gradeProjectileReadings({ time: '0.33 s', range: '0.792 m' }), { time: false, range: false, marks: 0 });
});

test('measurement input accepts finite nonnegative numbers and only matching optional units', () => {
  assert.equal(projectileReading(' 0,335 s ', 's'), 0.335);
  assert.equal(projectileReading('+.80m', 'm'), 0.8);
  assert.equal(projectileReading('0', 's'), 0);
  assert.equal(projectileReading('0.80 ft', 'm'), undefined);
  assert.equal(projectileReading('0.80 s', 'm'), undefined);
  assert.equal(projectileReading('0.335 m', 's'), undefined);
  assert.equal(projectileReading('1/3 s', 's'), undefined);
  assert.equal(projectileReading('Infinity', 'm'), undefined);
  assert.equal(projectileReading('-0.8', 'm'), undefined);
  assert.equal(projectileReading('', 's'), undefined);
});

test('valid text drafts restore exactly, while stale or malformed saves restart both inputs', () => {
  assert.deepEqual(readProjectileDraft('{"time":" 0,335 ","range":""}'), { time: ' 0,335 ', range: '' });
  for (const saved of ['{', 'null', '[]', '{"time":0.335,"range":"0.8"}', '{"time":"0.335","offset":"0.8"}', undefined]) {
    assert.deepEqual(readProjectileDraft(saved), { time: '', range: '' });
  }
});
