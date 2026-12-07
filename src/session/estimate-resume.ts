import type { EstimateScreen } from '../content/types.ts';
import type { Outcome } from './logic.ts';

export function isCheckedEstimate(screen: EstimateScreen, raw: unknown): raw is number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return false;
  const { min, max, step } = screen.scale;
  // Slider stores six decimal places, including a clamped endpoint. Accept only the
  // pointer's zero-based grid or the same increments from a keyboard endpoint.
  const epsilon = 0.0000005 + Number.EPSILON * Math.max(1, Math.abs(min), Math.abs(max)) * 4;
  if (raw < min - epsilon || raw > max + epsilon) return false;
  return [0, min, max].some(anchor => {
    const offset = raw - anchor;
    return Math.abs(offset - Math.round(offset / step) * step) <= epsilon;
  });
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
