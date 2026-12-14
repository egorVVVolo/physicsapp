import test from 'node:test';
import assert from 'node:assert/strict';
import { recordPrimaryPress, recordVerdictCue, shouldStampVerdict, verdictActivation } from './verdict-activation.ts';

test('a verdict tap guard counts from Check, not from mount or re-render', () => {
  recordPrimaryPress({ detail: 1 }, true, 1000);
  assert.deepEqual(verdictActivation(1010), { lockMs: 260, moveFocus: false });
  assert.equal(verdictActivation(1269).lockMs, 1);
  assert.deepEqual(verdictActivation(1270), { lockMs: 0, moveFocus: false });
  recordPrimaryPress({ pageX: 0 }, false, 2000);
  assert.equal(verdictActivation(2000).lockMs, 270);
});

test('keyboard and assistive activation can immediately use a new verdict; old reviews do not take focus', () => {
  recordPrimaryPress({ detail: 1 }, true, 2000);
  recordPrimaryPress({ detail: 0 }, true, 2010);
  assert.deepEqual(verdictActivation(2020), { lockMs: 0, moveFocus: true });
  assert.deepEqual(verdictActivation(4000), { lockMs: 0, moveFocus: false });
  recordPrimaryPress({ key: 'Enter' }, true, 5000);
  assert.equal(verdictActivation(5000).lockMs, 0);
  recordPrimaryPress(undefined, false, 6000);
  assert.equal(verdictActivation(6000).lockMs, 0);
});

test('only feedback earned on this press can animate; a re-opened answer stays still', () => {
  recordPrimaryPress({ detail: 1 }, true, 1000);
  assert.equal(shouldStampVerdict(1001), false);
  recordVerdictCue();
  assert.equal(shouldStampVerdict(1010), true);
  assert.equal(shouldStampVerdict(1270), false);
  recordPrimaryPress({ key: 'Enter' }, true, 1050);
  assert.equal(shouldStampVerdict(1060), false, 'Cover → Continue must not replay the stamp');
  recordVerdictCue();
  assert.equal(shouldStampVerdict(1060), true);
  assert.equal(verdictActivation(1060).moveFocus, true);
});
