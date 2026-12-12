import { momentum, momentumChange, stickVelocity, totalMomentum, velocityAfter } from './momentum.ts';
import { parseSignedNumber } from './force-direction.ts';

export type GateReading = Readonly<{ ms: number; dir: 'left' | 'right' }>;
export type GateRun = Readonly<{
  flagMm: number; aKg: number; bKg: number;
  beforeA: GateReading; beforeB: GateReading; afterA: GateReading;
}>;
export const gateExample = { flagMm: 35, reading: { ms: 50, dir: 'left' } } as const;

export const gateRuns = {
  light: {
    flagMm: 48, aKg: 0.25, bKg: 0.40, beforeA: { ms: 20, dir: 'right' },
    beforeB: { ms: 80, dir: 'left' }, afterA: { ms: 100, dir: 'left' },
  },
  trail: {
    flagMm: 60, aKg: 0.20, bKg: 0.50, beforeA: { ms: 40, dir: 'right' },
    beforeB: { ms: 30, dir: 'left' }, afterA: { ms: 24, dir: 'left' },
  },
} as const satisfies Record<string, GateRun>;
export type GateId = keyof typeof gateRuns;

// Fixed simulated observations. A sealed or hypothetical view never receives these data.
const fourth = {
  light: { ms: 40, dir: 'right' }, trail: { ms: 150, dir: 'left' },
} as const satisfies Record<GateId, GateReading>;

/** mm/ms = m/s for a steadily coasting flag. The sign is from video, never from time. */
export function gateVelocity(flagMm: number, reading: GateReading) {
  return (reading.dir === 'left' ? -flagMm : flagMm) / reading.ms;
}

function knownVelocities(run: GateRun) {
  const v = (reading: GateReading) => gateVelocity(run.flagMm, reading);
  return { uA: v(run.beforeA), uB: v(run.beforeB), vA: v(run.afterA) };
}

export function gatePrediction(run: GateRun) {
  const { aKg: a, bKg: b } = run;
  const { uA, uB, vA } = knownVelocities(run);
  const total = totalMomentum([{m: a, v: uA}, {m: b, v: uB}]);
  return { uA, uB, vA, total, vB: velocityAfter(a, uA, b, uB, vA) };
}

export function gateObservation(id: GateId) {
  const run = gateRuns[id];
  const { aKg: a, bKg: b } = run;
  const { uA, uB, vA } = knownVelocities(run);
  const afterB = fourth[id], vB = gateVelocity(run.flagMm, afterB);
  const total = totalMomentum([{m: a, v: vA}, {m: b, v: vB}]);
  return { afterB, vB, total, changeA: momentumChange(a, uA, vA), changeB: momentumChange(b, uB, vB) };
}

export const gateInputLimit = 24;
const close = (x: number, y: number) => Math.abs(x - y) <= 0.001 + 1e-12;

/** A number can arise in several ways. Ask for the next check, not an inferred diagnosis. */
function gateCue(run: GateRun, value: number) {
  const { aKg: a, bKg: b } = run;
  const { uA, uB, vA, vB, total } = gatePrediction(run);
  if (close(value, -vB)) return vB < 0
    ? 'Must B reverse to separate from A?' : 'Check the positive direction. Which way must B carry the remaining momentum?';
  if (close(value, vB - uB)) return 'Is that B’s final velocity or its change?';
  if (close(value, velocityAfter(a, uA, b, uB, -vA))) return 'Which way does A leave? Check its sign.';
  if (close(value, velocityAfter(a, uA, b, -uB, vA))) return 'Check both incoming arrows before adding the momenta.';
  if (close(value, total / b)) return 'Does A still carry momentum after contact?';
  if (close(value, stickVelocity(a, uA, b, uB))) return 'Would a shared velocity keep them together?';
  if (close(value, total) || close(value, momentum(b, vB))) return 'Check the units of your last line. Is it a velocity?';
  return 'Use each arrow to give its reading a sign. Compare the totals for both gliders.';
}

/** m/s is printed beside the field. An explicit matching unit is fine; never strip arbitrary suffixes. */
export function gateCheck(id: GateId, raw: string) {
  const value = raw.length <= gateInputLimit
    ? parseSignedNumber(raw.trim().replace(/(?:m\/s|m\s+s(?:⁻¹|\^?-1))$/, '')) : undefined;
  if (value === undefined) return { kind: 'invalid', cue: 'Enter a number in m/s. Use − for left.' } as const;
  const run = gateRuns[id];
  const { vB } = gatePrediction(run);
  if (!close(value, vB)) return { kind: 'miss', value, cue: gateCue(run, value) } as const;
  const cue = Math.abs(value - vB) < 1e-12 ? 'Correct. Compare it with the gate.' : 'Within 0.001 m/s. Check the reading.';
  return { kind: 'match', value, cue } as const;
}
