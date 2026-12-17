// Practice ordering and Me recommendations must agree about the same recorded answer.
import type { Run } from '../session/logic.ts';
import { dayKey } from '../session/streak.ts';
import type { Card } from './memory.ts';

export const timestamp = (at?: number): at is number =>
  at !== undefined && Number.isSafeInteger(at) && at >= 0 && Number.isFinite(new Date(at).getTime());

/** One question contributes at most one current signal. A wrong pick, nearby
 * exam part, or old synthetic "revealed" is not enough to diagnose a mistake. */
export function unresolvedAt(id: string, run?: Run, card?: Card): number | undefined {
  const at = run?.at;
  const day = timestamp(at) ? dayKey(new Date(at)) : undefined;
  const bucket = run?.outcomes?.[id];
  let missed: boolean | undefined;
  if (Object.hasOwn(run?.marks ?? {}, id)) {
    const pair = run?.marks[id];
    if (Array.isArray(pair) && pair.length === 2) {
      const [got, worth] = pair;
      if (Number.isSafeInteger(got) && Number.isSafeInteger(worth) && got >= 0 && worth > 0 && got <= worth) missed = got < worth;
    }
  } else if (bucket === 'independent' || bucket === 'assisted' || bucket === 'revealed') {
    missed = bucket !== 'independent';
  }
  if (card && Number.isSafeInteger(card.n) && card.n > 0) {
    const seen = new Date(card.seen + 'T00:00:00').getTime();
    if (timestamp(seen) && dayKey(new Date(seen)) === card.seen &&
      (!day || card.seen > day || (card.seen === day && card.n > 1))) {
      // Earlier lesson finishes could insert a revealed card for a missing answer.
      // Without a later day or a matching receipt, that is not direct evidence.
      if (card.last === 'revealed' && missed === undefined && (!day || day === card.seen)) return;
      if (card.last === 'independent') return;
      if (card.last === 'assisted' || card.last === 'revealed') return day === card.seen ? at : seen;
    }
  }
  return day && missed ? at : undefined;
}
