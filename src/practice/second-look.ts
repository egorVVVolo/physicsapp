import { lessons } from '../content/lessons.ts';
import { questionIds } from '../content/types.ts';
import { checkForLessonPart } from '../lesson/transfer/index.ts';
import { lastCheckScore } from '../me/lessonEvidence.ts';
import type { QuickCheck } from '../me/quickChecks.ts';
import { readyRefs } from '../session/progress.ts';
import { pairedNumericChecks } from '../session/self-marking.ts';
import type { CourseState } from '../session/useCourseState.ts';
import { timestamp, unresolvedAt } from './fresh-evidence.ts';
import type { FreshIO } from './fresh-state.ts';

export const SECOND_LOOK_KEY = 'progress/second-look/v1';
export type SecondLookRecords = Readonly<Record<string, number>>;
export type Repair = { lessonId: string; partId: string; check: QuickCheck; at: number };
export type SecondLookState = Pick<CourseState, 'registeredFinished' | 'lastRuns' | 'memory' | 'saved'>;
type Target = { lessonId: string; partId?: string };

const current = new Map(readyRefs.map(({ r }) => {
  const lesson = lessons[r.id];
  const parts = lesson.skillCheck.flatMap(screen => screen.kind === 'examCard'
    ? screen.parts.map(part => ({ id: screen.id + '.' + part.id, worth: part.marks, paired: false }))
    : questionIds(screen).map(id => {
        const paired = pairedNumericChecks.has(lesson.id + '/' + id);
        return { id, worth: paired ? 2 : 1, paired };
      }));
  return [r.id, { lesson, parts: new Map(parts.map(part => [part.id, part])) }] as const;
}));
const partKey = ({ lessonId, partId }: Pick<Repair, 'lessonId' | 'partId'>) => lessonId + '/' + partId;
const writableKeys = new Set([...current].flatMap(([lessonId, { parts }]) => [...parts].flatMap(([partId]) => {
  const key = partKey({ lessonId, partId });
  return checkForLessonPart(key)?.sources.includes(key) ? [key] : [];
})));

export function isSecondLookLesson(lessonId: string) {
  return current.has(lessonId);
}

const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

function eligibleParts(state: SecondLookState, records: SecondLookRecords, { lessonId, partId: focus }: Target): Repair[] {
  const source = current.get(lessonId);
  if (!source || !state.registeredFinished.has(lessonId) || state.saved[lessonId]?.finished === false) return [];
  const run = state.lastRuns[lessonId];
  if (!run || !timestamp(run.at) || !Number.isFinite(run.ms) || run.ms < 0) return [];
  // A recognized historical set may be complete, but retired question IDs
  // cannot point into the current transfer bank. Also reject bad new denominators.
  const score = lastCheckScore(source.lesson, run);
  if (!score || score.parts.some(({ id, available }) => {
    const part = source.parts.get(id);
    return !!part && part.worth !== available && !(part.paired && available === 1);
  })) return [];
  const outcomes = object(run.outcomes) ? run.outcomes : {};
  const candidates = score.parts.filter(({ id }) => source.parts.has(id));
  // Don't infer assistance from an invalid or conflicting grade.
  if (candidates.some(({ id, earned, available }) => {
    const outcome = outcomes[id];
    return outcome === 'independent' ? earned !== available
      : outcome === 'revealed' ? earned !== 0
      : outcome === 'assisted' ? earned === available : outcome !== undefined;
  })) return [];
  // Existing lesson finish uses reveal, then assistance, then explicit marks.
  const rank = (id: string) => outcomes[id] === 'revealed' ? 0 : outcomes[id] === 'assisted' ? 1 : 2;
  candidates.sort((a, b) => rank(a.id) - rank(b.id));
  const eligible: Repair[] = [];
  for (const { id: partId, earned, available } of candidates) {
    if ((focus !== undefined && partId !== focus) || earned === available) continue;
    const key = partKey({ lessonId, partId });
    if (Object.hasOwn(records, key) && records[key] === run.at) continue;
    // Use the canonical helper's evidence/timing rules, then the original run
    // timestamp as the closure ID. A new missed replay gets its own chance.
    if (unresolvedAt(partId, run, state.memory.cards[key]) === undefined) continue;
    const check = checkForLessonPart(key);
    if (check?.sources.includes(key)) eligible.push({ lessonId, partId, check, at: run.at });
  }
  return eligible;
}

/** All independently eligible parts of one receipt, in the same priority order
 * as the single Practice recommendation. One reviewed part doesn't hide a sibling. */
export function secondLookChoices(state: SecondLookState, records: SecondLookRecords, lessonId: string): readonly Repair[] {
  return eligibleParts(state, records, { lessonId });
}

/** Qualify against the exact saved final part of the latest complete run.
 * Existing Memory can resolve a miss, but can never manufacture one. */
export function secondLook(state: SecondLookState, records: SecondLookRecords, target?: Target): Repair | undefined {
  if (target) return eligibleParts(state, records, target)[0];
  let selected: Repair | undefined;
  for (const lessonId of current.keys()) {
    const at = state.lastRuns[lessonId]?.at;
    if (!timestamp(at) || (selected && at <= selected.at)) continue;
    selected = eligibleParts(state, records, { lessonId })[0] ?? selected;
  }
  return selected;
}

function readRecords(raw: string | null): SecondLookRecords {
  if (raw === null) return {};
  const data: unknown = JSON.parse(raw);
  if (!object(data) || data.v !== 1 || !object(data.closed)) throw new Error('Invalid Second look history');
  return Object.fromEntries(Object.entries(data.closed).flatMap(([key, at]) => {
    if (!writableKeys.has(key)) return []; // An older catalogue entry can retire.
    if (typeof at !== 'number' || !timestamp(at)) throw new Error('Invalid Second look record');
    return [[key, at]];
  }));
}

export class SecondLookChanged extends Error {
  constructor() { super('This Second look is no longer available.'); }
}

/** Wires up to the study-finish lock so a reset or replay cannot race a close.
 * The only write is this bounded notebook of exact run IDs, no learner answers. */
export function createSecondLookStore(io: FreshIO, write: <T>(task: () => Promise<T>) => Promise<T>,
  source: (lessonId: string) => Promise<SecondLookState>) {
  const load = async () => readRecords(await io.getItem(SECOND_LOOK_KEY));
  return {
    // A fast Back after checking must not read the old card before close saves.
    load: () => write(load),
    list(lessonId: string) {
      return write(async () => isSecondLookLesson(lessonId)
        ? secondLookChoices(await source(lessonId), await load(), lessonId) : []);
    },
    find(lessonId: string, partId?: string) {
      return write(async () => {
        if (!isSecondLookLesson(lessonId) || (partId !== undefined && !writableKeys.has(partKey({ lessonId, partId })))) return;
        return secondLook(await source(lessonId), await load(), { lessonId, partId });
      });
    },
    close(repair: Repair) {
      return write(async () => {
        const { lessonId, partId, check, at } = repair;
        const key = partKey(repair);
        if (!writableKeys.has(key) || !timestamp(at)) throw new SecondLookChanged();
        const state = await source(lessonId);
        const records = await load();
        const available = secondLook(state, {}, { lessonId, partId });
        if (!available || available.at !== at || available.check.id !== check.id) throw new SecondLookChanged();
        if (Object.hasOwn(records, key) && records[key] === at) return records;
        const closed = { ...records, [key]: at };
        await io.setItem(SECOND_LOOK_KEY, JSON.stringify({ v: 1, closed }));
        return closed;
      });
    },
  };
}
