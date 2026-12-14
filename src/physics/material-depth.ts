// Display experiments. Inputs in the labelled instrument units, SI inside
// the mechanics models. None of these trials counts as a graded attempt.
import { hookeForce } from './springs.ts';
import { springEnergy } from './elastic.ts';
import { compressedBlock, cycleSamples } from './material-trials.ts';

export const ALIGN_EXTENSION_CM = 8;
export function springContact(settled: number, actual: number, targetCm = ALIGN_EXTENSION_CM,
  motion?: { speed: number; omega: number }) {
  // At a fast crossing the position alone looks perfect. The remaining
  // mechanical energy bounds every later excursion by hypot(x−x₀, v/ω).
  const excursion = Math.hypot(actual - settled, motion ? motion.speed / motion.omega : 0);
  return Math.abs(settled - targetCm / 100) < 1e-9 &&
    excursion < 0.0007;
}

export const PRESS_LIMIT_MM = 0.030;
export function fitReading(area: number, limit = PRESS_LIMIT_MM) {
  const block = compressedBlock(area);
  return { ...block, fits: block.shortening <= limit };
}

export const releaseReadings = [
  cycleSamples[3],
  { load: 3.5, peak: 0.90, after: 0 }, // separate fresh strip, not interpolated
  cycleSamples[4],
];
export function releaseTrial(load: number) {
  return releaseReadings[Math.min(Math.max(0, Math.round((load - 3) * 2)), releaseReadings.length - 1)];
}

export function compareSpringStops(kA: number, kB: number, xA: number, mix: number) {
  const sample = (k: number, x: number) => ({ x, force: hookeForce(k,x), work: springEnergy(k,x) });
  const a = sample(kA,xA);
  const match = a.force / kB;
  const x = mix <= 0 ? match : mix >= 1 ? xA : match + (xA - match) * mix;
  const b = sample(kB,x);
  return { a, b, winner: Math.abs(a.work - b.work) < 1e-9 ? 'equal' : a.work > b.work ? 'A' : 'B' };
}
