// What the Me tab says, as pure functions: the current week for the streak widget, the line under the level columns and
// the word for each lesson in a level's section.
import type { PuckState } from '../map/states.ts';
import type { TopicState } from '../practice/memory.ts';
import { addDays, dayNumber, type Streak } from './streak.ts';

export type WeekDay = { key: string; letter: string; name: string; done: boolean; today: boolean; future: boolean };

const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** The calendar week of `today`, Monday first: which days had a lesson or a review. */
export function weekOf(streak: Streak, today: string): WeekDay[] {
  const [y, m, d] = today.split('-').map(Number);
  const monday = addDays(today, -((new Date(y, m - 1, d).getDay() + 6) % 7));
  const done = new Set(streak.days);
  return NAMES.map((name, i) => {
    const key = addDays(monday, i);
    return { key, letter: name[0], name, done: done.has(key), today: key === today, future: dayNumber(key) > dayNumber(today) };
  });
}

/** The streak's two lines: "6 days" / "in a row", or what to do when there is no run right now. */
export function streakWords(count: number, everActive: boolean): { big: string; small: string } {
  if (count > 0) return { big: count === 1 ? '1 day' : `${count} days`, small: 'in a row' };
  return everActive ? { big: 'Paused', small: 'a lesson or a review restarts it' } : { big: 'No streak yet', small: 'finish a lesson to start one' };
}

type LevelCount = { title: string; done: number; total: number };

/** "Motion done", "Motion and Forces done", "3 levels done". */
function doneWords(levels: LevelCount[]): string | null {
  const done = levels.filter((l) => l.total > 0 && l.done === l.total);
  if (done.length === 0) return null;
  if (done.length > 2) return `${done.length} levels done`;
  return `${done.map((l) => l.title).join(' and ')} done`;
}

/**
 * Under the columns: "8 of 24 lessons", then which levels are done, where the learner is now and the days to the exam.
 * The exam keeps together on one line (no-break spaces).
 */
export function courseCaption(levels: LevelCount[], examDays: number | null): { main: string; parts: string[] } {
  const done = levels.reduce((n, l) => n + l.done, 0);
  const total = levels.reduce((n, l) => n + l.total, 0);
  const parts: string[] = [];
  if (done === 0) parts.push(`Start with ${levels[0].title}`);
  else if (done < total) {
    const finished = doneWords(levels);
    if (finished) parts.push(finished);
    const now = levels.find((l) => l.done > 0 && l.done < l.total);
    if (now) parts.push(now.done * 2 === now.total ? `${now.title} half way` : `${now.title} ${now.done} of ${now.total}`);
    else {
      const next = levels.find((l) => l.done < l.total);
      if (next) parts.push(`${next.title} next`);
    }
  }
  if (examDays !== null && examDays > 0) parts.push(`exam in ${examDays} ${examDays === 1 ? 'day' : 'days'}`.replaceAll(' ', ' '));
  return { main: done === total ? `All ${total} lessons done` : `${done} of ${total} lessons`, parts };
}

export type LessonWord = 'Secure' | 'Learning' | 'Fading' | 'In progress' | 'Not started' | 'Locked';

/**
 * The one word beside a lesson. A finished lesson says how well it is remembered (from the memory model); the others
 * say where they stand on the map. No percentages.
 */
export function lessonWord(puck: PuckState, started: boolean, memory: TopicState): LessonWord {
  if (puck === 'done' || puck === 'gold') return memory === 'secure' ? 'Secure' : memory === 'fading' ? 'Fading' : 'Learning';
  if (started) return 'In progress';
  return puck === 'locked' ? 'Locked' : 'Not started';
}

/** How much smaller the columns are once they stand in a row. */
export const ROW_SCALE = 0.8;

/**
 * Where six columns stand when they level out into a row, `room` pt wide: spread evenly with the first and last at the
 * edges (but never further apart than a column and a little air), centred. `column`: a column's width at full size.
 * Returns each one's middle, and the row's left and right edges.
 */
export function rowPlaces(count: number, room: number, column: number, scale = ROW_SCALE, minTarget = 0): { xs: number[]; left: number; right: number } {
  const w = column * scale;
  const target = Math.min(room / count, Math.max(w, minTarget));
  const step = count > 1 ? Math.min((room - target) / (count - 1), Math.max(w + 10, target)) : 0;
  const left = (room - (step * (count - 1) + w)) / 2;
  return { xs: Array.from({ length: count }, (_, i) => left + w / 2 + i * step), left, right: room - left };
}
