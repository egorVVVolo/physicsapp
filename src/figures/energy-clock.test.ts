import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceClip } from './energy-clock.ts';

test('Energy frames cannot run backwards at startup or move past a physical stop', () => {
  const initial = { key: 'trial', elapsed: 0 };
  assert.equal(advanceClip(initial, 'trial', 1, -0.003), initial);
  const last = advanceClip({ ...initial, elapsed: 0.995 }, 'trial', 1, 0.016);
  assert.equal(last.elapsed, 1);
  assert.equal(advanceClip(last, 'trial', 1, 0.016), last);
  assert.equal(advanceClip(last, 'replay', 1, 0.02).elapsed, 0.02);
  assert.equal(advanceClip(last, 'replay', 1, -0.001).elapsed, 0);
});

test('Energy clips keep every queued tick on 60 and 120 Hz screens', () => {
  for (const fps of [60, 120]) {
    let frame = { key: 'trial', elapsed: 0 };
    for (let i = 0; i < fps; i++) frame = advanceClip(frame, 'trial', 2, 1 / fps);
    assert.ok(Math.abs(frame.elapsed - 1) < 1e-8);
  }
});
