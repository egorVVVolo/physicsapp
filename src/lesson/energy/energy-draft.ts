import { loads, pairs, solveLoad, solvePair, type Load, type Pair } from '../../physics/energy-ledger.ts';

type Stage = Load | Pair;
type Result = 'independent' | 'assisted' | 'revealed';
type Past = Partial<Record<Stage, Result>>;
type Moment = 'first-stop' | 'level' | 'finish';
type Rate = 'A' | 'B';
export type EnergyDraft = {
  scene: Stage; view: 'entry' | 'format' | 'miss' | 'review' | 'why';
  a: string; b: string; faster: Rate | null;
  helped: boolean; previous: Past; moment: Moment;
};
export type EnergyAction = { a: string } | { b: string } | { faster: Rate } | { moment: Moment }
  | 'check' | 'show' | 'explain' | 'back' | 'compare' | 'extra';

export const isPair = (scene: Stage): scene is Pair => scene === 'drives' || scene === 'pumps';
function blank(scene: Stage = 'lift', previous: Past = {}): EnergyDraft {
  return { scene, previous, view: 'entry', a: '', b: '', faster: null, helped: false, moment: 'finish' };
}

// The fixed suffix means a bare 75 represents 75%, not a fraction. The last
// editable character is an overflow sentinel: a clipped paste cannot pass.
export const entryLimit = 33;
function decimal(raw: string) {
  if (raw.length >= entryLimit || /[\u0000-\u001f]/.test(raw)) return;
  return /^([+−-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))\s*%?$/.exec(raw.trim())?.[1]
    .replace(',', '.').replace('−', '-');
}
export function readPercent(raw: string) {
  const value = Number(decimal(raw));
  return Number.isFinite(value) ? value : undefined;
}

/** Integer targets. Compare exact decimal thousandths, including trailing
 * digits: floating-point parsing would round 75.0010000000000001 down. */
function accepts(raw: string, target: number) {
  const value = decimal(raw);
  if (!value || value.startsWith('-')) return false;
  const [whole, fraction = ''] = value.split('.');
  const offset = (Number(whole) - target) * 1000 + Number(fraction.padEnd(3, '0').slice(0, 3));
  return offset === 0 || offset === -1 || (offset === 1 && !/[1-9]/.test(fraction.slice(3)));
}

export function assessEnergy({ scene, a, b, faster }: EnergyDraft) {
  const pair = isPair(scene);
  if (!a.trim() || (pair && (!b.trim() || !faster))) return 'incomplete';
  const x = readPercent(a);
  if (x === undefined) return 'format-a';
  const y = readPercent(b);
  if (pair && y === undefined) return 'format-b';
  if (x < 0 || x > 100 || (pair && y !== undefined && (y < 0 || y > 100))) return 'range';
  if (!pair) {
    const run = loads[scene];
    const { percent, includingSupport } = solveLoad(run);
    if (accepts(a, percent)) return 'correct';
    if (x === includingSupport) return 'support';
    const support = 100 * run.supportJ / run.inputJ;
    if (x === 100 - support) return 'heat';
    if (x === 100 - percent) return 'other';
    if (x === support || x === 100 - includingSupport) return 'one-share';
    return x === percent / 100 ? 'fraction' : 'balance';
  }
  const run = pairs[scene];
  const result = solvePair(run);
  if (accepts(a, result.a.percent) && accepts(b, result.b.percent) && faster === result.faster) return 'correct';
  if (x === result.b.percent && y === result.a.percent) return 'labels';
  if (x === 100 * run.a.usefulW / run.inputJ && y === 100 * run.b.usefulW / run.inputJ) return 'units';
  if (x === result.a.percent / 100 && y === result.b.percent / 100) return 'fraction';
  return 'interval';
}

/** The two responses are a single commitment. No per-lane verdict or partial disclosure. */
export function energyResult(d: EnergyDraft): Result | undefined {
  if (d.view !== 'review' && d.view !== 'why') return;
  if (assessEnergy(d) !== 'correct') return 'revealed';
  return d.helped ? 'assisted' : 'independent';
}

export function applyEnergy(d: EnergyDraft, action: EnergyAction): EnergyDraft {
  const result = energyResult(d);
  if (d.view === 'why') return action === 'back' ? { ...d, view: 'review' } : d;
  if (result) {
    if (action === 'explain') return { ...d, view: 'why' };
    if (typeof action === 'object' && 'moment' in action && isPair(d.scene)) return { ...d, moment: action.moment };
    const previous = { ...d.previous, [d.scene]: result };
    if (action === 'compare' && !isPair(d.scene)) return blank('drives', previous);
    if (action === 'extra' && result !== 'independent') {
      if (d.scene === 'lift') return blank('carrier', previous);
      if (d.scene === 'drives') return blank('pumps', previous);
    }
    return d;
  }
  if (action === 'show' && d.view === 'miss') return { ...d, view: 'review' };
  if (action === 'check' && d.view === 'entry') {
    const verdict = assessEnergy(d);
    if (verdict === 'incomplete') return d;
    if (verdict === 'format-a' || verdict === 'format-b') return { ...d, view: 'format' };
    if (verdict === 'correct') return { ...d, view: 'review' };
    return { ...d, view: 'miss', helped: true };
  }
  if (typeof action === 'object') {
    if ('a' in action && action.a !== d.a) return { ...d, view: 'entry', a: action.a.slice(0, entryLimit) };
    if (isPair(d.scene)) {
      if ('b' in action && action.b !== d.b) return { ...d, view: 'entry', b: action.b.slice(0, entryLimit) };
      if ('faster' in action && action.faster !== d.faster) return { ...d, view: 'entry', faster: action.faster };
    }
  }
  return d;
}

export const writeEnergyDraft = (d: EnergyDraft) => JSON.stringify({ v: 1, ...d });

// Preserve only the outcomes of previously completed rounds, never their
// worked answers. A fresh problem is offered only after help in its own pair.
function possiblePath(scene: Stage, previous: Past) {
  if (!previous || typeof previous !== 'object' || Array.isArray(previous)) return false;
  for (const [key, value] of Object.entries(previous)) {
    if (!['lift','carrier','drives'].includes(key) || !['independent','assisted','revealed'].includes(value)) return false;
  }
  const { lift, carrier, drives } = previous;
  if (scene === 'lift') return !lift && !carrier && !drives;
  if (!lift || (carrier && lift === 'independent')) return false;
  if (scene === 'carrier') return !carrier && !drives && lift !== 'independent';
  if (scene === 'drives') return !drives;
  return scene === 'pumps' && !!drives && drives !== 'independent';
}

function validDraft(d: EnergyDraft) {
  if (Object.keys(d).length !== Object.keys(blank()).length || typeof d.helped !== 'boolean'
    || !possiblePath(d.scene, d.previous) || ![d.a, d.b].every(s => typeof s === 'string' && s.length <= entryLimit)
    || !(d.faster === null || d.faster === 'A' || d.faster === 'B')
    || (!isPair(d.scene) && (d.b !== '' || d.faster !== null))) return false;
  const settled = d.view === 'review' || d.view === 'why';
  if (d.moment !== 'finish' && (!settled || !isPair(d.scene) || !['level','first-stop'].includes(d.moment))) return false;
  if (d.view === 'entry') return true;
  const verdict = assessEnergy(d);
  if (verdict === 'incomplete') return false;
  if (verdict === 'format-a' || verdict === 'format-b') return d.view === 'format';
  if (verdict === 'correct') return settled;
  return d.helped && (d.view === 'miss' || settled);
}

/** Invalid progress in this optional exercise cannot clear old marks or unlock an answer. */
export function parseEnergyDraft(raw?: string): EnergyDraft {
  if (typeof raw !== 'string' || raw.length > 1024) return blank();
  try {
    const { v, ...d } = JSON.parse(raw);
    if (v === 1 && validDraft(d)) return d;
  } catch { /* start just the optional task again */ }
  return blank();
}
