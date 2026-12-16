// A read-only view of completed lesson marks. Practice may change a recommendation,
// never the numerator or denominator of a saved lesson attempt.
import { course } from '../content/course.ts';
import { MECHANICS_ID } from '../content/courses.ts';
import { lessons } from '../content/lessons.ts';
import type { Lesson } from '../content/types.ts';
import { mapLessons } from '../map/states.ts';
import type { Run } from '../session/logic.ts';
import { isSelfMarked, pairedNumericChecks } from '../session/self-marking.ts';
import { runSkillCheckIds } from '../session/run-skill-check.ts';
import type { CourseState } from '../session/useCourseState.ts';

type Part = { id: string; earned: number; available: number };
export type CheckScore = {
  earned: number;
  available: number;
  percent: number;
  /** Number of distinct final parts with 0 < marks < maximum. */
  partial: number;
  /** Includes zero and partial marks. Not a count of submissions or wrong fields. */
  belowFull: number;
  full: boolean;
  parts: Part[];
};

function record(value: unknown): boolean {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** Use the actual historical question set. A corrupt or incomplete receipt
 * cannot support a percentage, even if the course still remembers completion. */
export function lastCheckScore(lesson: Lesson, run: Run | undefined): CheckScore | null {
  if (!run || (run.marks !== undefined && !record(run.marks))) return null;
  // loadRuns checks timestamps but very old or damaged records may lack
  // outcomes. An intact set of explicit marks is still sufficient.
  const saved = record(run.outcomes) ? run : { ...run, outcomes: {} as Run['outcomes'] };
  const ids = runSkillCheckIds(lesson, saved);
  if (!ids.length || new Set(ids).size !== ids.length) return null;
  const multiple = new Set(lesson.skillCheck.flatMap(screen => screen.kind === 'examCard'
    ? screen.parts.filter(p => p.marks !== 1).map(p => screen.id + '.' + p.id) : []));
  const parts: Part[] = [];
  let earned = 0, available = 0, partial = 0, belowFull = 0;
  for (const id of ids) {
    let got: number, worth: number;
    if (Object.hasOwn(run.marks ?? {}, id)) {
      const pair = run.marks[id];
      if (!Array.isArray(pair) || pair.length !== 2) return null;
      [got, worth] = pair;
      if (!Number.isSafeInteger(got) || !Number.isSafeInteger(worth) || worth <= 0 || got < 0 || got > worth) return null;
    } else {
      if (multiple.has(id) || pairedNumericChecks.has(lesson.id + '/' + id)) return null;
      const outcome = saved.outcomes[id];
      if (outcome !== 'independent' && outcome !== 'assisted' && outcome !== 'revealed') return null;
      got = outcome === 'independent' ? 1 : 0;
      worth = 1;
    }
    parts.push({ id, earned: got, available: worth });
    earned += got;
    available += worth;
    if (got < worth) belowFull++;
    if (got > 0 && got < worth) partial++;
  }
  if (!Number.isSafeInteger(available)) return null;
  return { earned, available, percent: Math.round(100 * earned / available), partial, belowFull, full: earned === available, parts };
}

export type LessonEvidence = {
  id: string;
  title: string;
  status: 'completed' | 'in-progress' | 'not-started' | 'locked';
  retrying: boolean;
  /** A saved finish alone does not grant access to new practice. */
  registered: boolean;
  score: CheckScore | null;
  hasSelfAssessment?: boolean;
};

export type LevelEvidence = {
  id: string;
  title: string;
  done: number;
  total: number;
  /** Prerequisite title for a wholly locked topic, otherwise null. */
  unlockBy: string | null;
  lessons: LessonEvidence[];
};

type EvidenceSource = Pick<CourseState, 'loaded' | 'finished' | 'started' | 'registeredFinished' | 'lastRuns'>;

/** All existing storage keys belong to Mechanics and Materials. Do not assign
 * them to another course, even if titles or local lesson ids happen to match. */
export function courseEvidence(state: EvidenceSource, courseId: string = MECHANICS_ID) {
  if (!state.loaded || courseId !== MECHANICS_ID) return null;
  const included = new Set<string>();
  const playable = course.levels.map(level => ({
    ...level,
    lessons: level.lessons.filter(ref => {
      if (!ref.ready || !Object.hasOwn(lessons, ref.id) || included.has(ref.id)) return false;
      included.add(ref.id);
      return true;
    }),
  }));
  const { list, unlockBy } = mapLessons(playable, { finished: state.finished, started: state.started, gold: () => false });
  const levels = playable.map(({ id, title }): LevelEvidence => {
    const rows = list.filter(row => row.levelId === id).map((row): LessonEvidence => {
      const completed = state.finished.has(row.id);
      const lesson = lessons[row.id];
      const score = completed ? lastCheckScore(lesson, state.lastRuns[row.id]) : null;
      return {
        id: row.id,
        title: row.title,
        status: completed ? 'completed' : row.started ? 'in-progress' : row.state === 'locked' ? 'locked' : 'not-started',
        retrying: completed && state.started.has(row.id),
        registered: state.registeredFinished.has(row.id),
        score,
        hasSelfAssessment: score?.parts.some(part => isSelfMarked(lesson, part.id)) ?? false,
      };
    });
    return {
      id, title,
      done: rows.filter(row => row.status === 'completed').length,
      total: rows.length,
      unlockBy: rows.length && rows.every(row => row.status === 'locked') ? unlockBy : null,
      lessons: rows,
    };
  });
  return { levels, total: list.length, done: levels.reduce((sum, level) => sum + level.done, 0) };
}

/** One real marked attempt from the displayed course. A draft, an unreadable
 * receipt, or a run unrelated to these rows is not a grade. */
export function latestMarkedResult(levels: readonly LevelEvidence[], lastRuns: EvidenceSource['lastRuns']) {
  let latest: { levelId: string; lessonId: string; title: string; earned: number; available: number; at: number } | null = null;
  for (const level of levels) {
    for (const lesson of level.lessons) {
      const at = lastRuns[lesson.id]?.at;
      if (lesson.status !== 'completed' || !lesson.score || at === undefined || !Number.isFinite(at) || at <= 0
        || (latest && latest.at >= at)) continue;
      latest = { levelId: level.id, lessonId: lesson.id, title: lesson.title, earned: lesson.score.earned, available: lesson.score.available, at };
    }
  }
  return latest;
}
