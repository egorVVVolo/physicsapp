// Progress over the whole course, as pure functions for the tabs (Home, Revise, Me): the next lesson, how far into it,
// the levels at a glance and the lesson stamps.
import { course } from '../content/course.ts';
import { lessons } from '../content/lessons.ts';
import { type Lesson } from '../content/types.ts';
import { chapterOf, chapterShares, itemsOf, type Outcome, type Run } from './logic.ts';
import { runSkillCheckIds } from './run-skill-check.ts';
import { dayNumber } from './streak.ts';

/** What is saved for one lesson: where the learner is, and whether it is finished now. */
export type Saved = { index: number; finished: boolean; updatedAt?: number };

export const readyRefs = course.levels.flatMap((l) => l.lessons.map((r) => ({ r, levelId: l.id }))).filter((x) => x.r.ready && lessons[x.r.id]);

/** The next lesson to do: the first in course order that was never finished. Undefined when all are done. */
export function nextLessonId(finished: Set<string>): string | undefined {
  return readyRefs.find((x) => !finished.has(x.r.id))?.r.id;
}

/** Where a learner stands, using their next saved screen (not the last one completed). */
export function continueInfo(lesson: Lesson, saved: Saved | undefined): { started: boolean; chapter: number; chapters: number; shares: number[]; minutesLeft: number; step: number; steps: number } {
  const total = itemsOf(lesson).length;
  const index = saved && !saved.finished ? saved.index : 0;
  const chapter = chapterOf(lesson, Math.min(index, lesson.story.length - 1)) ?? lesson.chapters.length - 1;
  const left = Math.max(1, Math.round(lesson.minutes * (1 - index / total)));
  return { started: index > 0, chapter: chapter + 1, chapters: lesson.chapters.length, shares: chapterShares(lesson, index), minutesLeft: left, step: Math.min(total, index + 1), steps: total };
}

/** The words beside the chapter bars under the lesson's title on Home. */
export function continueLine(lesson: Lesson, saved: Saved | undefined): string {
  const c = continueInfo(lesson, saved);
  if (!c.started) return `~${lesson.minutes} min`;
  const where = c.chapters ? `Chapter ${c.chapter} of ${c.chapters}` : `Step ${c.step} of ${c.steps}`;
  return `${where} · ~${c.minutesLeft} min left`;
}

/** Each level with how many of its lessons are finished. */
export function levelCounts(finished: Set<string>): { levelId: string; title: string; done: number; total: number }[] {
  return course.levels.map((l) => {
    const ready = l.lessons.filter((r) => r.ready);
    return { levelId: l.id, title: l.title, done: ready.filter((r) => finished.has(r.id)).length, total: ready.length };
  });
}

/** "Good morning" 5–12 h, "Good afternoon" 12–18 h, "Good evening" otherwise. */
export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/** "Sunday, 22 November". */
export function longDate(d: Date): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]}`;
}

/** One of the items, the same one all day long and another the next day. */
export function pickOfDay<T>(items: T[], today: string): T | undefined {
  if (items.length === 0) return undefined;
  return items[((dayNumber(today) % items.length) + items.length) % items.length];
}

// ── Stamps ──────────────────────────────────────────────────────────────────────────────────

export type Stamp = 'independent' | 'assisted' | 'revealed' | 'none';

/** The stamp a run earned: gold when every Skill check answer was right first time, grey when most were shown. */
export function stampOf(lessonId: string, run: Run | undefined): Stamp {
  const lesson = lessons[lessonId];
  // A historical receipt can still have marks and a timestamp but no outcomes.
  // It counts as completed, not as evidence of independent answers.
  if (!lesson || !run?.outcomes || typeof run.outcomes !== 'object' || Array.isArray(run.outcomes)) return 'none';
  const outcomes = runSkillCheckIds(lesson, run).map((id) => run.outcomes[id]);
  if (outcomes.every((o) => o === 'independent')) return 'independent';
  return outcomes.filter((o) => o === 'revealed').length * 2 > outcomes.length ? 'revealed' : 'assisted';
}
