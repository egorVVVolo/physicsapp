// The Revise tab's level practice rows, open once a lesson from that level is finished.
import { course } from '../content/course.ts';
import { bankOf } from './bank.ts';

export const LEVEL_SET = 6; // questions in a level's practice

export type LevelRow = { levelId: string; title: string; open: boolean; questions: number; lessonsDone: number };

export function levelRows(finished: Set<string>): LevelRow[] {
  return course.levels.map((l) => {
    const done = l.lessons.filter((r) => r.ready && finished.has(r.id)).map((r) => r.id);
    return { levelId: l.id, title: l.title, open: done.length > 0, questions: Math.min(LEVEL_SET, bankOf(done).length), lessonsDone: done.length };
  });
}

/** "6 questions · 2 lessons done" or "Finish a lesson in Motion first". */
export function levelLine(r: LevelRow): string {
  if (!r.open) return `Finish a lesson in ${r.title} first`;
  return `${r.questions} questions · ${r.lessonsDone} ${r.lessonsDone === 1 ? 'lesson' : 'lessons'} done`;
}
