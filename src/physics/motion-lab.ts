import { G, position, velocity, brakingDistance, brakingPosition, brakingVelocity, tripAcceleration, tripDistance, tripDuration, tripPosition, tripVelocity, type Trip } from './kinematics.ts';
import { components, sizeAtRightAngles } from './vectors.ts';
import { projectileRange } from './projectile.ts';

export const rate = (distance: number, time: number) => distance / time;
export const travelTime = (distance: number, speed: number) => distance / speed;
export const relativeSpeed = (body: number, observer: number) => body - observer;
export const gradient = (x1: number, y1: number, x2: number, y2: number) => (y2 - y1) / (x2 - x1);
export const dropHeight = (time: number, g = G) => position(time, { s0: 0, u: 0, a: g });

export function cycleRide(equalDistance: boolean, slow = 2, fast = 6, length = 24) {
  const change = equalDistance ? length / 2 : length * slow / (slow + fast);
  const first = change / slow;
  const total = first + (length - change) / fast;
  return { length, change, first, total, slow, fast, mean: rate(length, total),
    at: (t: number) => Math.min(length, slow * Math.min(t, first) + fast * Math.max(0, t - first)) };
}
export function outAndBack(t: number) {
  const outward = 2 * Math.min(t, 6);
  const back = 3 * Math.max(t - 6, 0);
  return { x: outward - back, distance: outward + back };
}
export function trolley(t: number) {
  const model = { s0: 0, u: 0, a: 2 };
  return { x: position(t, model), v: velocity(t, model) };
}
export function chase(t: number) {
  const leader = { s0: 0, u: 6, a: 0 }, follower = { s0: 0, u: 0, a: 2 };
  return { leader: position(t, leader), follower: position(t, follower), vA: velocity(t, leader), vB: velocity(t, follower) };
}
export const signedTrip: Trip = { u: 4, phases: [{ dt: 2, a: 0 }, { dt: 3, a: -2 }, { dt: 3, a: 0 }] };
export const signedTripDuration = tripDuration(signedTrip);

/** One clock drives the trace, position on the track, and both area readouts. */
export function signedJourney(t: number) {
  const time = Math.min(Math.max(0, t), signedTripDuration);
  return {
    velocity: tripVelocity(time, signedTrip),
    acceleration: tripAcceleration(time, signedTrip),
    displacement: tripPosition(time, signedTrip),
    distance: tripDistance(0, time, signedTrip),
  };
}

/** A smooth v–t trace with a continuously changing tangent. */
export function curvedVelocity(t: number) {
  return { velocity: 0.5 * t * t, acceleration: t };
}
export function slowing(t: number, speed: number) {
  const model = { u: speed, a: -2, react: 0 };
  return { x: brakingPosition(t, model), v: brakingVelocity(t, model), stop: brakingDistance(speed, model.a) };
}
export function triangle(length: number, angle: number, fromNorth: boolean) {
  const { along, across } = components(length, angle);
  return { east: fromNorth ? across : along, north: fromNorth ? along : across };
}
export const mapResult = sizeAtRightAngles;
export const rangeAt = (angle: number, h: number, u = 12) => projectileRange({ u, angle, h });
export const rounded = (x: number, places = 2) => Number(x.toFixed(places));
