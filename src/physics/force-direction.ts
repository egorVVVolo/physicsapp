import { acceleration } from './dynamics.ts';

export const demonstration = { mass: 2, east: 2, west: 6, initialVelocity: 3 } as const;
export const independent = { mass: 4, east: 12, west: 6, initialVelocity: -3.75 } as const;
export const independentAt = 2;
export const forceOptions = [-8, -4, 4, 8] as const;
export const clock = [0.5, 1.5, 2.5] as const;
type Cart = Readonly<{ mass: number; east: number; west: number; initialVelocity: number }>;

export function forceState(cart: Cart, t: number) {
  const net = cart.east - cart.west;
  const a = acceleration(net, cart.mass);
  const v = cart.initialVelocity + a * t;
  const x = cart.initialVelocity * t + 0.5 * a * t ** 2;
  return { net, a, v, x };
}

const answers = ['a', 'v', 'turn'] as const;
export type Field = typeof answers[number];
export type Entries = Record<Field, string>;
type Decision = 'east' | 'stopped' | 'west';
type Stage = 'force' | 'predict' | 'observe' | 'transfer' | 'check' | 'solution';
export type DirectionDraft = {
  stage: Stage; trial: number; pullHint: boolean; option?: typeof forceOptions[number]; prediction?: Decision; entries: Entries;
};
// One extra editable character prevents a clipped paste from becoming a valid answer.
export const directionEntryLimit = 21;
const blank: Entries = { a: '', v: '', turn: '' };

export function parseSignedNumber(raw: string): number | undefined {
  const s = raw.trim().replaceAll('−', '-').replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)) return;
  const value = Number(s);
  return Number.isFinite(value) ? value : undefined;
}

export function inspectTransfer(inputs: Entries) {
  const snapshot = forceState(independent, independentAt);
  const expected: Record<Field, number> = { a: snapshot.a, v: snapshot.v, turn: -independent.initialVelocity / snapshot.a };
  const cues: Record<Field, string> = {
    a: 'Subtract the leftward cable force from the rightward one, then divide by the cart’s mass.',
    v: 'Calculate the change in velocity in 2 s and add it, with its sign, to the initial velocity.',
    turn: 'The cart turns at v = 0. How long does it take the positive acceleration to cancel the initial negative velocity?',
  };
  for (const key of answers) if (inputs[key].length >= directionEntryLimit || parseSignedNumber(inputs[key]) === undefined) {
    return { kind: 'incomplete', field: key, text: 'Enter a signed number in each box. The units are shown beside the boxes.' } as const;
  }
  for (const key of answers) if (Math.abs(parseSignedNumber(inputs[key])! - expected[key]) > 0.011) {
    return { kind: 'retry', field: key, text: cues[key] } as const;
  }
  return { kind: 'success', text: 'The cart is still moving left at 2 s, though it accelerates right. It turns at 2.5 s.' } as const;
}

export function parseDirectionDraft(raw?: string): DirectionDraft {
  const initial: DirectionDraft = { stage: 'force', trial: 0, pullHint: false, entries: blank };
  try {
    const data = JSON.parse(raw ?? 'null');
    if (!data || data.v !== 1 || typeof data.entries !== 'object' || !data.entries) return initial;
    const entries = Object.fromEntries(answers.map(k => [k, typeof data.entries[k] === 'string' ? data.entries[k].slice(0, directionEntryLimit) : ''])) as Entries;
    const pullHint = data.pullHint === true;
    const prediction = data.prediction === 'east' || data.prediction === 'stopped' || data.prediction === 'west' ? data.prediction : undefined;
    const trial = Number.isInteger(data.trial) && data.trial >= 0 && data.trial < clock.length ? data.trial : 0;
    const { stage } = data;
    // A selected control is not a submission. Restore it only on its own
    // step; neither a stale trial nor an unrecognised value advances the cart.
    if (stage === 'force') {
      const option = forceOptions.find(n => n === data.option);
      return option === undefined ? { ...initial, pullHint } : { ...initial, pullHint, option };
    }
    if (stage === 'predict') return prediction
      ? { ...initial, stage, pullHint, prediction }
      : { ...initial, stage, pullHint };
    if (!prediction) return { ...initial, pullHint };
    if (stage === 'observe' || stage === 'transfer')
      return { stage, trial, pullHint, prediction, entries };
    const outcome = inspectTransfer(entries);
    if ((stage === 'check' || stage === 'solution') && outcome.kind !== 'incomplete')
      return { stage, trial, pullHint, prediction, entries };
    return { stage: 'transfer', trial, pullHint, prediction, entries };
  } catch { return initial; }
}
