import { equalTimeRun, pacePosition } from './average-speed.ts';

const wait = 4;
const finish = equalTimeRun.total + wait;

export const cartWait = {
  original: equalTimeRun,
  wait,
  gateOpens: equalTimeRun.first + wait,
  finish,
  mean: equalTimeRun.length / finish,
};

/** Both carts use physical elapsed seconds. Only the delayed cart's movement
 * clock stops at the gate; the shared elapsed-time clock never does. */
export function sampleCartWait(time: number) {
  'worklet';
  const { original: trip, wait, gateOpens, finish } = cartWait;
  const t = Number.isFinite(time) ? Math.max(0, Math.min(time, finish)) : 0;
  const delayedMotionTime = t <= trip.first ? t : Math.max(trip.first, t - wait);
  return {
    t,
    original: pacePosition(trip, t),
    delayed: pacePosition(trip, delayedMotionTime),
    atGate: t >= trip.first && t < gateOpens,
  };
}

/** An observation belongs to the same clock interval as the cart it describes.
 * Captions change at the gate and release, never on a second wall-clock timer. */
export function cartWaitCue(time: number) {
  'worklet';
  const frame = sampleCartWait(time);
  if (frame.t < cartWait.original.first) return 'Watch the lower cart as it reaches the gate.';
  if (frame.atGate) return 'The lower cart stops at 12 m. The clock keeps running.';
  if (frame.t < cartWait.finish) return 'The top cart has finished. The lower cart is moving again.';
  return 'Both carts have covered 36 m.';
}
