export type StripWidth = 1 | 2;

export const curveDuration = 4;

export function curveVelocity(time: number) {
  return 4 - time ** 2;
}

/** The true curve and a straight strip edge at the same instant, in m/s. */
export function stripReading(from: number, width: StripWidth) {
  const time = from + width / 2;
  return { time, line: (curveVelocity(from) + curveVelocity(from + width)) / 2, curve: curveVelocity(time) };
}

export function stripArea(from: number, width: StripWidth) {
  return (curveVelocity(from) + curveVelocity(from + width)) * width / 2;
}

export function curveEstimates(width: StripWidth) {
  let above = 0;
  let below = 0;
  for (let from = 0; from < curveDuration; from += width) {
    const area = stripArea(from, width);
    // Both strip widths split the trace at its only change of sign, at 2 s.
    if (area > 0) above += area;
    else below += area;
  }
  return { above, below, net: above + below };
}

export const curveDisplacement = (12 * curveDuration - curveDuration ** 3) / 3;

// The prompt specifies one-second trapezia so their sum is unambiguous,
// even though it estimates (rather than equals) the curved trace's area.
export function stripEstimateReading(value: number) {
  const fine = curveEstimates(1);
  if (value === fine.net) return 'correct';
  if (value === curveEstimates(2).net) return 'coarse';
  if (value === fine.above - fine.below) return 'distance';
  if (value === -fine.net) return 'sign';
  if (value === fine.above) return 'above';
  if (value === fine.below) return 'below';
  if (Math.abs(value - curveDisplacement) < 0.01) return 'curve';
  return 'other';
}
