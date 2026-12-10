import test from 'node:test';
import assert from 'node:assert/strict';
import { finishClock } from '../../physics/average-speed.ts';
import { finishClockVerdict } from './finishClockVerdict.ts';

test('finish clock keeps both inclusive boundaries of the lesson measurement tolerance', () => {
  for (const speed of [5.999, 6, 6.001]) assert.equal(finishClockVerdict(finishClock(speed)).ok, true, String(speed));
  for (const speed of [5.99899, 6.00101]) assert.equal(finishClockVerdict(finishClock(speed)).ok, false, String(speed));
});

test('a near miss retains enough clock precision to distinguish it from the 12 s target', () => {
  assert.deepEqual(finishClockVerdict(finishClock(6.002)), { ok: false, finish: '≈ 11.999 s finish' });
  assert.deepEqual(finishClockVerdict(finishClock(5.998)), { ok: false, finish: '≈ 12.001 s finish' });
  assert.deepEqual(finishClockVerdict(finishClock(6)), { ok: true, finish: '12 s finish' });
  assert.equal(finishClockVerdict(finishClock(0)).finish, 'No finish');
});
