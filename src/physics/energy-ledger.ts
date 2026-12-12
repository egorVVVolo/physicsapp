// WPH11 #20–22. One complete job; electrical input is the only supply.
// Question records contain the readings, never a precomputed result.
import { efficiency, power } from './power.ts';

export const loads = {
  lift: { inputJ: 2400, supportJ: 360, dissipatedJ: 240 },
  carrier: { inputJ: 1500, supportJ: 270, dissipatedJ: 180 },
} as const;
export const pairs = {
  drives: { inputJ: 4000, a: { usefulW: 480, seconds: 5 }, b: { usefulW: 320, seconds: 10 } },
  pumps: { inputJ: 5000, a: { usefulW: 240, seconds: 15 }, b: { usefulW: 400, seconds: 8 } },
} as const;

export type Load = keyof typeof loads;
export type Pair = keyof typeof pairs;
type Motor = { usefulW: number; seconds: number };
const positive = (n: number) => Number.isFinite(n) && n > 0;
const greater = (a: number, b: number) => a > b ? 'A' : b > a ? 'B' : 'tie';
function percentOf(usefulJ: number, inputJ: number) {
  const share = efficiency(usefulJ, inputJ);
  // Keep exact whole percentages (e.g. 2240/4000 × 100) without rounding other results.
  const whole = Math.round(share * 100);
  return whole / 100 === share ? whole : share * 100;
}

/** Raising the tray or accelerating the carrier stores energy, but is not the useful job here. */
export function solveLoad({ inputJ, supportJ, dissipatedJ }: { inputJ: number; supportJ: number; dissipatedJ: number }) {
  const usefulJ = inputJ - supportJ - dissipatedJ;
  if (!positive(inputJ) || ![supportJ, dissipatedJ, usefulJ].every(j => Number.isFinite(j) && j >= 0))
    throw new RangeError('Impossible energy balance');
  return { usefulJ, percent: percentOf(usefulJ, inputJ), includingSupport: percentOf(usefulJ + supportJ, inputJ) };
}

/** Output power is constant while running. Average input power uses that motor’s own interval. */
export function solvePair(run: { inputJ: number; a: Motor; b: Motor }) {
  const { inputJ } = run;
  function lane({ usefulW, seconds }: Motor) {
    const usefulJ = usefulW * seconds;
    const inputW = power(inputJ, seconds);
    if (![inputJ, usefulW, seconds, usefulJ, inputW].every(positive) || usefulJ > inputJ)
      throw new RangeError('Impossible drive run');
    return { usefulJ, percent: percentOf(usefulJ, inputJ), inputW };
  }
  const a = lane(run.a);
  const b = lane(run.b);
  return { a, b, faster: greater(run.a.usefulW, run.b.usefulW), moreEfficient: greater(a.usefulJ, b.usefulJ) };
}
