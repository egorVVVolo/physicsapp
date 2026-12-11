import type { Lesson } from '../content/types.ts';
import { bankOf } from '../practice/bank.ts';
import { pickReview } from '../practice/memory.ts';
import { practiceLessonIds } from '../practice/mock-set.ts';
import { continueInfo, nextLessonId, readyRefs, type Saved } from '../session/progress.ts';
import type { CourseState } from '../session/useCourseState.ts';

type HomeState = Pick<CourseState, 'started' | 'finished' | 'registeredFinished' | 'memory'>;

/** Only call once this visit's device read is ready. A viewed cover is not in started. */
export function homePlan(state: HomeState, today: string) {
  const { started, finished } = state;
  const draft = readyRefs.find(({ r }) => started.has(r.id) && !finished.has(r.id));
  const lessonId = draft?.r.id ?? nextLessonId(finished);
  if (lessonId) return { kind: 'lesson' as const, lessonId };

  // Practice reads registered finishes, not inferred lesson completions. A web tab
  // checkpoint is only resumable on reload of that set, never on entry from Home.
  const bank = bankOf(practiceLessonIds(state.registeredFinished));
  return { kind: 'complete' as const, practiceAvailable: pickReview(state.memory, bank, today).length > 0 };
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
