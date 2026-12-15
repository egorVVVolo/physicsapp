// One upward ride: a short stationary reference, one second of acceleration,
// then constant upward speed. No calibrated moving scale figure is exposed.
export const liftTrial = { wait: 0.36, pickup: 1, end: 2.3 } as const;
export type LiftPhase = 'rest' | 'pickup' | 'steady';

export function liftTrialAt(time: number, acceleration: number) {
  'worklet';
  const t = Math.max(0, Math.min(liftTrial.end, time));
  const moving = Math.max(0, t - liftTrial.wait);
  const changing = Math.min(liftTrial.pickup, moving);
  const coast = Math.max(0, moving - liftTrial.pickup);
  const speed = acceleration * changing;
  return {
    phase: (t < liftTrial.wait ? 'rest' : t < liftTrial.wait + liftTrial.pickup ? 'pickup' : 'steady') as LiftPhase,
    speed,
    distance: acceleration * changing * changing / 2 + speed * coast,
  };
}

// An unnumbered indicator settles quickly at each change. Drawn easing is
// separate from the physical piecewise-constant acceleration above.
export function liftNeedle(time: number) {
  'worklet';
  const rise = Math.max(0, Math.min(1, (time - liftTrial.wait) / 0.09));
  const fall = Math.max(0, Math.min(1, (time - liftTrial.wait - liftTrial.pickup) / 0.09));
  const s = (x: number) => x * x * (3 - 2 * x);
  return s(rise) - s(fall);
}
