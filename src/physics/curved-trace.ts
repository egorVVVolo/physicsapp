/** Brake-on begins at 6 m/s. Both readings stop at 3 s; neither reverses. */
export const curvedBrake = { duration: 3, initial: 6 } as const;

export type BrakeTrace = 'observed' | 'straight';
type Reading = { time: number; velocity: number };

/** Read the two traces on the same clock, including the stationary endpoints. */
export function brakeTraceVelocity(trace: BrakeTrace, time: number) {
  const fall = 1 - Math.min(1, Math.max(0, time / curvedBrake.duration));
  return curvedBrake.initial * (trace === 'observed' ? fall * fall : fall);
}

/** Total forward area in metres, not a reading to disclose before checking. */
export function brakeTraceDisplacement(trace: BrakeTrace) {
  const power = trace === 'observed' ? 2 : 1;
  return curvedBrake.initial * curvedBrake.duration / (power + 1);
}

/** True quadratic Bézier. The control point is not a recorded velocity. */
export function brakeTraceGeometry() {
  const { initial, duration } = curvedBrake;
  const start: Reading = { time: 0, velocity: initial };
  const end: Reading = { time: duration, velocity: 0 };
  const control: Reading = { time: duration / 2, velocity: 0 };
  return { start, control, end };
}
