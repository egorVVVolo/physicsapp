import type { Lesson } from '../../content/types.ts';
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

// Small authored cues for teaching moments where the first sentence of the
// original explanation is only a comparison, not the actual takeaway.
const brief: Readonly<Record<string, string>> = {
  'measuring-g/systematic': 'Repeating trials won’t fix a timer that starts early.',
  'measuring-g/downward': 'Gravity points down throughout the fall.',
  'normal-reaction/free-fall': 'In free fall, the seat doesn’t push you up.',
};

/** Full recorded reasons stay alongside their own rows. Avoid truncating a
 * contrast/counterexample into a false explanation on the first page. */
export function receiptReview(lesson: Lesson, state: LessonState, receiptAt: number | undefined, repair?: Repair) {
  if (!state.finished || !repair || !timestamp(receiptAt) || repair.at !== receiptAt || repair.lessonId !== lesson.id
    || !repair.check.sources.includes(lesson.id + '/' + repair.partId)) return;
  const cue = brief[lesson.id + '/' + repair.partId] ?? 'One ungraded question. Your mark stays the same.';
  return { id: repair.partId, title: 'Next practice', cue, action: repair.check.action };
}

type ReceiptSource = { lessonId: string; partId: string; exampleId: string; at: number };

/** A result route may be opened while another browser tab records a later
 * run. Keep the clicked run in this app instance, never a mark or timestamp
 * in browser history. Reloaded receipt links cannot bind to a newer result. */
export function createReceiptBindings() {
  const sources = new Map<string, ReceiptSource>();
  const nonce = globalThis.crypto?.randomUUID?.().replace(/-/g, '')
    ?? (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2));
  let seq = 0;
  return {
    bind(repair: Repair) {
      const key = 'result-' + nonce + '-' + (++seq).toString(36);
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
function secondLookHref(repair: Repair, source: 'lesson' | 'practice') {
  return {
    pathname: '/quick-check' as const,
    params: {
      item: repair.check.id, from: 'second-look', source,
      lessonId: repair.lessonId, partId: repair.partId, receipt: bindings.bind(repair),
    },
  };
}

export const lessonSecondLookHref = (repair: Repair) => secondLookHref(repair, 'lesson');
export const practiceSecondLookHref = (repair: Repair) => secondLookHref(repair, 'practice');
