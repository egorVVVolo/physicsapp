import { questionIds, type Lesson } from '../../content/types.ts';
import { checkForPart, quickCheckById, type QuickCheck } from '../../me/quickChecks.ts';
import type { LessonState } from '../../session/logic.ts';
import { pairedNumericChecks } from '../../session/self-marking.ts';
import { motionChecks } from './motion.ts';
import { postMotionChecks } from './post-motion.ts';

const examples = [...motionChecks, ...postMotionChecks];
const byPart = new Map(examples.flatMap(example => example.sources.map(key => [key, example] as const)));
const byId = new Map(examples.map(example => [example.id, example] as const));

/** Lesson-specific examples can sharpen an existing link without changing Me. */
export function checkForLessonPart(key: string): QuickCheck | undefined {
  return byPart.get(key) ?? checkForPart(key);
}

/** Bookmarks name public authored examples only, never a marked attempt. */
export function exampleById(id: unknown): QuickCheck | undefined {
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) return;
  return quickCheckById(id) ?? byId.get(id);
}

function belowFull(mark: unknown, worth: number, paired: boolean) {
  return Array.isArray(mark) && mark.length === 2 && mark.every(Number.isSafeInteger)
    && (mark[1] === worth || (paired && mark[1] === 1)) // Some paired checks were originally one mark.
    && mark[0] >= 0 && mark[0] < mark[1];
}

/** Select from real checked final parts only. A retired item, a story retry, or
 * a missing grade cannot tell us what this learner needs to work on. */
export function lessonCheck(lesson: Lesson, state: LessonState): QuickCheck | undefined {
  if (!state.finished) return;
  let assisted: QuickCheck | undefined;
  let marked: QuickCheck | undefined;
  const parts = lesson.skillCheck.flatMap(screen => screen.kind === 'examCard'
    ? screen.parts.map(part => ({ id: screen.id + '.' + part.id, worth: part.marks, paired: false }))
    : questionIds(screen).map(id => {
        const paired = pairedNumericChecks.has(lesson.id + '/' + id);
        return { id, worth: paired ? 2 : 1, paired };
      }));
  for (const { id, worth, paired } of parts) {
    const outcome = Object.hasOwn(state.outcomes, id) ? state.outcomes[id] : undefined;
    if (outcome !== undefined && outcome !== 'revealed' && outcome !== 'assisted') continue;
    const recordedMark = state.marks !== undefined && Object.hasOwn(state.marks, id);
    if (recordedMark && !belowFull(state.marks?.[id], worth, paired)) continue;
    if (!outcome && !recordedMark) continue;

    const example = checkForLessonPart(lesson.id + '/' + id);
    if (!example) continue;
    if (outcome === 'revealed') return example;
    if (outcome === 'assisted') assisted ??= example;
    else marked ??= example;
  }
  return assisted ?? marked;
}
