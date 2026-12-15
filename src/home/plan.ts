import type { Lesson } from '../content/types.ts';
import { continueInfo, nextLessonId, readyRefs, type Saved } from '../session/progress.ts';
import type { CourseState } from '../session/useCourseState.ts';

type HomeState = Pick<CourseState, 'started' | 'finished' | 'saved'>;

/** Only call once this visit's device read is ready. A viewed cover is not in started. */
export function homePlan(state: HomeState) {
  const { started, finished, saved } = state;
  let draft: string | undefined;
  let latest = -1;
  for (const { r } of readyRefs) {
    if (!started.has(r.id) || finished.has(r.id)) continue;
    const stamp = saved[r.id]?.updatedAt;
    // Older saves can have no timestamp; ties retain the course order.
    const time = stamp !== undefined && Number.isSafeInteger(stamp) && stamp > 0 ? stamp : 0;
    if (time <= latest) continue;
    draft = r.id;
    latest = time;
  }
  const lessonId = draft ?? nextLessonId(finished);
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
