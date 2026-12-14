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

// Blend the playback rate over the last quarter of free travel. Integrating a
// linear ramp keeps both endpoints exact and matches the slow contact footage.
// Only the camera clock changes: speed and momentum still come from wallRun.
function intoContact(fraction: number, endRate: number) {
  const ramp = .25;
  const cruise = (1 - ramp * endRate / 2) / (1 - ramp / 2);
  const elapsed = Math.max(0, fraction - (1 - ramp));
  return cruise * fraction - (cruise - endRate) * elapsed ** 2 / (2 * ramp);
}

/** 0: on the way in, 1: the most compressed frame, 2: on the way out.
 * Split into camera segments so the reversal is visible at reading speed. */
export function filmFrame(progress: number) {
  const x = Math.max(0, Math.min(2, progress));
  const t = x < .55 ? tHit * intoContact(x / .55, ((stop - tHit) / .45) / (tHit / .55))
    : x < 1 ? lerp(tHit, stop, (x - .55) / .45)
    : x < 1.36 ? lerp(stop, tEnd, (x - 1) / .36)
    : tEnd + .55 * (1 - intoContact((2 - x) / .64, ((tEnd - stop) / .36) / (.55 / .64)));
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
