import assert from 'node:assert/strict';
import test from 'node:test';
import { createDrumSnap, settleDuration, SNAP_QUIET_MS } from './drumSnap.ts';
import { mapLayout, mapMetrics, stops } from './layout.ts';

const anchors = [0, 376, 752, 1128, 1504];

function fixture(reduced = false, frameMs = 16, offsets = anchors) {
  let time = 0;
  let top = 0;
  let sequence = 0;
  const pending = new Map<number, { at: number; work: () => void }>();
  const writes: [number, number][] = [];
  const schedule = (delay: number, work: () => void) => {
    pending.set(++sequence, { at: time + delay, work });
    return sequence;
  };
  const snap = createDrumSnap(offsets, reduced, {
    read: () => top,
    write: y => { top = y; writes.push([time, y]); snap.onScroll(); },
    now: () => time,
    delay: (ms, task) => schedule(ms, task),
    cancelDelay: id => { pending.delete(id); },
    frame: callback => schedule(frameMs, () => callback(time)),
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

test('turning on reduced motion does not strand a partially completed gesture between lessons', () => {
  for (const at of [20, 100]) {
    const f = fixture();
    f.snap.wheel(75);
    f.advance(at);
    assert.ok(f.top > 0 && f.top < 376);
    f.snap.setReduced(true);
    f.advance(Math.max(at + 16, 54));
    assert.equal(f.top, 376);
    assert.ok(f.snap.isAt(376));
    assert.equal(f.pending.size, 0);
    f.snap.setReduced(false);
    f.snap.move(752);
    assert.equal(f.top, 376);
    f.advance(500);
    assert.ok(f.snap.isAt(752));
  }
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

function wheelBurst(f: ReturnType<typeof fixture>, deltas: number[], start = 0, stride = 16) {
  deltas.forEach((delta, i) => { f.advance(start + i * stride); f.snap.wheel(delta); });
}

test('a coalesced wheel stroke is visible immediately without a jump or a pause before its catch', () => {
  const f = fixture();
  f.snap.wheel(75);
  assert.ok(f.top > 0 && f.top <= 26, `the first visible write was ${f.top} px`);
  f.advance(430);
  const frames = f.writes.filter(([, y], i) => !i || y !== f.writes[i - 1][1]);
  const steps = frames.map(([, y], i) => y - (i ? frames[i - 1][1] : 0));
  const gaps = frames.slice(1).map(([time], i) => time - frames[i][0]);
  const velocityChanges = steps.slice(1).map((step, i) => Math.abs(step - steps[i]));
  assert.equal(f.top, 376);
  assert.ok(steps.every(dx => dx >= 0), 'no overshoot or spring back');
  assert.ok(Math.max(...steps) <= 32, `release and active movement were ${steps} px/16ms`);
  assert.ok(Math.max(...velocityChanges) <= 15, `coarse input and the catch have no visible hitch: ${steps}`);
  assert.ok(Math.max(...gaps) <= 34, `no motionless pause between input and catch: ${gaps}`);
  const elapsed = frames.at(-1)![0];
  assert.ok(elapsed >= 305 && elapsed <= 365, `expected a bounded airy landing, got ${elapsed} ms`);
  assert.equal(f.pending.size, 0);
});

test('a reversal or a touch cancels queued coarse motion, and reduced motion stays direct', () => {
  const reversed = fixture();
  reversed.snap.place(376);
  reversed.snap.wheel(180);
  reversed.advance(18);
  const heldAt = reversed.top;
  reversed.snap.wheel(-75);
  assert.ok(reversed.top < heldAt, 'opposite movement is visible immediately');
  const tail = reversed.writes.length;
  reversed.advance(45);
  assert.ok(reversed.top < heldAt);
  assert.ok(reversed.writes.slice(tail).every(([, y]) => y <= heldAt));

  const held = fixture();
  held.snap.wheel(180);
  held.advance(22);
  held.snap.hold();
  const count = held.writes.length;
  held.native(220);
  held.advance(450);
  assert.equal(held.top, 220);
  assert.equal(held.writes.length, count);

  const reduced = fixture(true);
  reduced.snap.wheel(75);
  assert.equal(reduced.top, 75);
  reduced.advance(100);
  assert.deepEqual(reduced.writes, [[0, 75], [54, 376]]);
});

test('an intentional short wheel flick reaches its neighbor without crossing half of the pitch', () => {
  const f = fixture();
  wheelBurst(f, [18, 22, 24, 26]);
  assert.equal(f.top, 90);
  f.advance(48 + 360);
  assert.equal(f.top, 376);
  assert.equal(f.pending.size, 0);
  const tapered = fixture();
  wheelBurst(tapered, [25, 18, 14, 10]);
  tapered.advance(345);
  assert.equal(tapered.top, 376, 'count the boundary sample before suppressing the coast');
});

test('one soft wheel finish completes while the same-direction tail is still flowing', () => {
  const f = fixture();
  wheelBurst(f, [18, 22, 24, 26]);
  wheelBurst(f, [20, 15, 11, 9, 7, 5, 4, 3, 2, 1, .9, .8, .7, .6, .5, .4, .3, .2, .2, .1], 64);
  const completed = f.writes.findIndex(([, y]) => y === 376);
  assert.ok(completed >= 0);
  assert.ok(f.writes[completed][0] < 64 + 19 * 16);
  assert.equal(completed, f.writes.length - 1, 'wheel tail must not move away from the latched stop');
  assert.equal(f.top, 376);
});

test('small sustained inputs can commit, but fine creep still moves and returns to the same disk', () => {
  const sustained = fixture();
  wheelBurst(sustained, [5, 6, 8, 8, 8, 8, 7, 8, 6]);
  sustained.advance(128 + 370);
  assert.equal(sustained.top, 376);
  const creep = fixture(true);
  wheelBurst(creep, [.3, .2, 1.5, 3, 5, 2]);
  assert.equal(creep.top, 12, 'preserve fractional raw input during the gesture');
  creep.advance(250);
  assert.equal(creep.top, 0);
  assert.ok(creep.writes.every(([, y]) => y < 13));
});

test('a reversal and a genuinely new acceleration both interrupt a wheel finish', () => {
  const f = fixture();
  wheelBurst(f, [32, 29, 22, 14]);
  f.advance(90);
  const before = f.top;
  wheelBurst(f, [-16, -24, -23], 90);
  assert.ok(f.top < before);
  f.advance(320);
  assert.equal(f.top, 0);
  f.snap.place(0);
  wheelBurst(f, [14, 33, 25, 16], 330);
  wheelBurst(f, [10, 7, 3, 15, 19, 21, 21], 394);
  f.advance(394 + 6 * 16 + 400);
  assert.equal(f.top, 752, 'renewed forward movement takes over at the disk the user is reaching');
});

test('a second deliberate stroke counts from the selected disk even before the softer finish reaches halfway', () => {
  const f = fixture();
  wheelBurst(f, [14, 33, 25, 16, 10, 7, 3], 0, 14);
  f.advance(98);
  assert.ok(f.top < anchors[1] / 2, 'the first landing is still approaching the midpoint');
  const actual = f.top;
  wheelBurst(f, [15, 19, 21, 21], 98, 14);
  assert.equal(f.writes.find(([t]) => t === 98)?.[1], actual + 15,
    'renewed direct input takes over at the visible position, never teleporting to the elected anchor');
  f.advance(98 + 3 * 14 + 390);
  assert.equal(f.top, anchors[2], 'two distinct intentional strokes reach two lessons');
});

test('a tiny same-way regrab does not buy another lesson, in either direction or refresh rate', () => {
  for (const frameMs of [8, 16, 33]) for (const sign of [-1, 1]) {
    const f = fixture(false, frameMs);
    f.snap.place(anchors[2]);
    wheelBurst(f, [14, 33, 25, 16, 10, 7, 3].map(x => sign * x), 0, 14);
    f.advance(98);
    const heldAt = f.top;
    f.snap.wheel(sign * 8); // a new, but subthreshold, acceleration during the landing
    assert.equal(f.top, heldAt + sign * 8);
    f.advance(550);
    assert.equal(f.top, anchors[2 + sign], `sign=${sign}, frame=${frameMs}ms`);
    assert.equal(f.pending.size, 0);
  }
});

test('one deliberate continuous motion can still cross several lessons; touch or keyboard takes over', () => {
  const f = fixture();
  wheelBurst(f, Array(11).fill(77));
  f.advance(440);
  assert.equal(f.top, 752);
  wheelBurst(f, [19, 20, 32], 500);
  f.advance(600);
  f.snap.hold();
  f.native(690);
  f.advance(730);
  assert.equal(f.top, 690);
  f.snap.release();
  f.snap.input();
  f.native(1121);
  f.advance(1010);
  assert.equal(f.top, 1128);
});

test('a substantial decelerating stroke keeps both lessons when coarse event spacing crosses quiet detection', () => {
  for (const frameMs of [8, 16, 33]) for (const stride of [16, 50, 67, 82]) {
    const f = fixture(false, frameMs);
    wheelBurst(f, [243, 220, 170, 120, 67, 30], 0, stride);
    f.advance(5 * stride + 430);
    assert.equal(f.top, 752, `stride=${stride}ms, frame=${frameMs}ms`);
    assert.equal(f.pending.size, 0);
  }
  const mixed = fixture();
  [0, 50, 117, 184, 251, 318].forEach((time, i) => {
    mixed.advance(time);
    mixed.snap.wheel([243, 220, 170, 120, 67, 30][i]);
  });
  mixed.advance(750);
  assert.equal(mixed.top, 752, 'late heavy packets are still part of the same active drag, before a truly small tail');
});

test('slow delivery of moderate wheel packets still counts as a continuous short stroke', () => {
  const f = fixture();
  wheelBurst(f, [22, 20, 18, 19, 13, 9], 0, 62);
  f.advance(540);
  assert.equal(f.top, 376);
  assert.equal(f.pending.size, 0);
});

test('picking a neighbour eases from rest rather than jumping a quarter of a row in one frame', () => {
  for (const [width, visible] of [[320, 236], [375, 320], [390, 474], [430, 560]]) {
    const m = mapMetrics(width, visible);
    const { items } = mapLayout([2, 2], m, visible, 92);
    const offsets = stops(items.map(item => item.y), m.line);
    for (const frameMs of [1000 / 60, 1000 / 120]) {
      for (const [from, to] of [[0, 1], [1, 2], [2, 1], [3, 2]]) {
        const f = fixture(false, frameMs, offsets);
        f.snap.place(offsets[from]);
        f.snap.move(offsets[to]);
        f.advance(400);
        const pitch = Math.abs(offsets[to] - offsets[from]);
        const steps = f.writes.slice(1).map(([, y], i) => (y - f.writes[i][1]) * Math.sign(to - from));
        assert.ok(steps[0] > 0 && steps[0] <= 0.035 * pitch, `first movement ${steps[0]} of ${pitch} px`);
        assert.ok(steps.every(dx => dx >= 0 && dx < 0.13 * pitch));
        assert.equal(f.top, offsets[to]);
        assert.ok(f.writes.at(-1)![0] <= 300);
        assert.equal(f.pending.size, 0);
      }
    }
  }
});

test('after a slow touch release the finish eases into motion, not a jump after the quiet period', () => {
  const f = fixture();
  f.snap.hold();
  f.native(200);
  f.advance(120);
  f.snap.release();
  f.advance(500);
  assert.ok(f.writes[0][1] > 200 && f.writes[0][1] < 212, `first step: ${f.writes[0][1] - 200} px`);
  assert.equal(f.top, 376);
  assert.ok(f.writes.at(-1)![0] <= 120 + SNAP_QUIET_MS + 164 + 16);
});

test('Start cannot open the previously focussed lesson while a pick, gesture or coast is in flight', () => {
  const f = fixture();
  assert.ok(f.snap.isAt(0));
  f.snap.move(376); // no frame has painted yet
  assert.equal(f.snap.isAt(0), false);
  f.advance(120);
  assert.equal(f.snap.isAt(376), false);
  f.advance(270);
  assert.ok(f.snap.isAt(376));
  f.snap.wheel(75);
  assert.equal(f.snap.isAt(376), false);
  f.advance(680);
  assert.equal(f.snap.isAt(376), false);
  assert.ok(f.snap.isAt(752));
  f.snap.hold();
  f.native(376);
  assert.equal(f.snap.isAt(376), false);
  f.snap.release();
  f.advance(780);
  assert.ok(f.snap.isAt(376));
});

test('a standard wheel notch catches the larger drum softly at native and enlarged title pitches', () => {
  for (const [width, visible] of [[320, 312], [375, 419], [390, 596], [430, 674]]) {
    for (const scale of [1, 1.45, 1.50]) {
      const m = mapMetrics(width, visible, scale);
      const { items } = mapLayout([2, 1], m, visible, 92);
      const offsets = stops(items.map(item => item.y), m.line);
      for (const frameMs of [1000 / 60, 1000 / 120]) {
        for (const [from, to] of [[0, 1], [1, 2], [2, 1], [1, 0]]) {
          const direction = Math.sign(to - from);
          const f = fixture(false, frameMs, offsets);
          f.snap.place(offsets[from]);
          f.snap.wheel(direction * 75);
          f.advance(500);
          const steps = f.writes.slice(1).map(([, y], i) => (y - f.writes[i][1]) * direction);
          assert.ok(steps.every(dx => dx >= 0 && dx <= 34), `unbounded wheel steps: ${steps}`);
          assert.equal(f.top, offsets[to]);
          const arrival = f.writes.find(([, y]) => Math.abs(offsets[to] - y) <= 1)![0];
          assert.ok(arrival >= 220 && arrival <= (scale === 1 ? 350 : 400),
            `${width} pt at ${scale}×: settled in ${arrival.toFixed(1)} ms`);
          assert.equal(f.pending.size, 0);

          const still = fixture(true, frameMs, offsets);
          still.snap.place(offsets[from]);
          still.snap.wheel(direction * 75);
          still.advance(100);
          assert.deepEqual(still.writes.slice(1), [[0, offsets[from] + direction * 75], [54, offsets[to]]]);
          assert.equal(still.pending.size, 0);
        }
      }
    }
  }
});
