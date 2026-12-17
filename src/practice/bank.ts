// The question bank: every graded question of the finished lessons that makes sense on its own, without the story.
// Left out: the question that solves the lesson's puzzle ("Back to the …" needs the story), estimates (one slider,
// a feel for size), and exam-style cards (only in the mock set, whole).
import { lessons } from '../content/lessons.ts';
import { isQuestion, type ExamCardScreen, type Lesson, type Question } from '../content/types.ts';
import type { LessonState, Outcome } from '../session/logic.ts';
import { puzzleQuestionId } from '../session/puzzle.ts';

/** One question in practice. `key` is 'lessonId/screenId'. */
export type Item = { key: string; lessonId: string; screen: Question };

function questionsOf(lesson: Lesson): Item[] {
  const out: Item[] = [];
  const puzzle = puzzleQuestionId(lesson);
  for (const screen of [...lesson.story, ...lesson.skillCheck]) {
    if (!isQuestion(screen) || screen.id === puzzle || screen.kind === 'estimate' || (screen.kind === 'choice' && screen.revisitOf)) continue;
    out.push({ key: `${lesson.id}/${screen.id}`, lessonId: lesson.id, screen });
  }
  return out;
}

export function bankOf(lessonIds: Iterable<string>): Item[] {
  const out: Item[] = [];
  for (const id of lessonIds) if (lessons[id]) out.push(...questionsOf(lessons[id]));
  return out;
}

/** The review count and Memory write must agree on which questions a run included. */
export function runReviewAnswers(lesson: Lesson, state: LessonState): { key: string; outcome: Outcome }[] {
  return questionsOf(lesson).flatMap(({ key, screen }) => {
    // Older checkpoints can skip a question. Even a mark or a wrong pick
    // alone does not say whether the learner saw the answer.
    const outcome = state.outcomes[screen.id];
    return outcome === 'independent' || outcome === 'assisted' || outcome === 'revealed'
      ? [{ key, outcome }] : [];
  });
}

/** The exam-style cards of the finished lessons, for the end of a mock set. */
export function examCardsOf(lessonIds: Iterable<string>): { key: string; lessonId: string; screen: ExamCardScreen }[] {
  const out: { key: string; lessonId: string; screen: ExamCardScreen }[] = [];
  for (const lessonId of lessonIds) {
    for (const s of lessons[lessonId]?.skillCheck ?? []) if (s.kind === 'examCard') out.push({ key: `${lessonId}/${s.id}`, lessonId, screen: s });
  }
  return out;
}
