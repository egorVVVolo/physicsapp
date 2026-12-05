import { cycleRide } from './motion-lab.ts';

function paceRun(equalDistance: boolean) {
  const { length, slow, fast, change, first, total, mean } = cycleRide(equalDistance, 3, 6, 36);
  return { length, slow, fast, change, first, total, mean };
}

export const equalTimeRun = paceRun(false);
export const equalDistanceRun = paceRun(true);

// The drawing uses physical time for both tracks, including the finish of the earlier cart.
export function pacePosition(run: ReturnType<typeof paceRun>, time: number) {
  'worklet';
  const elapsed = Math.min(run.total, Math.max(time, 0));
  return Math.min(run.length, run.slow * Math.min(elapsed, run.first) + run.fast * Math.max(0, elapsed - run.first));
}

export const photoTrial = { positionsMetres: [0.2, 0.4, 0.8], intervalSeconds: 0.25 } as const;

const legDistance = 18;
const target = 3;
const startingSpeed = 2;
export const averageSpeedChallenge = {
  legDistance,
  target,
  requiredSpeed: legDistance / ((2 * legDistance) / target - legDistance / startingSpeed),
};
