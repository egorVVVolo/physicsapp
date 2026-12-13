import { gateCheck, gateInputLimit, gateObservation, gateRuns, type GateId, type GateReading } from '../../physics/missing-gate.ts';

// Preserve one character beyond the grading limit while editing and on reload.
export const gateEntryLimit = gateInputLimit + 1;

type Direction = GateReading['dir'];
type Strength = 'a' | 'b' | 'equal';
type Evidence = 'predicted' | 'retried' | 'revealed';
export type GateDraft = {
  run: GateId;
  stage: 'intro' | 'warm' | 'timing' | 'predict' | 'miss' | 'observed' | 'totals' | 'why' | 'reason' | 'answer';
  raw: string;
  attempts: number;
  opened?: GateId;
  revealed?: true;
  onA?: Direction;
  onB?: Direction;
  strength?: Strength;
  change?: Direction | 'same';
};
export type GateAction =
  | 'warm' | 'timing' | 'start' | 'check' | 'edit' | 'reveal'
  | 'compare' | 'record' | 'why' | 'back' | 'explain' | 'reason' | 'transfer'
  | {raw: string} | {onA: Direction} | {onB: Direction} | {strength: Strength} | {change: Direction | 'same'};

const blank = (run: GateId): GateDraft => ({ run, stage: run === 'light' ? 'intro' : 'predict', attempts: 0, raw: '' });
export const writeGate = (d: GateDraft) => JSON.stringify({v: 1, ...d});

/** Decimal keyboards need a way to enter a negative component. Never start with a sign selected. */
export function toggleSign(raw: string) {
  const text = raw.trim();
  return /^[-−]/.test(text) ? text.slice(1) : '−' + text.replace(/^\+/, '');
}

export function gateResult(d: GateDraft): Evidence | undefined {
  if (d.opened !== d.run || !d.attempts) return;
  const verdict = gateCheck(d.run, d.raw);
  if (d.revealed) return verdict.kind === 'miss' ? 'revealed' : undefined;
  if (verdict.kind === 'match') return d.attempts === 1 ? 'predicted' : 'retried';
}

/** Only an actual submission may show a hypothesis. The recording is a separate, fixed event. */
export function gateFigure(d: GateDraft) {
  const run = gateRuns[d.run];
  if (gateResult(d)) return { stage: 'observed', run, afterB: gateObservation(d.run).afterB } as const;
  const verdict = gateCheck(d.run, d.raw);
  if (d.stage === 'miss' && verdict.kind === 'miss') return { stage: 'prediction', run, predictedB: verdict.value } as const;
  return { stage: 'sealed', run } as const;
}

export function reasonReady(d: GateDraft) {
  return d.run === 'light' ? !!(d.onA && d.onB && d.strength) : !!d.change;
}

/** Check the selected claims only. A written Newton explanation is still a self-check. */
export function gateReason(d: GateDraft) {
  if (d.stage !== 'answer' || !reasonReady(d)) return;
  if (d.run === 'trail') return d.change === 'right' ? 'correct' : 'change';
  if (d.onA !== 'left' || d.onB !== 'right') return 'directions';
  return d.strength === 'equal' ? 'correct' : 'strength';
}

const maxAttempts = 99; // only distinguish first try from retries; never cap practice
export function changeGate(d: GateDraft, action: GateAction): GateDraft {
  if ((d.stage === 'intro' || d.stage === 'predict') && action === 'warm') return { ...d, stage: 'warm' };
  if (d.stage === 'warm' && action === 'timing') return { ...d, stage: 'timing' };
  if (action === 'start' && (d.stage === 'intro' || d.stage === 'warm' || d.stage === 'timing'))
    return { ...d, stage: 'predict' };
  if (d.stage === 'predict') {
    if (typeof action === 'object' && 'raw' in action && action.raw.length <= gateEntryLimit)
      return { ...d, raw: action.raw };
    if (action !== 'check') return d;
    const { kind } = gateCheck(d.run, d.raw);
    if (kind === 'invalid') return d;
    const attempts = Math.min(maxAttempts, d.attempts + 1);
    if (kind === 'miss') return { ...d, stage: 'miss', attempts };
    return { ...d, stage: 'observed', opened: d.run, attempts };
  }
  if (d.stage === 'miss') {
    if (action === 'edit') return { ...d, stage: 'predict' };
    if (action === 'reveal') return { ...d, stage: 'observed', opened: d.run, revealed: true };
  }
  if (d.stage === 'observed' && action === 'compare') return { ...d, stage: 'totals' };
  if (d.stage === 'totals' && action === 'record') return { ...d, stage: 'observed' };
  if (d.stage === 'totals' && action === 'why') return { ...d, stage: 'why' };
  if (d.stage === 'why' && action === 'back') return { ...d, stage: 'totals' };
  if (d.stage === 'totals' && action === 'explain') return { ...d, stage: 'reason' };
  if (d.stage === 'reason') {
    if (action === 'reason' && reasonReady(d)) return { ...d, stage: 'answer' };
    if (typeof action === 'object') {
      if (d.run === 'trail' && 'change' in action) return { ...d, change: action.change };
      if (d.run === 'light' && ('onA' in action || 'onB' in action || 'strength' in action)) return { ...d, ...action };
    }
  }
  if (d.stage === 'answer' && d.run === 'light' && action === 'transfer') return blank('trail');
  return d;
}

const arrow = (x: unknown) => x === 'left' || x === 'right';

/** Recreate reachable states only. A stale run, unsupported reveal or forged verdict never unseals B. */
export function parseGate(raw?: string): GateDraft {
  const start = blank('light');
  if (typeof raw !== 'string' || raw.length > 1024) return start;
  let data: Record<string, unknown>;
  try { data = JSON.parse(raw); } catch { return start; }
  if (data?.v !== 1) return start;
  const { run, stage, attempts, raw: entry, opened, revealed, onA, onB, strength, change } = data;
  if ((run !== 'light' && run !== 'trail') || typeof entry !== 'string' || entry.length > gateEntryLimit
    || typeof attempts !== 'number' || !Number.isInteger(attempts) || attempts < 0 || attempts > maxAttempts) return start;
  if (run === 'light' && !attempts && !entry && stage === 'intro') return start;
  const draft: GateDraft = { run, stage: 'predict', attempts, raw: entry };
  if (stage === 'warm' || stage === 'timing') return { ...draft, stage };
  if (!attempts || stage === 'predict') return draft;
  if (stage === 'miss' && gateCheck(run, entry).kind === 'miss') return { ...draft, stage };
  if (opened !== run || (revealed !== undefined && revealed !== true)) return draft;
  const seen: GateDraft = { ...draft, stage: 'observed', opened: run, ...(revealed ? {revealed} : {}) };
  if (!gateResult(seen)) return draft;
  if (stage === 'observed' || stage === 'totals' || stage === 'why') return { ...seen, stage };
  if (stage !== 'reason' && stage !== 'answer') return draft;
  const reason: GateDraft = { ...seen, stage: 'reason' };
  if (run === 'light') {
    if (arrow(onA)) reason.onA = onA;
    if (arrow(onB)) reason.onB = onB;
    if (strength === 'a' || strength === 'b' || strength === 'equal') reason.strength = strength;
  } else if (arrow(change) || change === 'same') reason.change = change;
  return stage === 'answer' ? changeGate(reason, 'reason') : reason;
}
