import { fitReading } from '../physics/material-depth.ts';
import { fixed } from '../physics/format.ts';

/** The area belongs to the slider and the limit belongs to the instruction. */
export function spacerFitDisplay(area: number, limit: number) {
  const { shortening, fits } = fitReading(area, limit);
  return { travel: fixed(shortening, 3) + ' mm', verdict: fits ? 'Fits' : 'Too much travel', fits };
}
