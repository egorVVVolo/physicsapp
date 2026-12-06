import { tripAcceleration, tripDuration, tripPosition, tripVelocity, type Trip } from './kinematics.ts';

export const reversalDemo: Trip = { u: 4, phases: [{ dt: 3, a: -2 }] };
export const reversalDemoEnd = tripDuration(reversalDemo);

export function reversalFrame(t: number) {
  const position = tripPosition(t, reversalDemo);
  const velocity = tripVelocity(t, reversalDemo);
  return {
    position, velocity,
    acceleration: tripAcceleration(t, reversalDemo),
    change: velocity - reversalDemo.u,
    direction: velocity > 0 ? 'east' : velocity < 0 ? 'west' : 'stopped',
  } as const;
}

/** Time of the first turn within a phase of a continuous velocity trace. */
export function turnInsidePhase(trip: Trip): number | undefined {
  let t = 0;
  for (const phase of trip.phases) {
    const start = tripVelocity(t, trip);
    const end = tripVelocity(t + phase.dt, trip);
    if (start * end < 0) return t - start / phase.a;
    t += phase.dt;
  }
}

export type Prediction = 'east' | 'stopped' | 'west';
export type AccelerationGraphDraft = { prediction?: Prediction; time: number; completed: boolean };

export function readAccelerationGraphDraft(saved?: string): AccelerationGraphDraft {
  try {
    const draft = JSON.parse(saved ?? '{}') as Partial<AccelerationGraphDraft> | null;
    if (draft && (draft.prediction === 'east' || draft.prediction === 'stopped' || draft.prediction === 'west')) {
      const { time } = draft;
      if (typeof time === 'number' && Number.isInteger(time) && time >= 0 && time <= reversalDemoEnd) {
        return { prediction: draft.prediction, time, completed: time === reversalDemoEnd || draft.completed === true };
      }
    }
  } catch { /* malformed or unavailable draft */ }
  return { time: 0, completed: false };
}
