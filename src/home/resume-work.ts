import { lessons } from '../content/lessons.ts';
import { freshSkillTitle } from '../practice/fresh-bank.ts';
import type { FreshSession } from '../practice/fresh-state.ts';
import { eligibleLessons, mixView, type MixState } from '../practice/mixed-review.ts';
import { isFreshResume } from '../practice/resume-fresh.ts';
import { coverButtonLabel, itemsOf } from '../session/logic.ts';
import { readyRefs } from '../session/progress.ts';
import type { CourseState } from '../session/useCourseState.ts';
import { lessonPosition } from './plan.ts';

type Course = Pick<CourseState, 'registeredFinished' | 'saved'>;
type Snapshots = { fresh: FreshSession | null; mixed: MixState | null };
type Action = { key: string; title: string; position: string };
export type ResumeWork = Action & (
  | { kind: 'lesson'; lessonId: string }
  | { kind: 'fresh'; sessionId: string }
  | { kind: 'mixed'; mixId: string }
);

/** Operational candidates, not a calendar or a progress count. The normal
 * next lesson stays the hero. List Fresh, Mixed and replays in course order,
 * since the existing stores don't record comparable activity timestamps. */
export function resumeWork(course: Course, { fresh, mixed }: Snapshots, heroLessonId?: string): readonly ResumeWork[] {
  const { registeredFinished, saved } = course;
  const work: ResumeWork[] = [];
  if (isFreshResume(fresh, registeredFinished)) {
    const attempt = fresh.attempts[fresh.index];
    const checked = fresh.attempts.filter(it => it.checked).length;
    const position = !attempt.checked && attempt.checks > 0 ? 'Retry in progress'
      : checked ? `${checked} of ${fresh.itemIds.length} checked` : `Question ${fresh.index + 1} of ${fresh.itemIds.length}`;
    work.push({ kind: 'fresh', key: 'fresh:' + fresh.sessionId, sessionId: fresh.sessionId,
      title: freshSkillTitle(fresh.skillId), position });
  }
  if (mixed && mixed.stage !== 'complete' && (mixed.answers.length > 0 || mixed.draft !== null)) {
    const eligible = eligibleLessons(registeredFinished);
    if (eligible.length >= 2 && mixed.lessonIds.every(id => eligible.includes(id))) {
      const current = mixView(mixed);
      work.push({ kind: 'mixed', key: 'mixed:' + mixed.id, mixId: mixed.id,
        title: 'Mixed review', position: `Case ${current.index + 1} of ${current.total}` });
    }
  }
  for (const { r } of readyRefs) {
    const lessonId = r.id, lesson = lessons[lessonId];
    const draft = saved[lessonId];
    // All current first screens are introductions, briefs or local labs;
    // index zero is not a persisted answer. Registration distinguishes a
    // true replay from another first run (the ordinary Home decision).
    if (lessonId === heroLessonId || !registeredFinished.has(lessonId) || !draft
      || draft.finished || !Number.isInteger(draft.index) || draft.index <= 0 || draft.index >= itemsOf(lesson).length) continue;
    const section = coverButtonLabel(lesson, draft.index);
    const position = section === 'Continue · Skill check' ? 'Skill check'
      : section === 'Continue · Optional challenge' ? 'Optional challenge' : lessonPosition(lesson, draft).line;
    work.push({ kind:'lesson', key: 'lesson:' + lessonId, lessonId, title: r.title, position });
  }
  return work;
}
