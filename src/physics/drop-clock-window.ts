import { position, velocity } from './kinematics.ts';

// A deliberately rounded laboratory model, not the measured value from the preceding practical.
export const clockRig = { height: 1.8, gravity: 10, delay: 0.2 } as const;

export function dropClockWindow({ height, gravity }: { height: number; gravity: number }, delay: number) {
  const fallTime = Math.sqrt(2 * height / gravity);
  if (!Number.isFinite(fallTime) || !Number.isFinite(delay) || height <= 0 || gravity <= 0 || delay < 0 || delay >= fallTime)
    throw new RangeError('The clock must start during the fall and before the gate');
  const ball = { s0: 0, u: 0, a: gravity };
  const elapsed = fallTime - delay;
  const missedDistance = position(delay, ball);
  const timedDistance = height - missedDistance;
  return { fallTime, elapsed, heightForEstimate: height, missedDistance, timedDistance, initialSpeed: velocity(delay, ball),
    fullHeightEstimate: 2 * height / elapsed ** 2, timedHeightEstimate: 2 * timedDistance / elapsed ** 2 };
}
