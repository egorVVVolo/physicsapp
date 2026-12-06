import assert from 'node:assert/strict';
import test from 'node:test';
import { createDrumSnap, settleDuration, SNAP_QUIET_MS } from './drumSnap.ts';

const anchors = [0, 376, 752, 1128, 1504];

function fixture(reduced = false) {
  let time = 0;
  let top = 0;
  let sequence = 0;
  const pending = new Map<number, { at: number; work: () => void }>();
  const writes: [number, number][] = [];
  const schedule = (delay: number, work: () => void) => {
    pending.set(++sequence, { at: time + delay, work });
    return sequence;
  };
  const snap = createDrumSnap(anchors, reduced, {
    read: () => top,
    write: y => { top = y; writes.push([time, y]); snap.onScroll(); },
    now: () => time,
    delay: (ms, task) => schedule(ms, task),
    cancelDelay: id => { pending.delete(id); },
    frame: callback => schedule(16, () => callback(time)),
    cancelFrame: id => { pending.delete(id); },
  });
  function advance(to: number) {
    for (let count = 0; count < 500; count++) {
      const task = Array.from(pending).sort((a, b) => a[1].at - b[1].at)[0];
      if (!task || task[1].at > to) { time = to; return; }
      pending.delete(task[0]);
      time = task[1].at;
      task[1].work();
    }
    assert.fail('animation or idle timer did not stop');
  }
  return { snap, advance, get top() { return top; }, writes, pending, native(y: number) { top = y; snap.onScroll(); } };
}

test('one quiet period and one bounded monotonic finish go to the same nearest disk', () => {
  const f = fixture();
  f.snap.input();
  f.native(218);
  f.advance(SNAP_QUIET_MS - 1);
  assert.equal(f.writes.length, 0);
  f.advance(300);
  assert.equal(f.top, 376);
  assert.ok(f.writes.length > 1);
  assert.ok(f.writes.every(([, y], i) => y <= 376 && (i === 0 || y >= f.writes[i - 1][1])));
  assert.ok(f.writes.at(-1)![0] <= SNAP_QUIET_MS + 164 + 16);
  const count = f.writes.length;
  f.advance(1000);
  assert.equal(f.writes.length, count);
  assert.equal(f.pending.size, 0); // programmatic scroll events do not schedule another pass
});

test('a stream of native events stays native until the latest one is quiet', () => {
  const f = fixture();
  for (let i = 0; i < 6; i++) {
    f.advance(i * 19);
    f.snap.input();
    f.native((i + 1) * 40);
    assert.equal(f.writes.length, 0);
  }
  f.advance(5 * 19 + SNAP_QUIET_MS - 1);
  assert.equal(f.top, 240);
  assert.equal(f.writes.length, 0);
  f.advance(380);
  assert.equal(f.top, 376);
});

test('reversing a wheel while settling cancels the old animation before the new gesture', () => {
  const f = fixture();
  f.snap.input();
  f.native(230);
  f.advance(110);
  assert.ok(f.top > 230 && f.top < 376);
  const prior = f.writes.length;
  f.snap.input();
  f.native(32);
  f.advance(110 + SNAP_QUIET_MS - 1);
  assert.equal(f.writes.length, prior);
  f.advance(420);
  assert.equal(f.top, 0);
  assert.ok(f.writes.slice(prior).every(([, y]) => y <= 32));
});

test('touch owns the gesture during a hold, including a regrab and native coasting after release', () => {
  const f = fixture();
  f.native(232);
  f.advance(105);
  f.snap.hold();
  f.native(482);
  const writesBefore = f.writes.length;
  f.snap.move(1504); // a delayed automatic focus fired after the new touch began
  f.advance(250);
  assert.equal(f.writes.length, writesBefore);
  f.snap.release();
  f.advance(293);
  f.native(590); // native touch scroll is still moving after the finger is released
  f.advance(293 + SNAP_QUIET_MS - 1);
  assert.equal(f.writes.length, writesBefore);
  f.advance(620);
  assert.equal(f.top, 752);
});

test('a lesson click selects its exact stop, a long jump is direct, and reduced motion never interpolates', () => {
  const f = fixture();
  f.snap.move(376);
  f.advance(250);
  assert.equal(f.top, 376);
  assert.ok(f.writes.length > 1);
  f.snap.place(0);
  const prev = f.writes.length;
  f.snap.move(1504);
  assert.equal(f.top, 1504);
  assert.equal(f.writes.length, prev + 1);
  const reduced = fixture(true);
  reduced.native(219);
  reduced.advance(100);
  assert.deepEqual(reduced.writes, [[SNAP_QUIET_MS, 376]]);
  reduced.snap.move(752);
  assert.equal(reduced.top, 752);
  assert.equal(reduced.pending.size, 0);
});

test('navigation cancels outstanding work and velocity affects duration, not the stop', () => {
  const f = fixture();
  f.native(660);
  f.advance(108);
  assert.ok(f.top > 660 && f.top < 752);
  f.snap.pause();
  const stopped = f.top;
  f.advance(500);
  assert.equal(f.top, stopped);
  assert.equal(f.pending.size, 0);
  assert.ok(settleDuration(120, 0.8) < settleDuration(120, -0.8));
  assert.ok(settleDuration(390, 0) <= 164);
});
