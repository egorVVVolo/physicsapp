import { fitThroughOrigin } from './free-fall-practical.ts';
import { position, velocity, type Motion } from './kinematics.ts';

// Boundaries are elapsed seconds on the same watch, including the pause.
const inspectionLegs = [
  { start: 0, end: 80, metres: 480 },
  { start: 80, end: 120, metres: 0 },
  { start: 120, end: 150, metres: 120 },
] as const;
export const inspectionClock = {
  legs: inspectionLegs,
  elapsed: inspectionLegs[inspectionLegs.length - 1].end,
  distance: inspectionLegs.reduce((sum, leg) => sum + leg.metres, 0),
} as const;

const duration = 7; // s
const cartA = { s0: 0, u: 4, a: 0 } as const satisfies Motion;
const cartB = { s0: 0, u: 1, a: 1 } as const satisfies Motion;

// vA = vB gives Δu = Δa t. Because the carts start together, xA = xB
// gives t = 0 or Δu = ½ Δa t. Keep the second time for "meet again".
const relativeInitialSpeed = cartA.u - cartB.u;
const relativeAcceleration = cartB.a - cartA.a;
const equalSpeedTime = relativeInitialSpeed / relativeAcceleration;
const catchTime = 2 * relativeInitialSpeed / relativeAcceleration;

export const workoutCarts = {
  duration,
  cartA,
  cartB,
  equalSpeedTime,
  catchTime,
  catchPosition: position(catchTime, cartA),
} as const;

/** Shared elapsed time in seconds; position in metres and velocity in m/s along the runway. */
export function workoutCartSample(elapsed: number) {
  'worklet';
  const time = Math.max(0, Math.min(duration, elapsed));
  return {
    time,
    a: { position: position(time, cartA), velocity: velocity(time, cartA) },
    b: { position: position(time, cartB), velocity: velocity(time, cartB) },
  };
}

export const workoutCartSamples = Array.from({ length: duration + 1 }, (_, time) => workoutCartSample(time));

const rawDrop = [
  { time: 0.25, height: 0.31 },
  { time: 0.35, height: 0.60 },
  { time: 0.45, height: 0.99 },
  { time: 0.55, height: 1.48 },
] as const;
const readings = rawDrop.map(({ time, height }) => ({
  time,
  timeSquared: Math.round(time ** 2 * 1e4) / 1e4,
  height,
}));
const first = readings[0];
const last = readings[readings.length - 1];
const endpointGradient = (last.height - first.height) / (last.timeSquared - first.timeSquared);
const originGradient = fitThroughOrigin(readings);

/** Height in m and t² in s². The gradient is g/2 by either displayed method. */
export const workoutDrop = {
  readings,
  endpointGradient,
  endpointG: 2 * endpointGradient,
  originGradient,
  originG: 2 * originGradient,
} as const;

/** Metres and m/s. The wall is measured to its near face; both heights use the same floor. */
export const workoutWall = {
  launch: { u: 8, angle: 0, h: 25 },
  distance: 16,
  height: 3,
} as const;

/** A submitted time is evidence only within the original velocity recording. Never snap to an endpoint. */
export function recordedCartFrame(seconds: number) {
  return Number.isFinite(seconds) && seconds >= 0 && seconds <= workoutCarts.duration
    ? workoutCartSample(seconds) : undefined;
}
