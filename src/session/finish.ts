// Device storage has no cross-key transaction. Read everything that will be
// changed first, serialize finishes, and retry only writes not yet confirmed.
// The callback lives for this attempt only; a real replay creates a new one.
import { course } from '@/content/course';
import type { Lesson } from '@/content/types';
import { bankOf } from '@/practice/bank';
import type { checkedSet, PracticeResult } from '@/practice/checked-set';
import { recordAnswers, slipsOfPractice, slipsOfRun, type Memory, type Slip } from '@/practice/memory';
import { levelFinishOf } from './levels';
import { runOf, type LessonState, type Outcome, type Run } from './logic';
import { saveOnce } from './save-once';
import { currentRun, dayKey } from './streak';
import {
  loadFinishedLessons, loadLevelsDone, loadMemory, loadRuns, loadStreak, recordFinishedDay,
  saveFinishedLessons, saveLevelsDone, saveMemory, saveProgress, saveRuns, withStudyWrite,
} from './storage';

function prepareCards(answers: { key: string; outcome: Outcome }[], slips: Slip[], today: string) {
  return saveOnce(async (before: Memory) => {
    if (!answers.length) return before;
    const after = recordAnswers(before, answers, slips, today);
    await saveMemory(after);
    return after;
  });
}

export function preparePracticeFinish(set: ReturnType<typeof checkedSet>, result: PracticeResult, now = new Date()) {
  const today = dayKey(now);
  const answers = set.graded.map(it => ({ key: it.key, outcome: result.outcomes[it.key] }));
  const cards = prepareCards(answers, slipsOfPractice(set.graded, result.wrong, today), today);
  return () => withStudyWrite(async () => {
    const [before] = await Promise.all([loadMemory(true), set.complete ? loadStreak(true) : undefined]);
    const memory = await cards(before);
    // Stopping early keeps checked work but does not award completion credit.
    if (set.complete) await recordFinishedDay(now, true);
    return { memory, today };
  });
}

export function prepareLessonFinish(lesson: Lesson, state: LessonState, now = new Date()) {
  const today = dayKey(now);
  const run = runOf(lesson, state, now.getTime());
  const answers = bankOf([lesson.id]).map(it => ({ key: it.key, outcome: state.outcomes[it.screen.id] ?? 'revealed' }));
  const cards = prepareCards(answers, slipsOfRun(lesson, state.wrong, today), today);
  const addRun = saveOnce((runs: Run[]) => saveRuns(lesson.id, [...runs, run]));
  const register = saveOnce(async (finished: Set<string>) => {
    if (finished.has(lesson.id)) return false;
    await saveFinishedLessons(new Set([...finished, lesson.id]));
    return true;
  });
  const credit = saveOnce(() => recordFinishedDay(now, true));
  const celebrate = saveOnce(async (finished: Set<string>, shown: Set<string>) => {
    const candidate = levelFinishOf(lesson.id, finished, shown, {});
    if (!candidate) return null;
    const level = course.levels.find(l => l.id === candidate.levelId)!;
    const lastRuns = Object.fromEntries(await Promise.all(level.lessons.map(async x =>
      [x.id, x.id === lesson.id ? run : (await loadRuns(x.id)).at(-1)] as const)));
    const done = levelFinishOf(lesson.id, finished, shown, lastRuns);
    await saveLevelsDone(new Set([...shown, candidate.levelId]));
    return done;
  });

  return () => withStudyWrite(async () => {
    const [memory, runs, finished, shown] = await Promise.all([
      loadMemory(true), loadRuns(lesson.id, true), loadFinishedLessons(true), loadLevelsDone(), loadStreak(true),
    ]);
    await cards(memory);
    await addRun(runs);
    const firstTime = await register(finished);
    const streak = await credit();
    const levelFinish = await celebrate(new Set([...finished, lesson.id]), shown);
    // Retain the playable draft until the other records have been confirmed.
    await saveProgress(lesson, state, true);
    return {
      levelFinish, info: {
        at: run.at, firstTime,
        runBefore: currentRun(streak.before, today).count,
        runAfter: currentRun(streak.after, today).count,
        newDay: !streak.before.days.includes(today),
      },
    };
  });
}
