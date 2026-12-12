import {
  checkWire, unloadWire, wireEntryLimit, wireLoads,
  type WireId, type WirePoint, type WireStage,
} from '../../physics/wire-test.ts';

const steps: WireStage[] = ['span', 'E', 'win', 'decision', 'set', 'wout'];
type Answer = {
  id: WireId; stage: WireStage; raw: string; miss: string | null;
  mode: 'entry' | 'miss' | 'invalid' | 'hit' | 'shown';
};
export type WireDraft = Answer & {
  past: Answer[]; panel: 'task' | 'readings' | 'setup' | 'why' | 'release';
  index: number; observed: number[];
};
export type WireAction = { raw: string } | { index: number } | 'check' | 'show' | 'next'
  | 'readings' | 'setup' | 'why' | 'close' | 'take' | 'answer' | 'sample';

export const isStrip = (s: WireStage) => s === 'win' || s === 'wout';
export const isReturn = (s: WireStage) => s === 'set' || s === 'wout';

function fresh(id: WireId = 'T', past: Answer[] = []): WireDraft {
  const stage = steps[past.length];
  const back = isReturn(stage) ? unloadWire(id) : [];
  return {
    id, past, stage, raw: '', miss: null, mode: 'entry',
    panel: stage === 'set' ? 'release' : 'task', index: isStrip(stage) ? 1 : 0,
    observed: back.slice(0, stage === 'set' ? 1 : back.length).map(p => p[0]),
  };
}

export function wireFeedback(d: Answer) {
  if (d.mode === 'shown') return 'shown';
  if (d.mode === 'hit') return d.miss === null ? 'hit' : 'retry';
}

export function wireTrace(d: WireDraft): {
  loading: readonly WirePoint[]; unloading?: readonly WirePoint[]; leg: 'load' | 'return';
  index: number; emphasis: 'strip' | 'reading' | 'set' | 'path';
} {
  const loading = wireLoads[d.id].points;
  const { index, stage } = d;
  if (!isReturn(stage)) {
    return { loading, index, leg: 'load', emphasis: isStrip(stage) ? 'strip' : stage === 'decision' ? 'path' : 'reading' };
  }
  return {
    loading, unloading: unloadWire(d.id), index, leg: 'return',
    emphasis: d.panel === 'release' ? 'reading' : isStrip(stage) ? 'strip' : wireFeedback(d) ? 'set' : 'path',
  };
}

export const writeWireDraft = (d: WireDraft) => JSON.stringify({ v: 1, ...d });

// Do not use the 24-character *acceptance* limit as TextInput.maxLength.
// Keep an oversized paste visibly invalid, editable and bounded in storage.
const editLimit = 64;
function indexFits({ id, stage }: Answer, index: number) {
  const count = isReturn(stage) ? unloadWire(id).length : wireLoads[id].points.length;
  return Number.isInteger(index) && index >= (isStrip(stage) ? 1 : 0) && index < count;
}

export function applyWire(d: WireDraft, action: WireAction): WireDraft {
  const { id, stage, panel, raw, miss, mode } = d;
  if (panel === 'release') {
    const back = unloadWire(id);
    const i = d.index + 1;
    if (action === 'take' && i < back.length) {
      return { ...d, index: i, observed: [...d.observed, back[i][0]] };
    }
    return action === 'answer' && i === back.length ? { ...d, panel: 'task' } : d;
  }
  if (panel !== 'task') return action === 'close' ? { ...d, panel: 'task' } : d;
  if (action === 'readings' || action === 'setup') return { ...d, panel: action };
  if (typeof action === 'object' && 'index' in action) {
    return action.index !== d.index && indexFits(d, action.index) ? { ...d, index: action.index } : d;
  }
  if (wireFeedback(d)) {
    if (action === 'why') return { ...d, panel: 'why' };
    if (stage === 'wout') return action === 'sample' && id === 'T' ? fresh('U') : d;
    return action === 'next' ? fresh(id, [...d.past, { id, stage, raw, miss, mode }]) : d;
  }
  if (typeof action === 'object' && 'raw' in action && action.raw !== raw) {
    const value = action.raw.length > editLimit ? action.raw.slice(0, editLimit - 1) + '…' : action.raw;
    return { ...d, raw: value, mode: 'entry' };
  }
  if (action === 'check' && mode === 'entry' && raw.trim()) {
    const { kind } = checkWire(id, stage, raw);
    if (kind === 'miss') return { ...d, miss: raw, mode: 'miss' };
    return { ...d, mode: kind === 'match' ? 'hit' : 'invalid' };
  }
  if (action === 'show' && mode === 'miss') return { ...d, mode: 'shown', panel: 'why' };
  return d;
}

function validAnswer(a: Answer, id: WireId, stage: WireStage) {
  if (!a || a.id !== id || a.stage !== stage || typeof a.raw !== 'string' || a.raw.length > editLimit) return false;
  if (a.miss !== null && (typeof a.miss !== 'string' || a.miss.length > wireEntryLimit ||
    checkWire(id, stage, a.miss).kind !== 'miss')) return false;
  if (!a.raw.trim()) return a.mode === 'entry';
  const { kind } = checkWire(id, stage, a.raw);
  if ((stage === 'span' || stage === 'decision') && kind === 'invalid') return false;
  switch (a.mode) {
    case 'entry': return true; // entered, not checked
    case 'invalid': return kind === 'invalid';
    case 'miss':
    case 'shown': return kind === 'miss' && a.miss === a.raw;
    case 'hit': return kind === 'match';
    default: return false;
  }
}

function validPanel(d: WireDraft) {
  if (!['task', 'release', 'setup', 'readings', 'why'].includes(d.panel) || !Array.isArray(d.observed)) return false;
  if (!indexFits(d, d.index) || (d.panel === 'why' && !wireFeedback(d))) return false;
  const back = isReturn(d.stage) ? unloadWire(d.id) : [];
  const acquiring = d.panel === 'release';
  if (acquiring && (d.stage !== 'set' || d.raw !== '' || d.mode !== 'entry' || d.miss !== null)) return false;
  const count = acquiring ? d.index + 1 : back.length;
  return d.observed.length === count && d.observed.every((value, i) => value === back[i][0]);
}

// The lesson parser authenticates the *key*, not its contents. Check the
// ordered evidence for this specimen before unsealing any observations.
// No reveal or correct flag alone is sufficient to move past a gate.
export function parseWireDraft(raw?: unknown): WireDraft {
  if (typeof raw !== 'string' || raw.length > 2048) return fresh();
  try {
    const { v, ...d } = JSON.parse(raw);
    if (v !== 1 || (d.id !== 'T' && d.id !== 'U') || !Array.isArray(d.past)
      || d.past.length >= steps.length || Object.keys(d).length !== Object.keys(fresh()).length) return fresh();
    const verified: Answer[] = [];
    for (const step of d.past) {
      if (!validAnswer(step, d.id, steps[verified.length]) || !wireFeedback(step) || Object.keys(step).length !== 5) {
        return fresh(d.id, verified);
      }
      verified.push(step);
    }
    if (!validAnswer(d, d.id, steps[verified.length]) || !validPanel(d)) return fresh();
    return d;
  } catch {
    return fresh();
  }
}

// Consume a tap only on the scene that issued its handler. On a small
// phone a new CTA, even the first recap CTA, can sit under that same tap.
export function wireControls(initial: WireDraft) {
  let current = initial;
  const guard = 260;
  let protectedUntil = Date.now() + guard;
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    get current() { return current; },
    get pending() { return timer !== undefined; },
    send(from: WireDraft, action: WireAction): WireDraft | undefined {
      const typing = typeof action === 'object' && 'raw' in action && from.stage !== 'span' && from.stage !== 'decision';
      if (timer !== undefined || from !== current || (!typing && Date.now() < protectedUntil)) return;
      const next = applyWire(current, action);
      if (next === current) return;
      if (typeof action === 'string') protectedUntil = Date.now() + guard;
      current = next;
      return current;
    },
    finish(from: WireDraft, next: () => void) {
      if (timer === undefined && from === current && Date.now() >= protectedUntil) timer = setTimeout(next, guard);
    },
    cancel() {
      if (timer !== undefined) clearTimeout(timer);
    },
  };
}
