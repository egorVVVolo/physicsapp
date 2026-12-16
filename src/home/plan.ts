import type { Lesson } from '../content/types.ts';
import { chapterOf, itemsOf } from '../session/logic.ts';
import { nextLessonId, readyRefs, type Saved } from '../session/progress.ts';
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

/** Describe the page Continue really opens. The chapter bars separately keep
 * their completed state in Skill check; they aren't a location indicator. */
export function lessonPosition(lesson: Lesson, saved: Saved | undefined) {
  const index = saved && !saved.finished ? saved.index : 0;
  if (!(index > 0)) return { action: 'Start', line: `About ${lesson.minutes} min` };

  const item = itemsOf(lesson)[index];
  let line: string;
  if (!item) line = 'Saved lesson'; // No precise location can be inferred from a bad index.
  else if (item.kind === 'checkIntro' || item.phase === 'check') line = 'Skill check';
  else if (item.screen === lesson.challenge) line = 'Optional challenge';
  else {
    const chapter = chapterOf(lesson, index);
    if (chapter !== null) line = `Chapter ${chapter + 1} of ${lesson.chapters.length}`;
    else switch (item.screen.kind) {
      case 'intro': case 'text': line = 'In the lesson'; break;
      case 'predict': line = 'Prediction'; break;
      case 'lab': case 'explore': line = 'Experiment'; break;
      case 'worked': line = 'Worked example'; break;
      default: line = 'Lesson practice';
    }
  }
  return { action: 'Continue', line };
}

/** Local midnight changes the streak; the other boundaries only change the greeting. */
export function nextClockChange(now: Date) {
  const hour = now.getHours();
  const next = hour < 5 ? 5 : hour < 12 ? 12 : hour < 18 ? 18 : 24;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), next).getTime();
}
