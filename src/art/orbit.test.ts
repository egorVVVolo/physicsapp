import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BODIES, LAUNCH_END, LOGO, LOGO_BOX, TIMES, bodyAt, discAt, launchGeom, logoShapes, orbitXY, ringPath, ringShare, solveE, starRadius, trailPath } from './orbit.ts';

const G = launchGeom(390, 844);
const near = (a: number, b: number, eps: number, what: string) => assert.ok(Math.abs(a - b) < eps, `${what}: ${a} is not ${b}`);
/** Every coordinate pair of a path made of M and L only. */
const pointsOf = (d: string) => [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);

test("Kepler's equation is solved for every orbit the launch flies", () => {
  for (const e of [0.16, 0.3, 0.5, 0.51])
    for (let M = -10; M <= 20; M += 0.37) {
      const E = solveE(M, e);
      near(E - e * Math.sin(E), M, 1e-9, `M = ${M}, e = ${e}`);
    }
});

test('launch draws only finite coordinates before viewport measurement', () => {
  // The web server initially renders with a zero-width viewport. Every orbit
  // should collapse to the focus, not produce an invalid SVG coordinate.
  for (const height of [0, 680]) {
    const unmeasured = launchGeom(0, height);
    for (let i = 0; i < BODIES; i++) {
      for (const time of [0, 0.4, LAUNCH_END]) {
        const { cx, cy, r } = discAt(i, time, unmeasured);
        assert.equal(cx, unmeasured.fx);
        assert.equal(cy, unmeasured.fy);
        assert.equal(r, 0);
        assert.doesNotMatch(trailPath(i, time, unmeasured), /NaN|Infinity/);
      }
    }
  }
});

test('the measured first frame starts every body at a finite position and fully transparent', () => {
  for (const width of [320, 390, 844]) {
    const measured = launchGeom(width, 680);
    for (let i = 0; i < BODIES; i++) {
      const { cx, cy, r, opacity } = discAt(i, 0, measured);
      assert.ok(Number.isFinite(cx) && Number.isFinite(cy));
      assert.ok(r > 0);
      assert.equal(opacity, 0, 'no opaque disc flashes before animation');
    }
  }
});

test('the last frame is the logo: the leader on the planet, the others fused into it, the ring whole, the star full', () => {
  const [x, y] = orbitXY(G.a, LOGO.e, LOGO.squash, LOGO.rot, LOGO.E, G.fx, G.fy);
  for (let i = 0; i < BODIES; i++) {
    const disc = discAt(i, LAUNCH_END, G);
    near(disc.cx, x, 0.01, `body ${i} x`);
    near(disc.cy, y, 0.01, `body ${i} y`);
    near(disc.opacity, i === 0 ? 1 : 0, 1e-9, `body ${i} shows`);
    assert.equal(trailPath(i, LAUNCH_END, G), 'M0 0', 'no trail is left');
  }
  near(discAt(0, LAUNCH_END, G).r, LOGO.planet * G.u, 1e-9, 'planet size');
  assert.equal(ringShare(LAUNCH_END), 1);
  assert.ok(ringPath(LAUNCH_END, G).endsWith('Z'));
  near(starRadius(LAUNCH_END, G), LOGO.star * G.u, LOGO.star * G.u * 0.01, 'star size');
});

test('nothing jumps: between two frames every body moves only a little, also where the motion changes phase', () => {
  const frame = 1 / 120;
  // in orbit semi-major axes: the launch is short, and still no body races (the 2.6 s version reached 21.8 a per second)
  const fastest = 10;
  for (let i = 0; i < BODIES; i++) {
    let last = bodyAt(i, 0, G);
    for (let t = frame; t <= LAUNCH_END; t += frame) {
      const now = bodyAt(i, t, G);
      assert.ok(Math.hypot(now.x - last.x, now.y - last.y) < G.a * fastest * frame, `body ${i} at ${t.toFixed(3)} s`);
      last = now;
    }
  }
});

test('the leader lands softly: it slows down all the way to rest', () => {
  const speed = (t: number) => {
    const p = bodyAt(0, t - 0.002, G);
    const q = bodyAt(0, t + 0.002, G);
    return Math.hypot(q.x - p.x, q.y - p.y) / 0.004;
  };
  const [from, stop] = TIMES.brake;
  assert.ok(speed(stop - 0.003) < speed((from + stop) / 2) && speed(stop - 0.003) < 10);
  near(speed(stop + 0.1), 0, 1e-6, 'at rest');
});

test('short: it moves for 1.5 to 1.8 s, and every part is over by then', () => {
  assert.ok(LAUNCH_END >= 1.5 && LAUNCH_END <= 1.8);
  const { stagger, enter, ...parts } = TIMES;
  for (const [name, [from, to]] of Object.entries(parts)) assert.ok(from < to && to <= LAUNCH_END, name);
  assert.ok((BODIES - 1) * stagger + enter < LAUNCH_END);
});

test('a trail ends at its body and starts as a point', () => {
  for (let i = 0; i < BODIES; i++) {
    const t = 0.7;
    const d = trailPath(i, t, G);
    assert.ok(d.endsWith('Z') && !/NaN|undefined/.test(d));
    const pts = pointsOf(d);
    const n = pts.length / 2;
    const body = bodyAt(i, t, G);
    near((pts[n - 1][0] + pts[n][0]) / 2, body.x, 0.02, `trail ${i} head x`);
    near((pts[n - 1][1] + pts[n][1]) / 2, body.y, 0.02, `trail ${i} head y`);
    assert.deepEqual(pts[0], pts[pts.length - 1], 'the tail is one point');
  }
  assert.equal(trailPath(3, 0, G), 'M0 0', 'a body that has not appeared has no trail');
});

test('the logo: the ring is cut cleanly round the planet and everything is inside its box', () => {
  const { ring, planet, star } = logoShapes();
  assert.ok(!/NaN|undefined/.test(ring));
  assert.equal(ring.split('A').length - 1, 2, 'two arcs close the outline at the cut');
  const pts = pointsOf(ring);
  const clear = LOGO.planet + LOGO.gap;
  for (const [x, y] of pts) assert.ok(Math.hypot(x - planet.x, y - planet.y) > clear - 0.02, `(${x}, ${y}) is not inside the clear circle`);
  const all = [
    ...pts,
    ...[planet, star].flatMap((d) => [
      [d.x - d.r, d.y - d.r],
      [d.x + d.r, d.y + d.r],
    ]),
  ];
  for (const [x, y] of all) assert.ok(x >= LOGO_BOX.x && x <= LOGO_BOX.x + LOGO_BOX.w && y >= LOGO_BOX.y && y <= LOGO_BOX.y + LOGO_BOX.h, `(${x}, ${y}) is in the box`);
});

test('the opening fits the Home illustration, including a long title or a short landscape window', () => {
  for (const [width, height] of [[280, 88], [280, 194], [350, 384], [560, 145]]) {
    const area = launchGeom(width, height);
    for (let frame = 0; frame <= 120 * LAUNCH_END; frame++) {
      for (let i = 0; i < BODIES; i++) {
        const { cx, cy, r, opacity } = discAt(i, frame / 120, area);
        if (!opacity) continue;
        assert.ok(cx - r >= 0 && cx + r <= width && cy - r >= 0 && cy + r <= height,
          'clipped body ' + i + ' at frame ' + frame + ' in ' + width + '×' + height);
      }
    }
  }
});

test('the short ring arc and final ellipse stay precise without rebuilding a polyline every frame', () => {
  for (const t of [0.57, 0.75, 0.9, 1.1, LAUNCH_END]) {
    const d = ringPath(t, G);
    assert.ok(d.length < 300, 'a tilted ellipse needs at most four short arcs');
    const end = d.replace(/Z$/, '').split(' ').slice(-2).map(Number);
    const leader = discAt(0, t, G);
    if (t >= TIMES.merge[1]) {
      near(end[0], leader.cx, 0.02, 'ring ends on the leader x');
      near(end[1], leader.cy, 0.02, 'ring ends on the leader y');
    }
    assert.equal(d.endsWith('Z'), ringShare(t) === 1);
  }
});
