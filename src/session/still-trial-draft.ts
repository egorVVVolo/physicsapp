import { trialComparison, type TrialKind } from '../lesson/motion/compare-trials.ts';

export type StillKind = Exclude<TrialKind, 'speed'>;
export type StillTrialDraft = { kind: StillKind; phase: 'predict'; picked?: string }
  | { kind: StillKind; phase: 'observed'; picked: string; original: boolean };

/** Only these authored lab checkpoints contain a second prediction after the worked example. */
export function stillTrialAt(lesson: string, screen: string): StillKind | undefined {
  if (lesson === 'distance-direction' && screen === 'endpoint-vector') return 'route';
  if (lesson === 'position-graph' && screen === 'read-slope') return 'slope';
  if (lesson === 'velocity-graph' && screen === 'turn') return 'areas';
}

/** The authored choices, not a stored grade or free-form label, define a valid observation. */
export function readStillTrial(value: unknown, kind: StillKind | undefined): StillTrialDraft | undefined {
  if (!kind || !value || typeof value !== 'object' || Array.isArray(value)) return;
  const {kind: stored, phase, picked, original} = value as Record<string, unknown>;
  if (stored !== kind) return;
  if (phase === 'predict' && picked === undefined) return {kind, phase};
  if (typeof picked !== 'string' || !trialComparison(kind).choices.some(([id]) => id === picked)) return;
  if (phase === 'predict') return {kind, phase, picked};
  if (phase === 'observed' && typeof original === 'boolean') return {kind, phase, picked, original};
}
