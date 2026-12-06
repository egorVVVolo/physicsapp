import { workoutCarts } from '../physics/motion-workout.ts';

export type WorkoutDraft = { speedTime: string; positionTime: string };

export function workoutReading(text: string): number | undefined {
  const match = /^(\+?(?:\d+(?:[.,]\d*)?|[.,]\d+))(?:\s*s)?$/.exec(text.trim());
  if (!match) return undefined;
  const seconds = Number(match[1].replace(',', '.'));
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

export function gradeWorkoutReadings(draft: WorkoutDraft) {
  const speed = workoutReading(draft.speedTime);
  const position = workoutReading(draft.positionTime);
  const speedTime = speed !== undefined && Math.abs(speed - workoutCarts.equalSpeedTime) <= 0.1 + 1e-12;
  const positionTime = position !== undefined && Math.abs(position - workoutCarts.catchTime) <= 0.1 + 1e-12;
  return { speedTime, positionTime, marks: Number(speedTime) + Number(positionTime) };
}

export function readWorkoutDraft(saved?: string): WorkoutDraft {
  if (saved !== undefined) {
    try {
      const parsed: unknown = JSON.parse(saved);
      if (parsed !== null && typeof parsed === 'object'
        && 'speedTime' in parsed && typeof parsed.speedTime === 'string'
        && 'positionTime' in parsed && typeof parsed.positionTime === 'string') {
        return { speedTime: parsed.speedTime, positionTime: parsed.positionTime };
      }
    } catch {
      // Invalid draft JSON starts with empty inputs.
    }
  }
  return { speedTime: '', positionTime: '' };
}
