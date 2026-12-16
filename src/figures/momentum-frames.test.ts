import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { CollideFig, WallFig } from '../content/types.ts';
import { collisionClip, collisionFrame, velocityText, wallClip, wallFrame, wallLedgerReading } from './momentum-frames.ts';

const slider: CollideFig = {
  kind: 'collide', header: '', join: 'stick', massRange: [0.2, 2.4], ledger: 'shown', play: true,
  bodies: [{ id: 'A', m: 0.8, u: 1.5, v: 0.75 }, { id: 'B', m: 0.8, u: 0, v: 0.75 }],
};
const spring: CollideFig = {
  kind: 'collide', header: '', join: 'apart', play: true, ledger: 'shown',
  bodies: [{ id: 'A', m: 0.8, u: 0, v: -0.9 }, { id: 'C', m: 1.2, u: 0, v: 0.6 }],
};
const wall: WallFig = { kind: 'wall', m: 0.8, u: 1.5, back: 1, trolleys: ['A', 'B'], play: true, p: 'shown', ledger: 'shown' };
const close = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-8, x + ' ≠ ' + y);

test('static complete collisions keep both totals, with the actual common speed at either mass limit', () => {
  for (const [m, label] of [[0.2, '+1.20 m/s'], [2.4, '+0.375 m/s']] as const) {
    const clip = collisionClip(slider, m);
    const frame = collisionFrame(clip, 0, true);
    assert.ok(frame.after);
    assert.equal(velocityText(frame.vA), label);
    assert.equal(frame.vA, frame.vB);
    close(0.8 * frame.vA + m * frame.vB, 1.2);
  }
  assert.equal(velocityText(1.2 / 1.4), '≈+0.857 m/s');
  assert.equal(velocityText(0), 'at rest');
});

test('approach and afterCheck never reach the answer, even with a stale time or a static prop', () => {
  for (const fig of [slider, spring]) {
    for (const play of ['approach', 'afterCheck'] as const) {
      const clip = collisionClip({ ...fig, play, at: 'after', ledger: 'afterCheck' });
      for (const still of [false, true]) {
        const f = collisionFrame(clip, 99, still);
        assert.equal(f.after, false);
        assert.equal(f.vA, fig.bodies[0].u);
        assert.equal(f.vB, fig.bodies[1].u);
        if (fig === slider) assert.ok(f.faceB > f.tipA);
        else close(f.squash, 8);
      }
    }
  }
  const revealed = collisionClip({ ...spring, play: undefined, at: 'after' });
  assert.equal(collisionFrame(revealed, 0, true).vA, -0.9);
});

test('a stopped playback clock is not a still: freeze through contact, not at After; zero replays Before', () => {
  const clip = collisionClip(slider);
  const mid = (clip.tHit + clip.tEnd) / 2;
  const f = collisionFrame(clip, mid, false);
  assert.equal(f.after, false);
  close(f.vA, 1.125);
  assert.deepEqual(collisionFrame(clip, mid, false), f);
  assert.ok(collisionFrame(clip, clip.tEnd, false).after);
  assert.equal(collisionFrame(clip, 0, false).vA, 1.5);
});

test('one camera keeps the actual carts, their buffers and physical velocity changes on the track', () => {
  const cases: CollideFig[] = [
    spring,
    { ...slider, join: 'bounce', bodies: [{ ...slider.bodies[0], v: -0.3 }, { id: 'C', m: 1.2, u: 0, v: 1.2 }] },
    { ...slider, bodies: [{ ...slider.bodies[0], v: 0.5 }, { id: 'D', m: 0.4, u: -1.5, v: 0.5 }] },
    { ...slider, bodies: [{ ...slider.bodies[0], v: 0 }, { id: 'C', m: 1.2, u: -1, v: 0 }] },
  ];
  const clips = [...cases.map((fig) => collisionClip(fig)), ...Array.from({ length: 23 }, (_, i) => collisionClip(slider, (i + 2) / 10))];
  for (const clip of clips) {
    const [a, b] = clip.bodies;
    for (let i = 0; i <= 100; i++) {
      const f = collisionFrame(clip, clip.length * i / 100, false);
      assert.ok(f.tipA - 105 >= 8 && f.faceB + 90 <= 332);
      assert.ok(f.squash >= 0 && f.squash <= 8.001);
      assert.ok(f.tipA - f.squash <= f.faceB + 0.001);
      close(a.m * f.vA + b.m * f.vB, a.m * a.u + b.m * b.u);
    }
  }
});

test('static wall: rebound is negative, putty stays at rest; unrevealed and paused views stay independent', () => {
  for (const back of [0, 0.4, 1, 1.5]) {
    const clip = wallClip(wall, back);
    const [a, b] = wallFrame(clip, 0, true);
    close(a.v, -back);
    close(b.v, 0);
    assert.equal(wallFrame(clip, 0, false)[0].v, 1.5);
    for (let i = 0; i <= 80; i++) {
      for (const f of wallFrame(clip, i * clip.length / 80, false)) {
        assert.ok(f.tip - 105 >= 8 && f.tip - f.squash <= 318.001);
      }
    }
    const before = wallClip({ ...wall, play: undefined, p: 'afterCheck', ledger: 'afterCheck' }, back);
    assert.equal(wallFrame(before, 100, true)[0].v, 1.5);
    const stop = wallClip({ ...wall, play: undefined, at: 'after', trolleys: ['B'], ledger: 'afterCheck' });
    close(wallFrame(stop, 0, true)[0].v, 0);
  }
});

test('altering both hidden final velocities cannot change the visible approach camera', () => {
  const pre: CollideFig = { ...slider, play: 'afterCheck', ledger: 'afterCheck' };
  const alternate: CollideFig = {
    ...pre, bodies: [{ ...slider.bodies[0], v: -0.75 }, { ...slider.bodies[1], v: 2.25 }],
  };
  for (const t of [0, 0.3, 0.88, 59]) {
    for (const still of [false, true]) {
      assert.deepEqual(collisionFrame(collisionClip(pre), t, still), collisionFrame(collisionClip(alternate), t, still));
    }
  }
});

test('the worked recoil leaves both carts at rest until reveal, then shows equal opposite momenta', () => {
  const worked: CollideFig = {
    ...spring,
    bodies: [{ ...spring.bodies[0], v: -0.6 }, { ...spring.bodies[1], v: 0.4 }],
  };
  const hidden = collisionFrame(collisionClip({ ...worked, play: 'afterCheck', ledger: 'afterCheck' }), 15, true);
  assert.deepEqual([hidden.vA, hidden.vB], [0, 0]);
  const after = collisionFrame(collisionClip(worked), 0, true);
  close(0.8 * after.vA, -0.48);
  close(1.2 * after.vB, 0.48);
});

test('the first paused After frame stays After when the rebound slider moves from stop to full speed', () => {
  const fig: WallFig = { ...wall, trolleys: ['A'] };
  const stopped = wallClip(fig, 0);
  const full = wallClip(fig, 1.5);
  for (let i = 0; i <= 250; i++) {
    const t = stopped.length * i / 250;
    const [a] = wallFrame(stopped, t, false);
    const [b] = wallFrame(full, t, false);
    assert.equal(a.after, b.after, 'different phases at ' + t);
    if (a.after) {
      close(a.v, 0);
      close(b.v, -1.5);
    }
  }
});

test('only the two comparison references print the change, while all 16 arrows remain signed and to scale', () => {
  const fig: WallFig = { ...wall, trolleys: ['A'] };
  for (let i = 0; i <= 15; i++) {
    const back = i / 10;
    const [frame] = wallFrame(wallClip(fig, back), 0, true);
    const p0 = fig.m * fig.u, final = fig.m * frame.v;
    const ledger = wallLedgerReading(fig, back, true)!;
    close(final, -0.8 * back);
    close(ledger.change, final - p0);
    assert.ok(ledger.change < 0);
    if (i === 0 || i === 15) {
      const gain = i === 0 ? '−1.20' : '−2.40';
      assert.equal(ledger.label, `Δp = ${gain}`);
      assert.equal(ledger.spoken, `Change ${gain} kg m s⁻¹`);
    } else {
      assert.equal(ledger.label, 'Δp points left');
      assert.equal(ledger.spoken, 'Change points left');
    }
  }
  assert.equal(wallLedgerReading(fig, .1 * 15, true)?.label, 'Δp = −2.40', 'roundoff at the slider endpoint');
  assert.equal(wallLedgerReading(fig, 1)?.label, 'Δp = −2.00', 'the separate checked reading stays numeric');
  assert.equal(wallLedgerReading({ ...fig, ledger: 'afterCheck' }, 1, true), undefined, 'the authored hidden state stays hidden');
});
