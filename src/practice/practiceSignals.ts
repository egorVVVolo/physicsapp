import type { FreshSkillId } from './fresh-bank.ts';
import type { FreshAttempt, FreshResult } from './fresh-state.ts';

type Evidence = Pick<FreshResult, 'skillId' | 'starter' | 'finishedAt'> & {
  attempts: ReadonlyArray<Pick<FreshAttempt, 'itemId' | 'outcome'>>;
};

/** Separate practice evidence informs recommendations, never the original lesson mark. */
export function practiceSignals(history: readonly Evidence[]) {
  const lastPractised: Partial<Record<FreshSkillId, number>> = {};
  const lastMissAt: Partial<Record<FreshSkillId, number>> = {};
  const independentBySkill = new Map<FreshSkillId, Map<string, number>>();
  for (const result of history) {
    if (result.starter) continue;
    const { skillId: id, finishedAt: when } = result;
    lastPractised[id] = Math.max(lastPractised[id] ?? 0, when);
    const independent = independentBySkill.get(id) ?? new Map<string, number>();
    for (const attempt of result.attempts) {
      if (attempt.outcome === 'independent') {
        independent.set(attempt.itemId, Math.max(independent.get(attempt.itemId) ?? 0, when));
      } else if (attempt.outcome && attempt.outcome !== 'corrected') {
        lastMissAt[id] = Math.max(lastMissAt[id] ?? 0, when);
      }
    }
    independentBySkill.set(id, independent);
  }
  const independentAt = Object.fromEntries([...independentBySkill].map(([id, items]) =>
    [id, [...items.values()].sort((a, b) => a - b)],
  )) as Partial<Record<FreshSkillId, number[]>>;
  return { independentAt, lastMissAt, lastPractised };
}
