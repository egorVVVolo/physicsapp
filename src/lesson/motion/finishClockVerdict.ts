import { averageSpeedChallenge as spec, type finishClock } from '../../physics/average-speed.ts';
import { checkMeasurement } from '../../session/measurement.ts';

export function clockNumber(value: number, precision = 4) {
  const rounded = Number(value.toPrecision(precision));
  return (rounded === value ? '' : '≈ ') + rounded;
}

export function finishClockVerdict(shot: ReturnType<typeof finishClock>) {
  // Judge using the same inclusive tolerance as the original numeric challenge.
  const ok = checkMeasurement(shot.secondSpeed + ' m/s', { value: spec.requiredSpeed, unit: 'm/s', tolerance: .001 });
  if (shot.finishTime === null) return { ok, finish: 'No finish' };
  const roundsToTarget = Number(shot.finishTime.toPrecision(4)) === shot.targetTime;
  const finish = clockNumber(shot.finishTime, !ok && roundsToTarget ? 6 : 4) + ' s finish';
  return { ok, finish };
}
