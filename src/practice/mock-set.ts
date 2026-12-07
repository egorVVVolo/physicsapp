import { readyRefs } from '../session/progress.ts';
import { examCardsOf } from './bank.ts';

const QUESTION_LIMIT = 10;
const MOCK_AFTER = 3;

export function practiceLessonIds(finished: ReadonlySet<string>): string[] {
  return readyRefs.filter(({ r }) => finished.has(r.id)).map(({ r }) => r.id);
}

/** Shared by Revise's label and the route. An exam-style card stays whole, however many parts it has. */
export function mockSetPlan(done: readonly string[], bankSize: number) {
  const availableCards = examCardsOf(done);
  return { questions: Math.min(QUESTION_LIMIT, bankSize), cards: Math.min(1, availableCards.length), availableCards };
}

export function mockSetRow(finishedCount: number, plan: Pick<ReturnType<typeof mockSetPlan>, 'questions' | 'cards'>) {
  if (finishedCount < MOCK_AFTER) return { open: false, text: `Opens after ${MOCK_AFTER} lessons (${finishedCount} of ${MOCK_AFTER})` };
  const labels = [
    plan.questions ? `${plan.questions} ${plan.questions === 1 ? 'question' : 'questions'}` : '',
    plan.cards ? '1 exam card' : '',
  ].filter(Boolean);
  return labels.length ? { open: true, text: labels.join(' + ') } : { open: false, text: 'No mock questions available yet' };
}
