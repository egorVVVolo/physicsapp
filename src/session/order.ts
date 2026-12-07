// The order step: which row is the first one out of place. Pure, no React.
import type { OrderScreen } from '../content/types.ts';
import type { Outcome } from './logic.ts';

/** The first row that does not hold the right statement, or -1 when all are right. */
export function firstWrongRow(screen: OrderScreen, rows: (string | null)[]): number {
  return screen.steps.findIndex((s, i) => rows[i] !== s.id);
}

/** Checked orders only: one known statement in every row, with no duplicates. */
export function isCheckedOrder(screen: OrderScreen, raw: unknown): raw is string[] {
  if (!Array.isArray(raw) || raw.length !== screen.steps.length) return false;
  const allowed = new Set(screen.steps.map(step => step.id));
  return new Set(raw).size === allowed.size && raw.every(id => allowed.has(id));
}

export type OrderStatus = 'answering' | 'retry' | 'right' | 'revealed';

export function resumeOrder(screen: OrderScreen, savedRows: string[] | undefined, historicalMisses: readonly string[] | undefined,
  outcome: Outcome | undefined, tries: number): {
  rows: (string | null)[]; status: OrderStatus; misses: number; wrongFrom: number; pendingGrade: boolean;
} {
  const solution = screen.steps.map(step => step.id);
  const empty = solution.map(() => null);
  const valid = new Set(solution);
  // The old writer added exactly one ID per checked mistake, including repeated ones.
  const wrong = (historicalMisses ?? []).filter(id => valid.has(id));
  const misses = Math.min(wrong.length, tries);
  if (outcome === 'independent' || outcome === 'assisted') {
    return { rows: solution, status: 'right', misses, wrongFrom: -1, pendingGrade: false };
  }
  const badRow = isCheckedOrder(screen, savedRows) ? firstWrongRow(screen, savedRows) : -1;
  const checked = badRow >= 0 && savedRows?.[badRow] === wrong.at(-1) ? savedRows : undefined;
  if (outcome === 'revealed' || misses >= tries) {
    return { rows: checked ?? solution, status: 'revealed', misses, wrongFrom: checked ? badRow : 0, pendingGrade: outcome === undefined };
  }
  if (misses) {
    return { rows: checked ?? empty, status: 'retry', misses, wrongFrom: checked ? badRow : -1, pendingGrade: false };
  }
  return { rows: empty, status: 'answering', misses, wrongFrom: -1, pendingGrade: false };
}
