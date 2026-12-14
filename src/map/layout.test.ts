import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PUCK_FACE } from '../art/puck.ts';
import { course } from '../content/course.ts';
import { ART_GAP, BELOW, LEVEL_GAP, drum, mapLayout, mapMetrics, nearest, pullTarget, scrollFor, stops } from './layout.ts';
import { dockButton, mapLessons } from './states.ts';

const counts = course.levels.map((l) => l.lessons.length);

test('the sizes follow the room: the lesson in focus stands whole above the card, its drawing as big as that allows', () => {
  for (const [width, visible] of [[375, 300], [375, 380], [412, 470], [430, 640], [560, 900]]) {
    const m = mapMetrics(width, visible);
    const top = m.line - PUCK_FACE - ART_GAP - m.artH;
    assert.ok(m.artH >= 120 && m.artH <= 268 && m.artW <= width - 32, `${width}x${visible}`);
    assert.ok(top >= 0, `${width}x${visible}: the drawing is not cut at the top`);
    assert.ok(m.line + BELOW <= Math.max(visible, m.artH + PUCK_FACE + ART_GAP + BELOW), `${width}x${visible}: nor the title at the bottom`);
    assert.ok(m.row > m.artH + PUCK_FACE + ART_GAP + BELOW, 'rows never touch');
  }
  assert.ok(mapMetrics(412, 520).artH > mapMetrics(412, 300).artH, 'more room, a bigger drawing');
  assert.equal(mapMetrics(412, 700).artH, 268, 'a tall phone gives leftover room to the illustration');
  // with room to spare the puck of the lesson before shows above the drawing in focus
  const tall = mapMetrics(412, 470);
  assert.ok(tall.line - tall.row > -20, 'its puck is on screen');
});

test('one line of rows with extra room between levels; the first stands on the focus line, the last can reach it', () => {
  const m = mapMetrics(390, 420);
  const { items, height } = mapLayout(counts, m, 420, 160);
  assert.equal(items.length, 28);
  assert.equal(scrollFor(items[0].y, m.line), 0, 'the map opens on its first lesson at its very top');
  for (let i = 1; i < items.length; i++) assert.equal(items[i].y - items[i - 1].y, items[i].level === items[i - 1].level ? m.row : m.row + LEVEL_GAP);
  assert.equal(scrollFor(items[27].y, m.line), height - (420 + 160), 'the end of the scroll is the last lesson on the line');
});

test('the drum: full size on the line; a row away it is smaller, paler and tipped, and stays so', () => {
  assert.deepEqual(drum(0, 400), { scale: 1, tilt: -0, fade: 1 });
  const below = drum(400, 400);
  assert.ok(below.scale === 0.88 && below.fade < 0.6 && below.tilt === -0.26 && drum(-400, 400).tilt === 0.26);
  assert.deepEqual(drum(1200, 400), below);
  assert.ok(drum(200, 400).scale > below.scale && drum(200, 400).scale < 1);
});

test('the map rests on a lesson: a stop each; the browser glides to the nearest from anywhere', () => {
  const ys = [300, 700, 1100];
  assert.deepEqual(stops(ys, 300), [0, 400, 800]);
  const home = scrollFor(700, 300);
  assert.equal(pullTarget(home, ys, 300), null);
  assert.equal(pullTarget(home + 0.5, ys, 300), null);
  assert.equal(pullTarget(home + 60, ys, 300), home);
  assert.equal(pullTarget(home - 199, ys, 300), home);
  assert.equal(pullTarget(home + 201, ys, 300), scrollFor(1100, 300));
  assert.equal(nearest(ys, 0), 0);
  assert.equal(nearest(ys, 950), 2);
});

test('puck states: gold, done, next, open in the level reached, locked after it; begun or finished never locks', () => {
  const motion = course.levels[0].lessons.map((r) => r.id);
  const none = mapLessons(course.levels, { finished: new Set(), started: new Set(), gold: () => false });
  assert.equal(none.next, motion[0]);
  assert.equal(none.unlockBy, 'Motion');
  assert.deepEqual(none.list.slice(0, motion.length).map((l) => l.state), ['next', ...motion.slice(1).map(() => 'open')]);
  assert.ok(none.list.slice(motion.length).every((l) => l.state === 'locked'));

  const some = mapLessons(course.levels, { finished: new Set([...motion, 'free-body', 'momentum']), started: new Set(['work']), gold: (id) => id === 'constant-acceleration' });
  const of = (id: string) => some.list.find((l) => l.id === id)!;
  assert.equal(some.next, 'f-ma');
  assert.equal(some.unlockBy, 'Forces');
  assert.equal(of('constant-acceleration').state, 'gold');
  assert.equal(of('average-speed').state, 'done');
  assert.equal(of('normal-reaction').state, 'open');
  assert.equal(of('collisions').state, 'locked');
  assert.equal(of('momentum').state, 'done', 'finished before the lock: stays open');
  assert.equal(of('work').state, 'open', 'begun: stays open');
  assert.deepEqual(dockButton(of('collisions'), some.unlockBy), { label: 'Finish Forces to unlock', locked: true });
  assert.equal(dockButton(of('constant-acceleration'), some.unlockBy).label, 'Play again');
  assert.equal(dockButton(of('f-ma'), some.unlockBy).label, 'Start');
  assert.equal(dockButton(of('work'), some.unlockBy).label, 'Continue');

  const all = mapLessons(course.levels, { finished: new Set(course.levels.flatMap((l) => l.lessons.map((r) => r.id))), started: new Set(), gold: () => true });
  assert.equal(all.next, '');
  assert.ok(all.list.every((l) => l.state === 'gold'));
});

test('a saved replay keeps the completion stamp but Continue matches the resumed checkpoint', () => {
  for (const gold of [false, true]) {
    const finished = new Set(['momentum']);
    for (const retrying of [false, true]) {
      const started = new Set(retrying ? ['momentum'] : []);
      const map = mapLessons(course.levels, { finished, started, gold: () => gold });
      const row = map.list.find(l => l.id === 'momentum')!;
      assert.equal(row.state, gold ? 'gold' : 'done');
      assert.deepEqual(dockButton(row, map.unlockBy), { label: retrying ? 'Continue' : 'Play again', locked: false });
      assert.equal(map.next, 'average-speed', 'a replay must not become the next required lesson');
    }
  }
});

test('larger text gets room before art on compact phones', () => {
  for (const [width, visible, scale, needed] of [
    [320, 320, 1.10, 93], [345, 360, 1.15, 97], [390, 600, 1.35, 126], [430, 640, 1.35, 126], [320, 233, 1.45, 124],
  ]) {
    const m = mapMetrics(width, visible, scale);
    assert.ok(m.titleH >= needed, `title slot: ${width} pt at ${scale}×`);
    assert.ok(m.line + m.below <= visible, `title cannot run underneath the dock: ${width} at ${scale}×`);
    assert.ok(m.artW >= 0);
  }
  assert.ok(mapMetrics(320, 281, 1.45).artH < mapMetrics(320, 281).artH);
});
