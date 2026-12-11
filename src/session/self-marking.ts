import type { Lesson } from '../content/types.ts';

// These have rubric-shaped catalogue entries but use a paired numeric grader in LessonPlayer.
export const pairedNumericChecks = new Set([
  'position-graph/sled-tangent',
  'motion-workout/same-speed-or-place',
  'one-clock/tray-transfer',
  'adding-vectors/scaled-route',
]);

export function isSelfMarked(lesson: Lesson | undefined, id: string): boolean {
  if (!lesson || pairedNumericChecks.has(lesson.id + '/' + id)) return false;
  const screen = lesson.skillCheck.find(screen => screen.id === id)
    ?? lesson.story.find(screen => screen.id === id);
  return screen?.kind === 'response' && 'criterion' in screen.answer;
}
