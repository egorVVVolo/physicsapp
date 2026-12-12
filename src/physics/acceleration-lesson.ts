export type AccelerationSetup = {
  readonly initialVelocity: number;
  readonly acceleration: number;
  readonly duration: number;
};

export const tugExample = {
  initialVelocity: 8,
  acceleration: -2,
  duration: 3,
} as const satisfies AccelerationSetup;

// Resolve defaults inside the worklet: its captured constants do not exist during parameter evaluation.
/** Scene time clamps to the recorded run. Positive position follows the initial axis, not the current motion. */
export function accelerationSample(time: number, experiment?: AccelerationSetup) {
  'worklet';
  const setup = experiment ?? tugExample;
  const elapsed = Math.max(0, Math.min(time, setup.duration));
  const { initialVelocity, acceleration } = setup;
  return {
    time: elapsed,
    velocity: initialVelocity + acceleration * elapsed,
    displacement: elapsed === 0 ? 0 : elapsed * (initialVelocity + acceleration * elapsed / 2),
  };
}

/**
 * The signed graph area can be written from either horizontal speed:
 * Δx = initialRectangle + signedTriangle = finalRectangle + differenceTriangle.
 * The two triangle terms have opposite signs; neither is an unsigned distance.
 */
export function accelerationAreas(time: number, experiment?: AccelerationSetup) {
  'worklet';
  const setup = experiment ?? tugExample;
  const sample = accelerationSample(time, setup);
  const elapsed = sample.time;
  const signedTriangle = elapsed === 0 ? 0 : setup.acceleration * elapsed * elapsed / 2;
  return {
    ...sample,
    initialRectangle: elapsed === 0 ? 0 : setup.initialVelocity * elapsed,
    signedTriangle,
    finalRectangle: elapsed === 0 ? 0 : sample.velocity * elapsed,
    differenceTriangle: signedTriangle === 0 ? 0 : -signedTriangle,
  };
}
