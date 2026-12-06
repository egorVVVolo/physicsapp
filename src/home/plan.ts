// Both Home actions use the same recommendation input. Even when a review comes first,
// the lesson underneath it should still return the learner to their unfinished work.
import { nextStep, type NextInput } from '../practice/memory.ts';

export function homePlan(input: NextInput, today: string) {
  const step = nextStep(input, today);
  return {
    lessonId: input.inProgress ?? input.nextLesson,
    priority: step.kind === 'review' || step.kind === 'practise' ? step : undefined,
  };
}
