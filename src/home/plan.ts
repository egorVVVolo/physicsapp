import type { Lesson } from '../content/types.ts';
import { continueInfo, nextLessonId, readyRefs, type Saved } from '../session/progress.ts';
import type { CourseState } from '../session/useCourseState.ts';

type HomeState = Pick<CourseState, 'started' | 'finished'>;

/** Only call once this visit's device read is ready. A viewed cover is not in started. */
export function homePlan(state: HomeState) {
  const { started, finished } = state;
  const draft = readyRefs.find(({ r }) => started.has(r.id) && !finished.has(r.id));
  const lessonId = draft?.r.id ?? nextLessonId(finished);
  if (lessonId) return { kind: 'lesson' as const, lessonId };

  return { kind: 'complete' as const };
}

export function lessonPosition(lesson: Lesson, saved: Saved | undefined) {
  const info = continueInfo(lesson, saved);
  if (!info.started) return { action: 'Start', line: `About ${lesson.minutes} min` };
  const line = info.chapters ? `Chapter ${info.chapter} of ${info.chapters}` : `Step ${info.step} of ${info.steps}`;
  return { action: 'Continue', line };
}

/** Local midnight changes the streak; the other boundaries only change the greeting. */
export function nextClockChange(now: Date) {
  const hour = now.getHours();
  const next = hour < 5 ? 5 : hour < 12 ? 12 : hour < 18 ? 18 : 24;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), next).getTime();
}
