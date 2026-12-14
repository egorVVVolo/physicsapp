// The app's logo, "Orbit", and the launch animation that draws it (prototypes/archive/v5-launch.html, approved 30 Nov).
// One set of formulas for both, so the last frame of the animation is the logo.
//
// The logo is a Kepler orbit (e = 0.5) seen at a tilt, a star at its focus and a planet on it.
// Six bodies, one per level, fly in on their own orbits (Kepler's equation, period ∝ a^1.5), the orbits
// merge into the logo's one, the leader draws the ring and brakes into the planet's place.
//
// Pure functions with no React imports. The ones the animation calls are worklets (they run on the UI
// thread); a worklet must be declared before the worklet that calls it.

/** The logo in its 100-unit box: the orbit's size and shape, where the planet sits (eccentric anomaly E), the thicknesses. */
export const LOGO = {
  a: 41,
  e: 0.5,
  squash: 0.42,
  rot: (-14 * Math.PI) / 180,
  E: 2.35,
  ring: 8,
  planet: 9.5,
  gap: 4.5, // the clear space between the planet and the ring
  star: 7.2,
};

/** The part of the 100 box the logo fills: x, y, width, height. */
export const LOGO_BOX = { x: 5, y: 27, w: 90, h: 51 };

/** A point of a tilted orbit: (cx, cy) is the focus. */
export function orbitXY(a: number, e: number, squash: number, rot: number, E: number, cx: number, cy: number): [number, number] {
  'worklet';
  const x = a * (Math.cos(E) - e);
  const y = a * Math.sqrt(1 - e * e) * Math.sin(E) * squash;
  return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)];
}

/** Kepler's equation M = E − e sin E, solved for E by Newton's method. */
export function solveE(M: number, e: number): number {
  'worklet';
  let E = M;
  for (let k = 0; k < 7; k++) {
    const residual = E - e * Math.sin(E) - M;
    if (Math.abs(residual) < 1e-11) break;
    E -= residual / (1 - e * Math.cos(E));
  }
  return E;
}

// ───────────────────────── the still logo ─────────────────────────

type Point = [number, number];
type Disc = { x: number; y: number; r: number };

const fmt = (n: number) => n.toFixed(2);

/** The logo's shapes in the 100 box. The ring is one filled outline with the clear space round the planet cut out of it, so it needs no background colour. */
export function logoShapes(): { ring: string; planet: Disc; star: Disc } {
  const { a, e, squash, rot } = LOGO;
  // the focus, placed so that the ellipse is centred on (50, 50)
  const fx = 50 + a * e * Math.cos(rot);
  const fy = 50 + a * e * Math.sin(rot);
  const at = (E: number) => orbitXY(a, e, squash, rot, E, fx, fy);
  const [px, py] = at(LOGO.E);
  const clear = LOGO.planet + LOGO.gap;
  const outside = (q: Point) => Math.hypot(q[0] - px, q[1] - py) >= clear;

  // one edge of the ring, once round from the planet back to the planet, cut where it leaves and re-enters the clear circle
  const edge = (side: number): Point[] => {
    const N = 720;
    const pts: Point[] = [];
    for (let k = 0; k <= N; k++) {
      const E = LOGO.E + (k / N) * Math.PI * 2;
      const [x, y] = at(E);
      const [x0, y0] = at(E - 1e-4);
      const [x1, y1] = at(E + 1e-4);
      const len = Math.hypot(x1 - x0, y1 - y0);
      pts.push([x - ((y1 - y0) / len) * side, y + ((x1 - x0) / len) * side]);
    }
    const first = pts.findIndex(outside);
    let last = pts.length - 1;
    while (!outside(pts[last])) last--;
    // the exact crossing between a point inside and the next one outside
    const cross = (inside: Point, out: Point): Point => {
      let lo = 0;
      let hi = 1;
      const mix = (k: number): Point => [inside[0] + (out[0] - inside[0]) * k, inside[1] + (out[1] - inside[1]) * k];
      for (let n = 0; n < 24; n++) {
        const mid = (lo + hi) / 2;
        if (outside(mix(mid))) hi = mid;
        else lo = mid;
      }
      return mix(hi);
    };
    return [cross(pts[first - 1], pts[first]), ...pts.slice(first, last + 1), cross(pts[last + 1], pts[last])];
  };

  const one = edge(LOGO.ring / 2);
  const two = edge(-LOGO.ring / 2).reverse();
  const xy = (q: Point) => `${fmt(q[0])} ${fmt(q[1])}`;
  // the short arc of the clear circle from one edge to the other
  const arc = (from: Point, to: Point) => {
    const turn = (from[0] - px) * (to[1] - py) - (from[1] - py) * (to[0] - px);
    return `A${clear} ${clear} 0 0 ${turn > 0 ? 1 : 0} ${xy(to)}`;
  };
  const ring =
    `M${one.map(xy).join('L')}` + arc(one[one.length - 1], two[0]) + `L${two.slice(1).map(xy).join('L')}` + arc(two[two.length - 1], one[0]) + 'Z';

  return { ring, planet: { x: px, y: py, r: LOGO.planet }, star: { x: fx, y: fy, r: LOGO.star } };
}

// ───────────────────────── the launch animation ─────────────────────────

/** How long the animation moves, seconds. */
export const LAUNCH_END = 1.6;
/** When each part happens, [from, to] in seconds. The parts overlap, so the short animation has no hard steps. */
export const TIMES = {
  stagger: 0.03, // s between one body appearing and the next
  enter: 0.35, // s a body takes to appear
  merge: [0.25, 1.0], // the orbits become one
  ring: [0.55, 1.15], // the leader draws the ring behind itself
  fuse: [0.7, 1.1], // the bodies become one
  trail: [0.65, 1.15], // the trails shorten to nothing
  brake: [0.75, 1.25], // the leader slows down to rest
  turn: [0.8, 1.05], // the leader's colour turns to the course blue
  star: [0.9, 1.45],
  name: [0.95, 1.35],
} as const;
/** How many bodies fly in: one per level of the course. */
export const BODIES = 6;

const OMEGA = 5; // the leader's mean motion on the logo's orbit, rad s⁻¹
/** The mean anomaly at which the leader is exactly where the logo's planet is (two turns later). */
const M_END = LOGO.E - LOGO.e * Math.sin(LOGO.E) + Math.PI * 4;
const SMALL = 2.6; // a flying body's radius, logo units
const TRAIL = 0.22; // s of flight the trail shows
/** How far ahead of its place a body may be when the merge begins to pull it in; otherwise it catches up from behind. */
const AHEAD = 3; // rad

/** Where the animation is on screen: the logo's semi-major axis in pt, pt per logo unit, and the focus. */
export type LaunchGeom = { a: number; u: number; fx: number; fy: number };

export function launchGeom(width: number, height: number): LaunchGeom {
  // The widest fly-in reaches 1.77a to the right of centre and 1.25a above it.
  // Reserve room below for the wordmark even in a short Home illustration.
  const a = Math.min(110, width * 0.27, height * 0.31);
  return {
    a,
    u: a / LOGO.a,
    fx: width / 2 + a * LOGO.e * Math.cos(LOGO.rot),
    fy: height * 0.43 + a * LOGO.e * Math.sin(LOGO.rot),
  };
}

/** 0 before `from`, 1 after `to`, straight in between. */
export function progress(t: number, from: number, to: number): number {
  'worklet';
  return Math.min(1, Math.max(0, (t - from) / (to - from)));
}
export function easeInOut(x: number): number {
  'worklet';
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}
export function easeOut(x: number): number {
  'worklet';
  return 1 - Math.pow(1 - x, 3);
}
function mix(from: number, to: number, k: number): number {
  'worklet';
  return from + (to - from) * k;
}

/** The leader's mean anomaly: steady, then a constant deceleration to rest on its place in the logo. */
export function leaderM(t: number): number {
  'worklet';
  const [from, stop] = TIMES.brake;
  if (t >= stop) return M_END;
  if (t >= from) return M_END - (OMEGA * (stop - t) * (stop - t)) / (2 * (stop - from));
  return M_END - (OMEGA * (stop - from)) / 2 - OMEGA * (from - t);
}

/** When body i appears, s. */
export function startOf(i: number): number {
  'worklet';
  return i * TIMES.stagger;
}

/** An angle brought into (top − 2π, top]. */
function within(angle: number, top: number): number {
  'worklet';
  return angle - 2 * Math.PI * Math.ceil((angle - top) / (2 * Math.PI));
}

/** Body i at time t: its place on its own orbit as that orbit turns into the logo's one. A pure function of time. */
export function bodyAt(i: number, t: number, G: LaunchGeom): { x: number; y: number; enter: number; fuse: number } {
  'worklet';
  const enter = easeOut(progress(t, startOf(i), startOf(i) + TIMES.enter));
  const merge = easeInOut(progress(t, TIMES.merge[0], TIMES.merge[1]));
  const fuse = easeInOut(progress(t, TIMES.fuse[0], TIMES.fuse[1]));
  const ownScale = 0.5 + i * 0.09;
  const own = G.a * ownScale;
  const a = mix(own * mix(1.25, 1, enter), G.a, merge);
  const e = mix(0.16 + 0.07 * i, LOGO.e, merge);
  // the orbit turns the short way round to the logo's tilt
  const rot = LOGO.rot + within(((i * 61 - 20) * Math.PI) / 180 - LOGO.rot, Math.PI) * (1 - merge);
  const squash = mix(0.6, LOGO.squash, merge);
  // the body's own mean anomaly, taken the whole turns apart that leave the merge the least to make up
  // G.a / own is 1 / ownScale, even before a window is measured (when G.a is zero).
  const rate = OMEGA * Math.pow(1 / ownScale, 1.5);
  const mid = (TIMES.merge[0] + TIMES.merge[1]) / 2;
  const apart = rate * mid + i * 1.05 - leaderM(mid);
  const ownM = rate * t + i * 1.05 - (apart - within(apart, AHEAD));
  const M = mix(ownM, leaderM(t) - i * 0.12 * (1 - fuse), merge);
  const [x, y] = orbitXY(a, e, squash, rot, solveE(M, e), G.fx, G.fy);
  return { x, y, enter, fuse };
}

/** The disc drawn for body i: the followers slide into the leader, which grows into the planet. */
export function discAt(i: number, t: number, G: LaunchGeom): { cx: number; cy: number; r: number; opacity: number } {
  'worklet';
  const own = bodyAt(i, t, G);
  const lead = i === 0 || own.fuse === 0 ? own : bodyAt(0, t, G);
  return {
    cx: mix(own.x, lead.x, own.fuse),
    cy: mix(own.y, lead.y, own.fuse),
    r: i === 0 ? mix(SMALL, LOGO.planet, own.fuse) * G.u : SMALL * G.u,
    opacity: own.enter * (i === 0 ? 1 : 1 - own.fuse),
  };
}

/** How much of the ring the leader has drawn behind itself, 0 to 1. */
export function ringShare(t: number): number {
  'worklet';
  return easeInOut(progress(t, TIMES.ring[0], TIMES.ring[1]));
}

/** The ring as a line: the arc ending at the leader, closed once it is whole. */
export function ringPath(t: number, G: LaunchGeom): string {
  'worklet';
  const share = ringShare(t);
  if (share <= 0 || !G.a) return 'M0 0';
  const E = solveE(leaderM(t), LOGO.e);
  const from = E - Math.PI * 2 * share;
  // The logo is a tilted ellipse. Quarter turns avoid ambiguous half/full
  // circles without pushing 140 line segments through SVG on every frame.
  const count = Math.ceil(4 * share);
  const ry = G.a * Math.sqrt(1 - LOGO.e * LOGO.e) * LOGO.squash;
  const arc = `A${G.a.toFixed(3)} ${ry.toFixed(3)} ${(LOGO.rot * 180 / Math.PI).toFixed(2)} 0 1 `;
  let d = '';
  for (let s = 0; s <= count; s++) {
    const [x, y] = orbitXY(G.a, LOGO.e, LOGO.squash, LOGO.rot, from + ((E - from) * s) / count, G.fx, G.fy);
    d += `${s ? arc : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return share >= 1 ? `${d}Z` : d;
}

/** How strong body i's trail is. */
export function trailOpacity(i: number, t: number): number {
  'worklet';
  return 0.32 * easeOut(progress(t, startOf(i), startOf(i) + 0.3));
}

/** Body i's trail: one filled ribbon along where the body was a moment ago, narrowing to nothing at the tail. */
export function trailPath(i: number, t: number, G: LaunchGeom): string {
  'worklet';
  const length = TRAIL * (1 - easeInOut(progress(t, TIMES.trail[0], TIMES.trail[1])));
  const t0 = Math.max(startOf(i), t - length);
  if (length <= 0.01 || t - t0 <= 0.001) return 'M0 0';
  // Keep the original sampling density as the trail appears and contracts.
  const N = Math.max(2, Math.ceil(28 * (t - t0) / TRAIL));
  const xs: number[] = [];
  const ys: number[] = [];
  for (let k = 0; k <= N; k++) {
    const q = bodyAt(i, t0 + ((t - t0) * k) / N, G);
    xs.push(q.x);
    ys.push(q.y);
  }
  let one = '';
  let two = '';
  for (let k = 0; k <= N; k++) {
    const dx = xs[Math.min(N, k + 1)] - xs[Math.max(0, k - 1)];
    const dy = ys[Math.min(N, k + 1)] - ys[Math.max(0, k - 1)];
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const half = SMALL * G.u * Math.pow(k / N, 1.3);
    const nx = (-dy / len) * half;
    const ny = (dx / len) * half;
    one += `${k ? 'L' : 'M'}${(xs[k] + nx).toFixed(2)} ${(ys[k] + ny).toFixed(2)}`;
    two = `L${(xs[k] - nx).toFixed(2)} ${(ys[k] - ny).toFixed(2)}${two}`;
  }
  return `${one}${two}Z`;
}

/** The star's radius: it appears at the focus with one damped overshoot. */
export function starRadius(t: number, G: LaunchGeom): number {
  'worklet';
  const s = progress(t, TIMES.star[0], TIMES.star[1]);
  if (s <= 0) return 0;
  const k = 1 - Math.exp(-7 * s) * Math.cos(13 * s);
  return LOGO.star * G.u * Math.min(1.25, Math.max(0, k));
}
