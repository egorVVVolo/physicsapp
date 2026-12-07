import { questionIds, type Lesson } from '../content/types.ts';
import type { Run } from './logic.ts';

const originalWorkoutIds = ['inspection', 'encoder', 'sled', 'beacon', 'drop-data', 'film'];
const originalPositionIds = ['stop-at-seven', 'sled-tangent'];
const originalAccelerationIds = ['without-time', 'gate', 'assume'];
const interimAccelerationIds = [...originalAccelerationIds, 'westbound-gate'];
export const workoutReplacement = { retired: 'cp1-raw-axes', current: 'runway-clearance' } as const;

const hasEvidence = (run: Run, id: string) =>
  Object.hasOwn(run.outcomes, id) || Object.hasOwn(run.marks ?? {}, id) || Object.hasOwn(run.wrong ?? {}, id);

function earlierSet(run: Run, current: string[], ids: string[]) {
  return ids.every(id => Object.hasOwn(run.outcomes, id))
    && !current.some(id => !ids.includes(id) && hasEvidence(run, id));
}

/** The checks an actual finished historical run could take, without awarding any new outcomes. */
export function runSkillCheckIds(lesson: Lesson, run: Run): string[] {
  const current = lesson.skillCheck.flatMap(questionIds);
  if (lesson.id === 'motion-workout') {
    const { retired, current: replacement } = workoutReplacement;
    if (Object.hasOwn(run.outcomes, retired) && !hasEvidence(run, replacement)) {
      return current.map(id => id === replacement ? retired : id);
    }
    if (!hasEvidence(run, retired) && earlierSet(run, current, originalWorkoutIds)) return originalWorkoutIds;
  }
  if (lesson.id === 'position-graph' && earlierSet(run, current, originalPositionIds)) return originalPositionIds;
  if (lesson.id === 'constant-acceleration') {
    if (earlierSet(run, current, interimAccelerationIds)) return interimAccelerationIds;
    if (earlierSet(run, current, originalAccelerationIds)) return originalAccelerationIds;
  }
  return current;
}
