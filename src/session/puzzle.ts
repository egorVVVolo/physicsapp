import { isQuestion, type Lesson, type Question } from '../content/types.ts';

/** Historical Practice exclusion. Changing this can invalidate an issued set.
 * Do not use it to identify when the learner has solved the opening puzzle. */
export function puzzleQuestionId(lesson: Lesson): string | undefined {
  const from = lesson.story.findIndex((s) => s.id === lesson.chapters[2]?.from);
  if (from < 0) return undefined;
  return lesson.story.slice(from).find(isQuestion)?.id;
}

// These early returns predate revisitOf. Keep the link separate from the
// authored screen: saved Practice checkpoints fingerprint its exact JSON.
const earlyReturns = new Map([
  ['work', 'hook-again'],              // Suitcase, not the ramp
  ['ke-gpe', 'ratio'],                // Relative work, not the value in J
  ['conservation', 'hook-again'],      // All three stones, not just B
  ['hooke', 'half'],                  // Extension, not stiffness
  ['material-graphs', 'left-strain'],  // Residual strain, not extension
]);

/** Use the same evidence for the in-lesson celebration and prediction recap. */
export function puzzleMoment(lesson: Lesson): Question | undefined {
  const opening = lesson.story.find(s => s.kind === 'predict');
  if (opening) {
    const linked = lesson.story.find(s => 'revisitOf' in s && s.revisitOf === opening.id);
    if (linked && isQuestion(linked)) return linked;
  }
  const id = earlyReturns.get(lesson.id) ?? puzzleQuestionId(lesson);
  const screen = lesson.story.find(s => s.id === id);
  return screen && isQuestion(screen) ? screen : undefined;
}
