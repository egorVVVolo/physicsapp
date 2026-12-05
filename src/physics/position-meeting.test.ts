import assert from 'node:assert/strict';
import test from 'node:test';
import { position } from './kinematics.ts';
import { carriers, endTime, isEndpoint, isMeeting, meeting } from './position-meeting.ts';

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
