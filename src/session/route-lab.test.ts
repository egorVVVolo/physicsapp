import { extensions } from '../content/route-extension.ts';
import { kineticEnergy, speedFromKinetic, energyToFriction } from '../physics/energy.ts';
import { workDone } from '../physics/work.ts';
import { stickVelocity } from '../physics/momentum.ts';
import { supportPushes } from '../physics/moments.ts';
import { upthrust } from '../physics/fluids.ts';
import { power } from '../physics/power.ts';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blocks } from '../content/route-lab.ts';
import { lessonForRoute } from '../content/lesson-routes.ts';
import {
  advance,
  history,
  initial,
  modes,
  parseNumber,
  ready,
  recommendation,
  restore,
  submit,
  week,
  type Run,
} from './route-lab.ts';

const now = 12345678;
const roundTrip = (r: Run, id = 'momentum') =>
  restore(JSON.stringify({ revision: 1, runs: { [id]: r } })).runs[id];
test('all route boundaries survive reload and protect both independent checks', () => {
  assert.equal(new Set(blocks.map((b) => b.id)).size, 28);
  for (const b of blocks) {
    assert.equal(lessonForRoute(b.id)?.id, b.id);
    assert.ok(extensions[b.id][4]);
    assert.notEqual(extensions[b.id][1], extensions[b.id][2]);
    assert.equal(new Set([b.practice, b.retry, b.final, b.later].map((t) => t[0])).size, 4);
    for (const mode of modes) {
      let r: Run = { ...initial(), mode, page: 'observe' };
      r = advance(roundTrip(r, b.id), now);
      if (mode !== 'Challenge') {
        assert.equal(r.page, 'practice');
        r = advance(submit(b, { ...r, draft: String(b.practice[2]) }, now), now);
      }
      assert.equal(r.page, 'final');
      assert.equal(advance(r, now), r);
      r = roundTrip({ ...r, draft: String(b.final[2]) }, b.id);
      r = submit(b, r, now);
      assert.equal(submit(b, r, now), r);
      assert.equal(history(r)[0].correct, true, b.id);
      assert.equal(history(r)[0].helped, false);
      assert.equal(r.attempts.length, mode === 'Challenge' ? 1 : 2);
      r = advance(roundTrip(r, b.id), now);
      assert.equal(r.page, 'done');
      assert.ok(!ready(r, now + week - 1));
      r = advance(roundTrip(r, b.id), now + week);
      assert.equal(r.page, 'later');
      assert.equal(r.draft, '');
      r = advance(submit(b, { ...r, draft: String(b.later[2]) }, now + week), now + week);
      assert.equal(r.page, 'done');
      assert.ok(!ready(r, now + 2 * week));
    }
  }
});
test('a sign correction cannot erase a miss or carry help into a different item', () => {
  const b = blocks[0];
  let r = submit(b, { ...initial(), page: 'practice', draft: '+4' }, now);
  assert.equal(advance(r, now), r);
  r = submit(b, { ...roundTrip(r), feedback: false, draft: '−4', help: 'order' }, now + 1);
  assert.deepEqual(
    r.attempts.map((a) => [a.correct, a.helped]),
    [
      [false, false],
      [true, true],
    ],
  );
  r = advance(r, now);
  assert.equal(r.page, 'retry');
  assert.equal(r.help, undefined);
  r = submit(b, { ...r, draft: '-8' }, now + 2);
  r = submit(b, { ...r, feedback: false }, now + 3);
  assert.equal(advance(r, now).page, 'final');
  assert.equal(r.attempts[3].helped, true);
});
test('prediction expires, skip and unknown dates cannot supply evidence', () => {
  const b = blocks[0],
    r = { ...initial(), prediction: { choice: b.correct, at: now } };
  assert.equal(recommendation(b, r, now + week), recommendation(b, initial(), now));
  assert.notEqual(recommendation(b, r, now), recommendation(b, initial(), now));
  for (const raw of ['null', '{', '{"revision":2,"runs":{}}', '{"revision":1,"runs":{"momentum":{}}}'])
    assert.throws(() => restore(raw));
  assert.deepEqual(restore(null).runs, {});
});
test('exact signed answers and decimal punctuation', () => {
  for (const bad of ['', '−', '1e2', '0x8', '2 3', '4 kg', '1.2.3']) assert.equal(parseNumber(bad), undefined);
  for (const s of ['−5,20', '-5.2', ' -5.200 ']) assert.equal(parseNumber(s), -5.2);
  for (const [s, ok] of [
    ['-5.2', true],
    ['5.2', false],
    ['-5.1999', false],
  ] as const)
    assert.equal(submit(blocks[0], { ...initial(), page: 'final', draft: s }, now).attempts[0].correct, ok);
});
test('a missed final can lead to a separate fresh answer, then a full week', async () => {
  const { another, move } = await import('./route-lab.ts');
  const b = blocks[0];
  let r = submit(b, { ...initial(), page: 'final', draft: '5.2' }, now);
  r = submit(b, { ...r, draft: '-5.2', feedback: false }, now + 1);
  r = advance(r, now + 1);
  assert.ok(another(b, r));
  r = advance(submit(b, move(r, 'alternate'), now + 2), now + 2);
  r = submit(b, { ...roundTrip(r), draft: '6.3' }, now + 3);
  assert.deepEqual(
    r.attempts.map((a) => [a.correct, a.helped]),
    [
      [false, false],
      [true, true],
      [true, false],
    ],
  );
  r = advance(r, now + 3);
  assert.ok(!another(b, r));
  assert.ok(!ready(r, now + week + 1));
  assert.ok(ready(r, now + week + 3));
});

test('independent recalculation of the 56 immediate and delayed keys', () => {
  const keys: Record<string, [number, number]> = {
    momentum: [0.4 * (-4 - 9), 0.3 * (5 + 8)],
    'average-speed': [(2 * 120) / (20 + 12 + 16), 900 / (6 * 60)],
    'velocity-graph': [2 * 4 - 3 * (9 - 4), -2 * 6 + 5 * (10 - 6)],
    'distance-direction': [20 - 7 + (-5 - 20), 19 - 14],
    'position-graph': [(-6 - 3) / (10 - 4), (4 + 8) / (6 - 2)],
    'another-seat': [2 - -4, 7 + -3],
    'constant-acceleration': [(-7 - 5) / 3, -9 + 2 * 7],
    'measuring-g': [(2 * 7.6) / 2 ** 2, 2 / 0.25],
    'adding-vectors': [Math.hypot(8, 15), Math.sqrt(10 ** 2 - 6 ** 2)],
    'one-clock': [20 * Math.sqrt((2 * 45) / 10), 2 / Math.sqrt((2 * 1.25) / 10)],
    'motion-workout': [-3 * 6 + 0.5 * (10 / 6) * 36, 4 * 7 - 0.5 * 2 * 49],
    'free-body': [90 - 30 * Math.cos(Math.PI / 3), 120 - 85],
    'f-ma': [(4 - 19) / 5, 6 * 2],
    'normal-reaction': [600 + 60 * 1.5, (320 - 400) / 40],
    'terminal-velocity': [45 - 18, 7 + 4],
    collisions: [stickVelocity(3, -6, 2, 4), ((4 + 1) * 1.2) / 1],
    moments: [25 * 0.4, 9 / 0.15],
    balance: [
      supportPushes(
        [
          { W: 120, at: 3 },
          { W: 90, at: 2 },
        ],
        0,
        6,
      )[1],
      (80 * 5) / 200,
    ],
    work: [workDone(80, 6, 60), workDone(150, 8, 180)],
    'ke-gpe': [kineticEnergy(0.5, -4) - kineticEnergy(0.5, 8), speedFromKinetic(6, kineticEnergy(6, 3) + 48)],
    conservation: [speedFromKinetic(2, 2 * 10 * 8 - 60), energyToFriction(5, 3, 0, 6, 10)],
    power: [(power(7000, 5) / 2000) * 100, 3000 / (0.75 * 800)],
    'density-upthrust': [upthrust(900, 6e-3 / 2, 10), (20 / 1000 / 10) * 1000],
    viscosity: [(0.5 * 3 ** 3) / 3, 6 / 2],
    hooke: [(9 - 3) / (0.26 - 0.21), 100 * (0.14 + 5 / 250)],
    young: [(70 * 1.5) / (0.5e-6 * 0.003) / 1e9, 200e3 * 0.0006],
    'material-graphs': [(1.2 - 0.4) / 100, 0.015 - 0.006],
    'strain-energy': [0.5 * 300 * 0.06 ** 2, (2 * 6) / 0.2],
  };
  for (const b of blocks) {
    const [first, later] = keys[b.id];
    assert.ok(Math.abs(first - b.final[2]) < 1e-10, b.id);
    assert.ok(Math.abs(later - b.later[2]) < 1e-10, b.id);
  }
});
