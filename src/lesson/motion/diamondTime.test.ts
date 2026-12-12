import test from 'node:test';
import assert from 'node:assert/strict';
import { diamondTime } from './diamondTime.ts';

test('the first clock accepts a number in seconds and never treats speed as time', () => {
  for (const entry of ['6', '6.0 s', '6,0s', '5.999', '6.001']) assert.equal(diamondTime(entry).kind, 'hit', entry);
  for (const entry of ['', '6 m/s', '6 ms', '1:30', '−1', 'Infinity', '1e500']) assert.equal(diamondTime(entry).kind, 'invalid', entry);
});

test('missing the diamond plays the actual run, including the speed change and finish', () => {
  for (const [entry, position] of [['0', 0], ['3', 9], ['4 s', 12], ['7', 24], ['9', 36], ['54', 36]] as const) {
    const shot = diamondTime(entry);
    assert.ok(shot.kind === 'miss');
    assert.equal(shot.position, position);
    assert.doesNotMatch(shot.cue, /\b6 s\b/);
  }
  for (const entry of ['5.99899', '6.00101']) {
    const shot = diamondTime(entry);
    assert.ok(shot.kind === 'miss');
    assert.doesNotMatch(shot.cue, /\b18 m\b/);
  }
});
