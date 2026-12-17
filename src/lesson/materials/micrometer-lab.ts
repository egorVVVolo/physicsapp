import { gaugeRun, type GaugeId } from '../../physics/micrometer.ts';
import type { Verdict } from '../../ui/verdict-copy.ts';

// A short, optional experiment after the lesson has been recorded. Its two
// attempts per question are local: no course outcomes or extra Practice keys.
export type GaugeState = {
  id: GaugeId;
  stage: 'wire' | 'diameter' | 'modulus' | 'finish';
  mode: 'pick' | 'miss' | 'hit' | 'shown';
  choice: number | null;
  firstMiss: number | null;
};
export type GaugeAction = number | 'close' | 'check' | 'next' | 'replay';
export const startGauge = (id: GaugeId = 'A'): GaugeState =>
  ({ id, stage: 'wire', mode: 'pick', choice: null, firstMiss: null });

export function labQuestion({ id, stage }: GaugeState) {
  const run = gaugeRun(id);
  if (stage === 'diameter') return {
    prompt: 'Corrected d (mm)?',
    options: run.options.map(d => d.toFixed(2)),
    correct: run.options.indexOf(run.corrected),
  };
  return {
    prompt: 'How does the estimate of E change?',
    options: ['Lower', 'Same', 'Higher'],
    correct: run.fixed.gpa > run.raw.gpa ? 2 : 0,
  };
}

export function gaugeStep(s: GaugeState, action: GaugeAction): GaugeState {
  if (s.stage === 'wire') return action === 'close' ? { ...s, stage: 'diameter' } : s;
  if (s.stage === 'finish') return action === 'replay' ? startGauge() : s;
  if (s.mode !== 'pick') {
    if (action !== 'next') return s;
    if (s.mode === 'miss') return { ...s, choice: null, mode: 'pick' };
    if (s.stage === 'diameter') return { ...startGauge(s.id), stage: 'modulus' };
    return s.id === 'A' ? startGauge('B') : { ...startGauge('B'), stage: 'finish' };
  }
  const q = labQuestion(s);
  if (typeof action === 'number' && q.options[action] && action !== s.firstMiss && action !== s.choice) {
    return { ...s, choice: action };
  }
  if (action !== 'check' || s.choice === null) return s;
  if (s.choice === q.correct) return { ...s, mode: 'hit' };
  if (s.firstMiss === null) return { ...s, mode: 'miss', firstMiss: s.choice };
  return { ...s, mode: 'shown' };
}

const readout = (value: number) => value.toFixed(2).replace('-', '−');
export const mm = (value: number) => readout(value) + ' mm';

export function gaugeCorrection(id: GaugeId) {
  const { reading, zero, corrected } = gaugeRun(id);
  const offset = zero > 0 ? readout(zero) : '(' + readout(zero) + ')';
  return `(${readout(reading)} − ${offset}) mm = ${mm(corrected)}`;
}

export function labVerdict(s: GaugeState): Verdict | null {
  if (s.mode === 'pick') return null;
  const { zero, corrected, gradient, length, raw, fixed } = gaugeRun(s.id);
  if (s.mode === 'miss') {
    const cue = s.stage === 'diameter'
      ? s.choice === 1 ? (s.id === 'A' ? 'Repeats share the same zero error.' : 'That was with the wire. What do the empty jaws read?')
        : `Check the sign. This gauge reads ${zero > 0 ? 'high' : 'low'}.`
      : s.choice === 1 ? 'Same wire. Did the area estimate change?'
        : 'In E = kL/A, you divide by area.';
    return { tone: 'bad', title: 'Not quite', text: cue };
  }
  const title = s.mode === 'shown' ? 'Answer shown' : s.firstMiss === null ? 'Correct' : 'Correct on retry';
  const tone = s.mode === 'shown' ? 'neutral' : 'ok';
  if (s.stage === 'diameter') {
    const direction = zero > 0 ? 'above' : 'below';
    return {
      tone, title, status: s.mode === 'shown' ? 'shown' : 'correct',
      text: gaugeCorrection(s.id),
      why: `With no gap the gauge reads ${mm(Math.abs(zero))} ${direction} zero. Every reading carries that same offset. Subtract the empty reading to get ${mm(corrected)}. Averaging repeats cannot remove a fixed error.`,
    };
  }
  const higher = fixed.gpa > raw.gpa;
  return {
    tone, title, status: s.mode === 'shown' ? 'shown' : 'correct',
    text: higher ? 'Smaller area, higher estimate.'
      : 'Larger area, lower estimate.',
    why: `The wire is unchanged. At the same pull, a ${higher ? 'smaller' : 'larger'} area gives ${higher ? 'higher' : 'lower'} calculated stress. Strain stays fixed, so the estimate of E ${higher ? 'rises' : 'falls'}.\n\nk = ${gradient.toFixed(1)} N/mm, L = ${length.toFixed(2)} m\nA = πd²/4: ${raw.area.toFixed(3)} to ${fixed.area.toFixed(3)} mm²\nE = kL/A: ${Math.round(raw.gpa)} to ${Math.round(fixed.gpa)} GPa`,
  };
}
