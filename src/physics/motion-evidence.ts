import { tripPosition, type Trip } from './kinematics.ts';

/** Unit-one motion evidence: the film and the plotted velocity use the same physical trip. */
export const strobeTrip: Trip = { u: -6, phases: [{ dt: 2, a: 2 }] };
export const carriageStills = [0, 1, 2].map(time => ({ time, x: tripPosition(time, strobeTrip) }));

export const stationTrains = { ahead: 18, camera: 12 } as const;
/** Nose markers are initially aligned on parallel tracks; positions use the same station origin. */
export function stationFrame(at: 0 | 1) {
  return { ahead: stationTrains.ahead * at, camera: stationTrains.camera * at };
}
