import { G, position, velocity } from './kinematics.ts';

// A signed clock around the apex, with up positive. Never infer the
// acceleration from the direction the learner scrubs through the film.
export const sampleTimes = [-0.25, 0, 0.25] as const;
const launch = { s0: 0, u: 0, a: -G };
export function apexSample(seconds: number) {
  return { height: position(seconds, launch), velocity: velocity(seconds, launch), acceleration: launch.a };
}

export function approachTime(current: number, target: number, dt: number) {
  const step = Math.max(0, dt);
  return current < target ? Math.min(target, current + step) : Math.max(target, current - step);
}
