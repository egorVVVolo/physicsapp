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

/** Gate mode starts when a falling card first cuts the beam. The leading
 * edge has already fallen height; the trailing edge clears one card later.
 * Average the endpoint speeds only because gravity is constant in this rig. */
export function lightGateWindow(rig: { height: number; gravity: number }, length: number) {
  if (!Number.isFinite(length) || length <= 0) throw new RangeError('The card must have a positive length');
  const start = dropClockWindow(rig, 0).fallTime;
  const end = dropClockWindow({ ...rig, height: rig.height + length }, 0).fallTime;
  const entrySpeed = rig.gravity * start;
  const exitSpeed = rig.gravity * end;
  const meanSpeed = (entrySpeed + exitSpeed) / 2;
  return { length, entrySpeed, exitSpeed, meanSpeed, blocked: length / meanSpeed };
}
