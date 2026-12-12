/** Durations over AB, BC, then CD. These are not arrival times. */
export type RunSeconds = readonly [number, number, number];

export type FallLogProps = {
  gapCm: number;
  R: RunSeconds;
  S: RunSeconds;
  replay: number;
} & (
  | { stage: 'sealed'; repeatS?: never }
  | { stage: 'revealed'; repeatS: RunSeconds }
);

export type FallModelProps = {
  diameterMm: number;
  gapCm: number;
  times: RunSeconds;
} & (
  | { stage: 'sealed'; requiredMilliN?: never; predictedMilliN?: never }
  | { stage: 'revealed'; requiredMilliN: number; predictedMilliN: number }
);

function marks(times: RunSeconds) {
  if (!Array.isArray(times) || times.length !== 3) return null;
  const [b, bc, cd] = times;
  const c = b + bc, d = c + cd;
  return times.every(Number.isFinite) && b > 0 && c > b && d > c && Number.isFinite(d)
    ? [0, b, c, d] as const : null;
}

export function disclosedRepeat(log: FallLogProps) {
  return log.stage === 'revealed' && marks(log.repeatS) ? log.repeatS : null;
}

/** One clock for two observed falls. Only crossings are measured, not the motion between them. */
export function gateTrace(R: RunSeconds, S: RunSeconds) {
  const r = marks(R), s = marks(S);
  if (!r || !s) return null;
  function gaps(t: number, gates: NonNullable<ReturnType<typeof marks>>) {
    if (t <= 0) return 0;
    for (let i = 0; i < 3; i++) {
      if (t < gates[i + 1]) return i + (t - gates[i]) / (gates[i + 1] - gates[i]);
    }
    return 3;
  }
  return {
    end: Math.max(r[3], s[3]),
    at: (t: number) => Number.isFinite(t) ? [gaps(t, r), gaps(t, s)] as const : null,
  };
}

/** The two bars are competing estimates of ONE drag, never vectors to add. */
export function dragLengths(sample: FallModelProps) {
  if (sample.stage !== 'revealed') return null;
  const { requiredMilliN: a, predictedMilliN: b } = sample;
  if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0) return null;
  const peak = Math.max(a, b);
  if (!peak) return null;
  // Eliminate floating-point noise only, not the learner's experimental tolerance.
  if (Math.abs(a - b) <= 4 * Number.EPSILON * peak) return { required: 1, predicted: 1 };
  return { required: a / peak, predicted: b / peak };
}
