// The films are observations, not answers. Readings are grounded in the same
// models as the exercises; a slowed camera never changes the signed velocity.
import { BACK, M, U } from '../../content/momentum.ts';
import { momentum, momentumChange, wallContact, wallRun } from '../../physics/momentum.ts';
import { bridgeReading, gateTotals, predictedGateSpeed, turnReading, type Trial } from './trials.ts';

const wall = { u: U, back: BACK, gap: 1.1, squash: 0.05 };
const { tHit, a, tEnd } = wallContact(wall);
const stop = tHit + wall.u / a;
const clean = (x: number) => Number(x.toFixed(9));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** 0: on the way in, 1: the most compressed frame, 2: on the way out.
 * Split into camera segments so the reversal is visible at reading speed. */
export function filmFrame(progress: number) {
  const x = Math.max(0, Math.min(2, progress));
  const t = x < .55 ? lerp(0, tHit, x / .55)
    : x < 1 ? lerp(tHit, stop, (x - .55) / .45)
    : x < 1.36 ? lerp(stop, tEnd, (x - 1) / .36)
    : lerp(tEnd, tEnd + .55, (x - 1.36) / .64);
  const { s, v: raw } = wallRun(t, wall);
  const v = clean(raw);
  return { travel: s, gap: wall.gap, squeeze: Math.max(0, s - wall.gap), v: v || 0, p: clean(momentum(M, v)) || 0 };
}

/** Read the submitted setup, not the winning answer. A wrong setting still
 * yields legitimate data. Caller shows it only when the learner runs the test. */
export function measuredRun(t: Trial, value: number) {
  switch (t.kind) {
    case 'rebound': return { kind: t.kind, change: clean(momentumChange(t.mass, t.u, value)) } as const;
    case 'gates': {
      const { before, after } = gateTotals(t);
      return { kind: t.kind, before: clean(before), after: clean(after), prediction: clean(predictedGateSpeed(t, value)) } as const;
    }
    case 'turn': {
      const m = clean(turnReading(t, value));
      const direction = m > 0 ? 'anticlockwise' : m < 0 ? 'clockwise' : 'balanced';
      return { kind: t.kind, arm: Math.abs(m), direction } as const;
    }
    case 'bridge': {
      const [left, right] = bridgeReading(t, value).map(clean);
      const load = t.support === 'left' ? left : right;
      const status = load > t.limit ? 'over' : load === t.limit ? 'limit' : 'spare';
      return { kind: t.kind, left, right, support: t.support, status } as const;
    }
  }
}
