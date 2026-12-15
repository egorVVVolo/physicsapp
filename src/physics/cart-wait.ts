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
