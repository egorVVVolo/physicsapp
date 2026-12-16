import { timestamp, unresolvedAt } from '../practice/fresh-evidence.ts';
import type { Card } from '../practice/memory.ts';
import type { SecondLookRecords } from '../practice/second-look.ts';
import type { Run } from '../session/logic.ts';

/** A completed Second look retires one suggestion from one receipt. A later
 * lesson run, Memory miss or fresh practice miss is different evidence. */
export function recommendationAt(
  lessonId: string, partId: string, run: Run | undefined, card: Card | undefined,
  closed?: SecondLookRecords, newerPracticeMiss?: number,
): number | undefined {
  const at = unresolvedAt(partId, run, card);
  if (at === undefined) return;
  const key = lessonId + '/' + partId;
  if (at === run?.at && closed && Object.hasOwn(closed, key) && closed[key] === at
    && (!timestamp(newerPracticeMiss) || newerPracticeMiss <= at)) return;
  return at;
}
