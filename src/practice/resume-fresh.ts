import { supportsFreshLesson } from '../content/practice/motion/fresh-skills.ts';
import { FRESH_COURSE_ID, freshItem, type FreshItem } from './fresh-bank.ts';
import type { FreshAttempt, FreshSession } from './fresh-state.ts';

function touched(attempt: FreshAttempt, item: FreshItem) {
  if (attempt.checks > 0 || attempt.usedHint) return true;
  const { screen } = item;
  // A real selection or typed draft counts. Reserving a card, browsing or
  // typing and clearing a value does not. Do not mark the draft here.
  return screen.kind === 'choice' ? screen.options.some(o => o.id === attempt.draft.choice)
    : Boolean(attempt.draft.value?.trim());
}

/** Pass a session returned by the saved-state validator, not route input.
 * A retired or unearned question must not turn into a replacement set on Home. */
export function isFreshResume(session: FreshSession | null, registered: ReadonlySet<string>): session is FreshSession {
  if (!session || session.courseId !== FRESH_COURSE_ID || (session.lessonId
    && (!registered.has(session.lessonId) || !supportsFreshLesson(session.skillId, session.lessonId)))) return false;
  const items = session.itemIds.map(freshItem);
  if (!items.every((item, index) => !!item && item.familyId === session.familyIds[index]
    && item.skillId === session.skillId && item.starter === session.starter
    && item.courseIds.includes(session.courseId) && item.prerequisites.every(id => registered.has(id)))) return false;
  return session.attempts.some((attempt, index) => {
    const item = items[index];
    return !!item && touched(attempt, item);
  });
}
