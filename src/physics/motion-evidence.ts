import { tripPosition, type Trip } from './kinematics.ts';

/** Unit-one motion evidence: the film and the plotted velocity use the same physical trip. */
export const strobeTrip: Trip = { u: -6, phases: [{ dt: 2, a: 2 }] };
export const carriageStills = [0, 1, 2].map(time => ({ time, x: tripPosition(time, strobeTrip) }));

export const stationTrains = { ahead: 18, camera: 12 } as const;
/** Nose markers are initially aligned on parallel tracks; positions use the same station origin. */
export function stationFrame(at: 0 | 1) {
  return { ahead: stationTrains.ahead * at, camera: stationTrains.camera * at };
}

export const beaconReading = { distance: 20, westOfNorth: 30 } as const;
export const triggerLeadMs = 30;
export const dropFrames = [
  { label: 'Start', clock: '0 ms', ball: 'Ball held', description: 'First camera frame. The timer starts at zero while the ball is still held above the light gate.' },
  { label: 'Release', clock: triggerLeadMs + ' ms', ball: 'Ball released', description: `Release frame. The timer reads ${triggerLeadMs} milliseconds as the ball just leaves the support. The beam is still clear.` },
  { label: 'Beam', clock: 'Stopped', ball: 'Beam broken', description: 'Last frame. The leading edge of the falling ball first reaches the light beam and the timer stops.' },
] as const;
