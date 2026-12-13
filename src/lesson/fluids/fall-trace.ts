import { analyseSample, assessEta, ETA_INPUT_LIMIT, passesTiming, trace } from '../../physics/fluids-trace.ts';

// Preserve one character beyond the grading limit while editing and on reload.
export const etaEntryLimit = ETA_INPUT_LIMIT + 1;

const order = ['log', 'eta', 'large', 'control'] as const;
type Round = typeof order[number];
type Trial = {
  id: Round;
  raw: string;
  hinted: boolean;
  firstMiss: string | null;
  submitted: 'checked' | 'shown' | null;
};
export type TraceDraft = {
  page: 'intro' | 'task' | 'notes' | 'hint' | 'miss' | 'result' | 'why';
  rounds: Trial[];
};
export type TraceAction = 'start' | 'notes' | 'hint' | 'back' | 'check' | 'edit' | 'reveal' | 'why' | 'next' | { raw: string };

const blank = (id: Round): Trial => ({ id, raw: '', hinted: false, firstMiss: null, submitted: null });
const start = (): TraceDraft => ({ page: 'intro', rounds: [blank('log')] });
export const currentTrial = (d: TraceDraft) => d.rounds[d.rounds.length - 1];
export const writeTrace = (d: TraceDraft) => JSON.stringify({ v: 1, ...d });

function allowed(id: Round, raw: string) {
  if (typeof raw !== 'string') return false;
  if (!raw) return true;
  if (id === 'eta') return raw.length <= etaEntryLimit;
  return id === 'log' ? ['R', 'S', 'both'].includes(raw) : ['low', 'fits', 'high'].includes(raw);
}

function check(id: Round, raw: string) {
  if (!raw || !allowed(id, raw)) return 'invalid';
  if (id === 'eta') {
    const verdict = assessEta(raw);
    return verdict === 'right' || verdict === 'invalid' ? verdict : 'miss';
  }
  if (id === 'log') {
    const r = passesTiming(trace.R), s = passesTiming(trace.S);
    return raw === (r && s ? 'both' : r ? 'R' : 'S') ? 'right' : 'miss';
  }
  return raw === analyseSample(id).verdict ? 'right' : 'miss';
}

function result(t: Trial) {
  const verdict = check(t.id, t.raw);
  if (t.submitted === 'shown' && t.firstMiss !== null && verdict === 'miss') return 'revealed';
  if (t.submitted === 'checked' && verdict === 'right') return t.firstMiss === null && !t.hinted ? 'independent' : 'assisted';
}

export function traceResult(d: TraceDraft) {
  if (d.page === 'result' || d.page === 'why') return result(currentTrial(d));
}

// Keep unreleased observations out of the component props, not just out of sight.
export function traceFigure(d: TraceDraft) {
  const { id } = currentTrial(d);
  const { gapCm, R, S, repeatS } = trace;
  if (id === 'eta') return;
  if (id === 'log') {
    if (traceResult(d)) return { stage: 'revealed', R, S, gapCm, repeatS } as const;
    return { stage: 'sealed', R, S, gapCm } as const;
  }
  if (!traceResult(d)) return { stage: 'sealed', ...trace[id], gapCm } as const;
  const { requiredMilliN, predictedMilliN } = analyseSample(id);
  return { stage: 'revealed', ...trace[id], gapCm, requiredMilliN, predictedMilliN } as const;
}

export function changeTrace(d: TraceDraft, action: TraceAction): TraceDraft {
  const t = currentTrial(d);
  const move = (page: TraceDraft['page'], patch?: Partial<Trial>): TraceDraft => ({
    page, rounds: patch ? [...d.rounds.slice(0, -1), { ...t, ...patch }] : d.rounds,
  });
  switch (d.page) {
    case 'intro':
      if (action === 'start') return move('task');
      break;
    case 'notes':
    case 'hint':
      if (action === 'back') return move('task');
      break;
    case 'task': {
      if (typeof action === 'object' && allowed(t.id, action.raw)) return move('task', { raw: action.raw });
      if (action === 'notes') return move('notes');
      if (action === 'hint') return move('hint', { hinted: true });
      if (action !== 'check') break;
      const verdict = check(t.id, t.raw);
      if (verdict === 'right') return move('result', { submitted: 'checked' });
      if (verdict === 'miss') return move('miss', { submitted: 'checked', firstMiss: t.firstMiss ?? t.raw });
      break;
    }
    case 'miss':
      if (action === 'edit') return move('task', { raw: t.id === 'eta' ? t.raw : '', submitted: null });
      if (action === 'reveal') return move('result', { submitted: 'shown' });
      break;
    case 'result': {
      if (action === 'why') return move('why');
      const next = order[d.rounds.length];
      if (action === 'next' && next) return { page: 'task', rounds: [...d.rounds, blank(next)] };
      break;
    }
    case 'why':
      if (action === 'back') return move('result');
  }
  return d;
}

function validTrial(t: Trial, index: number) {
  return t && typeof t === 'object' && Object.keys(t).length === 5 && t.id === order[index]
    && allowed(t.id, t.raw) && typeof t.hinted === 'boolean'
    && (t.firstMiss === null || check(t.id, t.firstMiss) === 'miss')
    && (t.submitted === null || t.submitted === 'checked' || t.submitted === 'shown');
}

// Never deserialize a verdict. Each prior round must have a valid submission and
// each reveal needs its own miss. A saved, unsubmitted answer is still sealed.
export function parseTrace(raw?: string): TraceDraft {
  if (!raw || typeof raw !== 'string' || raw.length > 2048) return start();
  let data: TraceDraft & { v: number };
  try { data = JSON.parse(raw); } catch { return start(); }
  if (data?.v !== 1 || Object.keys(data).length !== 3) return start();
  const { page, rounds } = data;
  if (!Array.isArray(rounds) || !rounds.length || rounds.length > order.length ||
      !rounds.every(validTrial) || rounds.slice(0, -1).some(t => !result(t))) return start();
  const d = { page, rounds };
  const t = currentTrial(d);
  switch (page) {
    case 'task':
    case 'notes':
      if (t.submitted === null) return d;
      break;
    case 'hint':
      if (t.submitted === null && t.hinted) return d;
      break;
    case 'miss':
      if (t.submitted === 'checked' && t.firstMiss !== null && check(t.id, t.raw) === 'miss') return d;
      break;
    case 'result':
    case 'why':
      if (result(t)) return d;
  }
  return start();
}
