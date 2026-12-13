import type { EstimateScreen } from '../content/types.ts';
import type { Outcome } from './logic.ts';

/** A few units of float rounding; never a part of a slider division. */
export const estimateRoundoff = (a: number, b: number) => Number.EPSILON * 8 * Math.max(1, Math.abs(a), Math.abs(b));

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
  // Preserve only *issued* assistance on the old floating-point boundary
  // (e.g. 1.4 m against 1.2000000000000002 ± 0.1 m). The old strict
  // inequality is important: unrelated stale guesses are still rejected.
  const asIssued = (x: number) => {
    const current = judge(x);
    const gap = 2 * screen.tolerance - Math.abs(x - screen.answer);
    return outcome === 'assisted' && current === 'revealed' && gap > 0 &&
      gap <= estimateRoundoff(x, screen.answer) ? outcome : current;
  };
  if (outcome && isCheckedEstimate(screen, savedGuess) && asIssued(savedGuess) === outcome) {
    return { result: outcome, guess: savedGuess, pendingGrade: false };
  }
  // Before the checked position was saved, only genuine misses wrote a number to `wrong`.
  // In affected old runs a reload could append misleading later guesses. Use only the first
  // valid historical miss, never as the supposed guess for a correct result.
  const earlier = outcome !== 'independent' ? (historicalMisses ?? []).find(value =>
    /^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value) && isCheckedEstimate(screen, Number(value)) && judge(Number(value)) !== 'independent') : undefined;
  if (earlier !== undefined) {
    const guess = Number(earlier);
    const missed = asIssued(guess);
    if (missed !== 'independent' && (outcome === undefined || outcome === missed)) {
      return { result: outcome ?? missed, guess, pendingGrade: outcome === undefined };
    }
  }
  return { result: outcome, guess: undefined, pendingGrade: false };
}
