// CP2 extension. These are simulated split durations, not readings of a running clock.
// The timing and force cut-offs are lab conventions for this exercise, not laws of flow.
import { parseSignedNumber } from './force-direction.ts';
import { sphereUpthrust, sphereWeight, stokesDrag, stokesTerminal, viscosityFromFall } from './viscosity.ts';

export const trace = {
  gapCm: 4, diameterMm: 3, rhoSolid: 3200, rhoLiquid: 1200, g: 9.81, temperatureC: 20,
  R: [3.20, 4.80, 4], S: [4, 4, 4], repeatS: [4.01, 3.99, 4],
  large: { diameterMm: 12, times: [0.320, 0.320, 0.320] },
  control: { diameterMm: 3.75, times: [2.56, 2.56, 2.56] },
} as const;
export type Sample = 'large' | 'control';
type Splits = readonly [number, number, number];

export function passesTiming(times: readonly number[]) {
  if (times.length !== 3 || !times.every(t => Number.isFinite(t) && t > 0)) return false;
  const longest = Math.max(...times);
  // Only discount round-off at the inclusive boundary, not the measurement resolution.
  return longest - Math.min(...times) <= 0.02 + Number.EPSILON * longest;
}

const { gapCm, diameterMm, rhoSolid, rhoLiquid, g } = trace;
const speedFor = (times: Splits) => (3 * gapCm / 100) / times.reduce((a, b) => a + b);
const radiusM = diameterMm / 2000;
const speed = speedFor(trace.S); // The repeat is an independent consistency check.
export const estimate = {
  radiusM, speed, densityTerm: 2 * radiusM ** 2 * (rhoSolid - rhoLiquid),
  eta: viscosityFromFall(radiusM, rhoSolid, rhoLiquid, speed, g),
};

// For steady runs of the same material in the same liquid, Stokes speed
// scales as diameter squared. Equal gap lengths invert that ratio for time.
export function gapModel(sample: Sample) {
  const scale = trace[sample].diameterMm / diameterMm;
  return { scale, predictedTime: trace.S[0] / scale ** 2, observedTime: trace[sample].times[0] };
}

export function compareDrag(predicted: number, required: number) {
  if (!Number.isFinite(predicted) || !Number.isFinite(required) || predicted < 0 || required <= 0) return 'invalid';
  const difference = predicted - required;
  if (Math.abs(difference) <= (0.05 + Number.EPSILON) * required) return 'fits';
  return difference < 0 ? 'low' : 'high';
}

export function analyseSample(sample: Sample) {
  const bead = trace[sample];
  const r = bead.diameterMm / 2000;
  const speed = speedFor(bead.times);
  const modelSpeed = stokesTerminal(r, rhoSolid, rhoLiquid, estimate.eta, g);
  // Compare rival estimates of a single force, keeping the S calibration fixed.
  const requiredMilliN = 1000 * (sphereWeight(r, rhoSolid, g) - sphereUpthrust(r, rhoLiquid, g));
  const predictedMilliN = 1000 * stokesDrag(estimate.eta, r, speed);
  return { speed, modelSpeed, requiredMilliN, predictedMilliN, verdict: compareDrag(predictedMilliN, requiredMilliN) };
}

export const ETA_INPUT_LIMIT = 24;
export function assessEta(raw: string) {
  if (raw.length > ETA_INPUT_LIMIT) return 'invalid';
  const value = parseSignedNumber(raw.trim().replace(/Pa(?:\s*·\s*|\s+)s$/, ''));
  if (value === undefined) return 'invalid';
  const { eta } = estimate;
  // Express the inclusive ±0.005 Pa s window in thousandths so round-off in
  // sphereWeight − sphereUpthrust does not move either endpoint.
  const target = Math.round(eta * 1000);
  if (value >= (target - 5) / 1000 && value <= (target + 5) / 1000) return 'right';
  const near = (factor: number) => Math.abs(value - eta * factor) <= eta * factor * 0.01;
  if (near(0.01)) return 'cm';
  if (near(1 / 3) || near(3)) return 'gates';
  if (near(4)) return 'squared';
  if (near(0.5)) return 'linear';
  if (near(rhoSolid / (rhoSolid - rhoLiquid))) return 'weight';
  if (near((rhoSolid + rhoLiquid) / (rhoSolid - rhoLiquid))) return 'sum';
  if (trace.R.some(t => t !== trace.S[0] && near(t / trace.S[0]))) return 'log';
  return 'other';
}
