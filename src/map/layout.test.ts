import { test } from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../content/course.ts';
import { DRUM_R, FOCUS_AT, PLATE, ROW, bendTrace, drum, focusAt, layTraces, mapLayout, nearest, pullEase, pullTarget, scrollFor, tracesInView } from './layout.ts';
import { dockButton, mapLessons } from './states.ts';

const counts = course.levels.map((l) => l.lessons.length);

test('one line of rows: a plate before each level, 316 pt a lesson, the last one can reach the focus line', () => {
  const { items, bands, height } = mapLayout(counts, 500, 130);
  const lessons = items.filter((i) => i.kind === 'lesson');
  assert.equal(lessons.length, 24);
  assert.equal(items.filter((i) => i.kind === 'plate').length, 6);
  for (let i = 1; i < lessons.length; i++) {
    const gap = lessons[i].y - lessons[i - 1].y;
    assert.equal(gap, lessons[i].level === lessons[i - 1].level ? ROW : ROW + PLATE + 64);
  }
  assert.ok(items.every((it, i) => i === 0 || it.y > items[i - 1].y), 'in order, top to bottom');
  assert.deepEqual(bands.map((b) => b.level), [0, 1, 2, 3, 4, 5]);
  assert.ok(bands.every((b, i) => i === 0 || b.from === bands[i - 1].to));
  assert.ok(scrollFor(lessons[0].y, 500) >= 0, 'the first lesson can be brought to the focus line');
  assert.ok(scrollFor(lessons[23].y, 500) <= height - (500 + 130), 'so can the last one');
  assert.equal(focusAt(scrollFor(900, 500), 500), 900);
});

test('the drum: flat on the focus line; further out it bunches, tilts away and fades', () => {
  const at0 = drum(0);
  assert.ok(Math.abs(at0.shift) < 1e-9 && Math.abs(at0.tilt) < 1e-9 && at0.fade === 1);
  const below = drum(316);
  assert.ok(Math.abs(316 + below.shift - DRUM_R * Math.sin(316 / DRUM_R)) < 1e-9, 'drawn at R sin θ');
  assert.ok(below.shift < 0, 'pulled towards the middle');
  assert.ok(below.tilt < 0 && drum(-316).tilt > 0);
  assert.ok(below.fade < 1 && drum(600).fade < below.fade);
  assert.ok(drum(5000).fade > 0.3, 'never invisible');
});

test('the light pull: only within 90 pt of a puck, never when already there', () => {
  const ys = [400, 716, 1032];
  const visible = 500;
  const home = scrollFor(716, visible);
  assert.equal(pullTarget(home, ys, visible), null);
  assert.equal(pullTarget(home + 0.5, ys, visible), null);
  assert.equal(pullTarget(home + 60, ys, visible), home);
  assert.equal(pullTarget(home - 89, ys, visible), home);
  assert.equal(pullTarget(home + 120, ys, visible), null, 'between two pucks it stays put');
  assert.equal(pullTarget(home + 316 - 40, ys, visible), scrollFor(1032, visible));
  assert.equal(nearest(ys, 0), 0);
  assert.equal(nearest(ys, 880), 2);
  assert.deepEqual([pullEase(0), pullEase(1), pullEase(2)], [0, 1, 1]);
  assert.ok(pullEase(0.5) > 0.8, 'quick at first, gentle at the end');
});

test('the traces: the same every time, at ±30°, coloured by their band, bent like the rows', () => {
  const { bands, end } = mapLayout(counts, 500, 130);
  const traces = layTraces(375, end + 500, bands);
  assert.deepEqual(layTraces(375, end + 500, bands), traces);
  assert.ok(traces.length > 50);
  for (const t of traces)
    for (let k = 1; k < t.points.length; k++) {
      const dx = t.points[k][0] - t.points[k - 1][0];
      const dy = t.points[k][1] - t.points[k - 1][1];
      assert.ok(Math.abs(Math.abs(dy / dx) - Math.tan(Math.PI / 6)) < 1e-9);
    }
  assert.deepEqual([...new Set(traces.map((t) => t.level))], [0, 1, 2, 3, 4, 5]);
  const [first, last] = tracesInView(traces, 2000, 640);
  assert.ok(last - first >= 6 && last - first <= 16, `${last - first} traces in view`);
  assert.ok(traces.every((t, i) => (i >= first && i < last) || t.bottom < 2000 || t.top > 2640));

  // on the focus line nothing moves; far from it a point is drawn nearer the middle
  const visible = 500;
  const focus = focusAt(1000, visible);
  const flat = bendTrace([[0, focus], [100, focus + 400]], 1000, visible, true);
  const bent = bendTrace([[0, focus], [100, focus + 400]], 1000, visible, false);
  assert.ok(flat.d.startsWith(`M0.0 ${(visible * FOCUS_AT).toFixed(1)}`) && bent.d.startsWith(`M0.0 ${(visible * FOCUS_AT).toFixed(1)}`));
  assert.ok(bent.y < flat.y);
  assert.ok(bent.opacity < 1 && flat.opacity === 1);
});

test('puck states: gold, done, next, open in the level reached, locked after it; begun or finished never locks', () => {
  const motion = course.levels[0].lessons.map((r) => r.id);
  const none = mapLessons(course.levels, { finished: new Set(), started: new Set(), gold: () => false });
  assert.equal(none.next, motion[0]);
  assert.equal(none.unlockBy, 'Motion');
  assert.deepEqual(none.list.slice(0, 7).map((l) => l.state), ['next', 'open', 'open', 'open', 'open', 'open', 'locked']);
  assert.ok(none.list.slice(6).every((l) => l.state === 'locked'));

  const some = mapLessons(course.levels, { finished: new Set([...motion, 'free-body', 'momentum']), started: new Set(['work']), gold: (id) => id === 'suvat' });
  const of = (id: string) => some.list.find((l) => l.id === id)!;
  assert.equal(some.next, 'f-ma');
  assert.equal(some.unlockBy, 'Forces');
  assert.equal(of('suvat').state, 'gold');
  assert.equal(of('vectors-signs').state, 'done');
  assert.equal(of('normal-reaction').state, 'open');
  assert.equal(of('collisions').state, 'locked');
  assert.equal(of('momentum').state, 'done', 'finished before the lock: stays open');
  assert.equal(of('work').state, 'open', 'begun: stays open');
  assert.deepEqual(dockButton(of('collisions'), some.unlockBy), { label: 'Finish Forces to unlock', locked: true });
  assert.equal(dockButton(of('suvat'), some.unlockBy).label, 'Play again');
  assert.equal(dockButton(of('f-ma'), some.unlockBy).label, 'Start');
  assert.equal(dockButton(of('work'), some.unlockBy).label, 'Continue');

  // finished once stays done, also while it is being replayed (saved progress says "begun" again)
  const replay = mapLessons(course.levels, { finished: new Set(['suvat']), started: new Set(['suvat']), gold: () => false });
  const again = replay.list.find((l) => l.id === 'suvat')!;
  assert.deepEqual([again.state, again.started, dockButton(again, replay.unlockBy).label], ['done', false, 'Play again']);

  const all = mapLessons(course.levels, { finished: new Set(course.levels.flatMap((l) => l.lessons.map((r) => r.id))), started: new Set(), gold: () => true });
  assert.equal(all.next, '');
  assert.ok(all.list.every((l) => l.state === 'gold'));
});
