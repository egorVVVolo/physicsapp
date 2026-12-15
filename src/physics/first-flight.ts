/** Two simultaneous releases from rest vertically, with no drag. Write time
 * as a fraction t of the free-fall time T. The fraction fallen is
 * (½g(tT)²)/(½gT²) = t². Across is measured in ordinary-launch ranges uT;
 * doubling u doubles the range but does not change T. Stop at first contact. */
export function flightAt(time: number, fast: boolean) {
  'worklet';
  const t = Math.max(0, Math.min(1, time));
  return { down: t * t, across: t * (fast ? 2 : 1) };
}
