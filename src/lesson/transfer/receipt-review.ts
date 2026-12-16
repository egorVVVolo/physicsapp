import type { Lesson } from '../../content/types.ts';
import { trippedUp } from '../../session/breakdown.ts';
import type { LessonState } from '../../session/logic.ts';
import type { Repair } from '../../practice/second-look.ts';
import { timestamp } from '../../practice/fresh-evidence.ts';

export type FocusReview = { id: string; title: string; cue: string; action: string; onPress: () => void };

function matches(a: Repair, b: Repair) {
  return a.at === b.at && a.lessonId === b.lessonId && a.partId === b.partId && a.check.id === b.check.id;
}

export function sameReceiptRepair(a: Repair, b?: Repair) {
  return !!b && matches(a, b);
}

/** Use the exact earned item and its recorded reason. A score by itself
 * can't tell us what this learner should practise. */
export function receiptReview(lesson: Lesson, state: LessonState, receiptAt: number | undefined, repair?: Repair) {
  if (!state.finished || !repair || !timestamp(receiptAt) || repair.at !== receiptAt || repair.lessonId !== lesson.id
    || !repair.check.sources.includes(lesson.id + '/' + repair.partId)) return;
  const note = trippedUp(lesson, state).find(t => t.id === repair.partId)?.note.trim();
  const sentence = note?.match(/^.*?[.!?](?=\s|$)/)?.[0];
  const cue = sentence && sentence.length <= 65 ? sentence : 'One ungraded question. Your mark stays the same.';
  return { id: repair.partId, title: 'One thing to practise', cue, action: repair.check.action };
}

type ReceiptSource = { lessonId: string; partId: string; exampleId: string; at: number };

/** A result route may be opened while another browser tab records a later
 * run. Keep the clicked run in this app instance, never a mark or timestamp
 * in browser history. Reloaded receipt links cannot bind to a newer result. */
export function createReceiptBindings() {
  const sources = new Map<string, ReceiptSource>();
  let seq = 0;
  return {
    bind(repair: Repair) {
      const key = 'result-' + (++seq).toString(36);
      sources.set(key, { lessonId: repair.lessonId, partId: repair.partId, exampleId: repair.check.id, at: repair.at });
      if (sources.size > 12) sources.delete(sources.keys().next().value!);
      return key;
    },
    accepts(key: unknown, repair: Repair) {
      const found = typeof key === 'string' ? sources.get(key) : undefined;
      return !!found && found.lessonId === repair.lessonId && found.partId === repair.partId
        && found.exampleId === repair.check.id && found.at === repair.at;
    },
  };
}

const bindings = createReceiptBindings();
export const isLessonReceiptBinding = bindings.accepts;
export function lessonSecondLookHref(repair: Repair) {
  return {
    pathname: '/quick-check' as const,
    params: {
      item: repair.check.id, from: 'second-look', source: 'lesson',
      lessonId: repair.lessonId, partId: repair.partId, receipt: bindings.bind(repair),
    },
  };
}
