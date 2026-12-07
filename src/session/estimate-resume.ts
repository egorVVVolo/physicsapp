import type { EstimateScreen } from '../content/types.ts';
import type { Outcome } from './logic.ts';

export function isCheckedEstimate(screen: EstimateScreen, raw: unknown): raw is number {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= screen.scale.min && raw <= screen.scale.max;
}

/** A checked answer stays checked, even if an old save did not record its actual ruler position. */
export function resumeEstimate(screen: EstimateScreen, savedGuess: number | undefined, historicalMisses: readonly string[] | undefined,
  outcome: Outcome | undefined, judge: (guess: number) => Outcome) {
  if (outcome && isCheckedEstimate(screen, savedGuess) && judge(savedGuess) === outcome) {
    return { result: outcome, guess: savedGuess, pendingGrade: false };
  }
  // Before the checked position was saved, only genuine misses wrote a number to `wrong`.
  // In affected old runs a reload could append misleading later guesses. Use only the first
  // valid historical miss, never as the supposed guess for a correct result.
  const earlier = outcome !== 'independent' ? (historicalMisses ?? []).find(value =>
    /^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value) && isCheckedEstimate(screen, Number(value)) && judge(Number(value)) !== 'independent') : undefined;
  if (earlier !== undefined) {
    const guess = Number(earlier);
    const missed = judge(guess);
    if (missed !== 'independent' && (outcome === undefined || outcome === missed)) {
      return { result: outcome ?? missed, guess, pendingGrade: outcome === undefined };
    }
  }
  return { result: outcome, guess: undefined, pendingGrade: false };
}
