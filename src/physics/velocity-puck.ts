import { tripDisplacement, tripDistance, tripVelocity, type Trip } from './kinematics.ts';

export type PuckTrace = { trip: Trip; times: readonly number[]; velocityTicks: readonly number[]; areaBreak?: number };

export const glideTrial: PuckTrace = {
  trip: { u: 2, phases: [{ dt: 3, a: 0 }] },
  times: [0, 1, 2, 3],
  areaBreak: 1,
  velocityTicks: [0, 2, 4],
};

export const puckRun: PuckTrace = {
  trip: { u: 0, phases: [{ dt: 2, a: 2 }, { dt: 2, a: -2 }, { dt: 2, a: -1 }, { dt: 2, a: 1 }] },
  times: [0, 2, 4, 6, 8],
  areaBreak: 4,
  velocityTicks: [-2, 0, 2, 4],
};

export const brakeRun: PuckTrace = { trip: puckRun.trip, times: [0, 2, 4], velocityTicks: [0, 2, 4] };
// Three ways to read the same trace; the numbers and the drawing share the trip.
export const brakeGraph = (() => {
  const time = 3;
  const [start, from, to] = brakeRun.times;
  const rise = tripVelocity(to, brakeRun.trip) - tripVelocity(from, brakeRun.trip);
  return {
    height: { time, velocity: tripVelocity(time, brakeRun.trip) },
    slope: { from, to, rise, run: to - from, acceleration: rise / (to - from) },
    area: { from: start, to, displacement: tripDisplacement(start, to, brakeRun.trip) },
  };
})();

export const puckTurn = 4;
export const puckFinish = 8;

export const signedPuckRun = {
  outward: tripDisplacement(0, puckTurn, puckRun.trip),
  backward: tripDisplacement(puckTurn, puckFinish, puckRun.trip),
  displacement: tripDisplacement(0, puckFinish, puckRun.trip),
  distance: tripDistance(0, puckFinish, puckRun.trip),
};

export const shuttleTrace: PuckTrace = {
  trip: { u: -2, phases: [{ dt: 4, a: 1 }, { dt: 2, a: 0 }] },
  times: [0, 2, 4, 6],
  velocityTicks: [-2, 0, 2, 4],
};

export const auditTrip: Trip = { u: 2, phases: [{ dt: 2, a: 0 }, { dt: 2, a: -1 }, { dt: 2, a: -1.5 }, { dt: 2, a: 1.5 }] };
