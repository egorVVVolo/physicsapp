import { questionIds, type Lesson } from '../content/types.ts';
import type { Run } from './logic.ts';

const originalWorkoutIds = ['inspection', 'encoder', 'sled', 'beacon', 'drop-data', 'film'];
const expandedWorkoutIds = ['same-speed-or-place', 'cp1-raw-axes', 'cp1-raw-g', 'cp1-trigger'];

/** Use a historical Workout's original questions only when its saved run identifies that edition. */
export function runSkillCheckIds(lesson: Lesson, run: Run): string[] {
  if (
    lesson.id === 'motion-workout'
    && originalWorkoutIds.every(id => Object.hasOwn(run.outcomes, id))
    && !expandedWorkoutIds.some(id =>
      Object.hasOwn(run.outcomes, id) || Object.hasOwn(run.marks, id) || Object.hasOwn(run.wrong, id))
  ) return [...originalWorkoutIds];
  return lesson.skillCheck.flatMap(questionIds);
}
