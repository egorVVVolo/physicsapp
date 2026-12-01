import test from 'node:test';
import assert from 'node:assert/strict';
import { cycleRide, outAndBack, trolley, chase, triangle, rangeAt, dropHeight, gradient, slowing } from './motion-lab.ts';
test('the same road takes six or eight seconds depending on the switch', () => {
  for (const [mode, change, total, mean] of [[false, 6, 6, 4], [true, 12, 8, 3]] as const) {
    const ride = cycleRide(mode);
    assert.deepEqual([ride.change, ride.total, ride.mean], [change, total, mean]);
    assert.equal(ride.at(ride.first), change); assert.equal(ride.at(total), 24);
  }
  assert.equal(cycleRide(false, 2, 8, 30).mean, 5);
});
test('diagrams and their measured quantities share the same endpoints', () => {
  assert.deepEqual(outAndBack(10), { x: 0, distance: 24 });
  assert.equal(trolley(3).v, 6);
  assert.equal(chase(3).leader - chase(3).follower, 9);
  assert.equal(chase(6).leader, chase(6).follower);
  assert.equal(slowing(8, 8).v, 0);
  assert.ok(Math.abs(triangle(10,30,true).east-5)<1e-10);
  assert.ok(Math.abs(rangeAt(30,0)-rangeAt(60,0))<1e-10);
  assert.ok(rangeAt(30,4)>rangeAt(60,4));
  assert.ok(Math.abs(2*gradient(.04,dropHeight(.2),.16,dropHeight(.4))-9.81)<1e-9);
});
