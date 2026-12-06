// A small, local diagnostic for signed area under a velocity–time graph.
// Neither the checkpoint nor the follow-up reads or writes a course grade.
export type VelocityAreas = { positive: number; negative: number; net: number };
export type VelocityDiagnose = keyof VelocityAreas;
export type VelocityAreaEntries = Readonly<Record<VelocityDiagnose, string>>;
export type VelocityAreaCase = {
  readonly id: string;
  readonly expected: Readonly<VelocityAreas>;
  readonly tolerance?: number;
};

type SupportReason = VelocityDiagnose | 'hint';
type Choice = 'full-lesson' | 'harder' | 'support';
export type AdaptiveVelocityState = Readonly<{
  v: 1;
  caseId: string;
  hintUsed: boolean;
} & (
  { checkpoint: 'pending' | 'ready'; reason?: never }
  | { checkpoint: 'support'; reason: SupportReason }
)>;

type Submission = {
  state: AdaptiveVelocityState;
  error?: VelocityDiagnose | 'case';
  values?: VelocityAreas;
};

const fields = ['positive', 'negative', 'net'] as const;

export function startAdaptiveVelocity(checkpointCase: VelocityAreaCase): AdaptiveVelocityState {
  return { v: 1, caseId: checkpointCase.id, hintUsed: false, checkpoint: 'pending' };
}

export function hintAdaptiveVelocity(state: AdaptiveVelocityState): AdaptiveVelocityState {
  return state.checkpoint === 'pending' && !state.hintUsed ? { ...state, hintUsed: true } : state;
}

// The input labels carry the unit. Accept a decimal in either separator convention,
// but avoid coercions that turn empty input, hex or an incomplete minus sign into evidence.
function signedDecimal(entry: string | undefined): number | undefined {
  if (typeof entry !== 'string') return;
  const clean = entry.trim().replace(/−/g, '-').replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean)) return;
  const n = Number(clean);
  return Number.isFinite(n) ? n : undefined;
}

function agrees(field: VelocityDiagnose, value: number, expected: number, tolerance: number): boolean {
  if (field === 'positive' && value <= 0) return false;
  if (field === 'negative' && value >= 0) return false;
  if (field === 'net' && expected !== 0 && Math.sign(value) !== Math.sign(expected)) return false;
  return Math.abs(value - expected) <= tolerance;
}

export function submitAdaptiveVelocity(state: AdaptiveVelocityState, checkpointCase: VelocityAreaCase, entries: VelocityAreaEntries): Submission {
  if (state.caseId !== checkpointCase.id) return { state, error: 'case' };
  if (state.checkpoint !== 'pending') return { state };
  const values = { positive: 0, negative: 0, net: 0 };
  for (const field of fields) {
    const value = signedDecimal(entries[field]);
    if (value === undefined) return { state, error: field };
    values[field] = value;
  }
  // The actual regions are checked separately and then the net; a lucky net
  // cannot substitute for knowing whether each part adds to or subtracts from displacement.
  const tolerance = (checkpointCase.tolerance ?? 0) + 1e-9;
  const firstGap = fields.find(field => !agrees(field, values[field], checkpointCase.expected[field], tolerance));
  if (firstGap || state.hintUsed) return {
    state: { ...state, checkpoint: 'support', reason: firstGap ?? 'hint' }, values,
  };
  return { state: { ...state, checkpoint: 'ready' }, values };
}

export function restoreAdaptiveVelocity(raw: unknown, checkpointCase: VelocityAreaCase): AdaptiveVelocityState {
  const initial = startAdaptiveVelocity(checkpointCase);
  if (!raw || typeof raw !== 'object') return initial;
  const saved = raw as Record<string, unknown>;
  if (saved.v !== 1 || saved.caseId !== checkpointCase.id || typeof saved.hintUsed !== 'boolean') return initial;

  const known = { v: 1 as const, caseId: initial.caseId, hintUsed: saved.hintUsed };
  if (saved.checkpoint === 'ready') {
    // Refuse to promote a conflicting record, even if it is labelled ready.
    return known.hintUsed ? { ...known, checkpoint: 'support', reason: 'hint' } : { ...known, checkpoint: 'ready' };
  }
  if (saved.checkpoint === 'support') {
    const reason = saved.reason;
    if (reason === 'hint' || reason === 'positive' || reason === 'negative' || reason === 'net') {
      return { ...known, checkpoint: 'support', reason };
    }
  }
  return { ...known, checkpoint: 'pending' };
}

export function adaptiveVelocityOptions(state: AdaptiveVelocityState): readonly Choice[] {
  if (state.checkpoint === 'ready') return ['full-lesson', 'harder'];
  if (state.checkpoint === 'support') return ['full-lesson', 'support'];
  return ['full-lesson'];
}
