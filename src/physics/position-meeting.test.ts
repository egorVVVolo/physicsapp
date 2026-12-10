import assert from 'node:assert/strict';
import test from 'node:test';
import { position } from './kinematics.ts';
import { afterMeeting, carriers, endTime, inspectMark, isEndpoint, isMeeting, meeting, railReading } from './position-meeting.ts';

test('the three readings agree with the carriers’ paths', () => {
  assert.equal(endTime, 6);
  assert.equal(position(endTime, carriers.A), 6);
  assert.equal(position(endTime, carriers.B), 0);
  assert.deepEqual(meeting, { time: 4, position: 2 });
  assert.equal(position(meeting.time, carriers.A), meeting.position);
  assert.equal(position(meeting.time, carriers.B), meeting.position);
});

test('each endpoint must belong to its own carrier at six seconds', () => {
  assert.ok(isEndpoint('A', 6));
  assert.ok(isEndpoint('B', 0));
  assert.equal(isEndpoint('A', 0), false);
  assert.equal(isEndpoint('B', 6), false);
});

test('the crossing must have both the shared position and time', () => {
  assert.ok(isMeeting({ time: 4, position: 2 }));
  assert.equal(isMeeting({ time: 4, position: 0 }), false);
  assert.equal(isMeeting({ time: 2, position: 2 }), false);
});

test('a clock slice distinguishes a shared time from a shared position', () => {
  assert.deepEqual(railReading(meeting.time), { A: 2, B: 2 });
  assert.equal(inspectMark({ time: 4, position: 0 }), 'height');
  assert.equal(inspectMark({ time: 2, position: -2 }), 'A');
  assert.equal(inspectMark({ time: 2, position: 4 }), 'B');
  assert.equal(inspectMark({ time: 2, position: 2 }), 'neither');
  assert.equal(inspectMark(meeting), 'both');
  assert.deepEqual(railReading(afterMeeting), { A: 4, B: 1 });
});
