import { lessons } from '../content/lessons.ts';
import { questionIds } from '../content/types.ts';
import { checkForLessonPart } from '../lesson/transfer/index.ts';
import { secondLookVariant } from '../lesson/transfer/i39-variants.ts';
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

export type RepairEvidence = Readonly<{
  stage: 'retry' | 'revealed' | 'correct' | 'assisted';
  picked: number;
  rejected?: number;
}>;
export type SecondLookAttempt = Readonly<{
  check: QuickCheck;
  evidence?: RepairEvidence;
  fresh?: QuickCheck;
  freshStarted: boolean;
  independent: boolean;
}>;
type AttemptRecord = { at: number; original: string; items: Record<string, RepairEvidence> };
type Notebook = { v: 2; closed: SecondLookRecords; reviewed: SecondLookRecords; attempts: Record<string, AttemptRecord>; used: Record<string, string> };

const validId = (id: unknown): id is string => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id);
const choice = (pick: unknown): pick is number => typeof pick === 'number' && Number.isInteger(pick) && pick >= 0 && pick <= 2;
const clean = (): Notebook => ({ v: 2, closed: {}, reviewed: {}, attempts: {}, used: {} });

function parseEvidence(data: unknown): RepairEvidence {
  if (!object(data) || !choice(data.picked)) throw new Error('Invalid Second look answer');
  const { stage, picked, rejected } = data;
  if ((stage === 'retry' || stage === 'correct') && rejected === undefined) return { stage, picked };
  if ((stage === 'revealed' || stage === 'assisted') && choice(rejected) && picked !== rejected) return { stage, picked, rejected };
  throw new Error('Invalid Second look evidence');
}

function readNotebook(raw: string | null): Notebook {
  if (raw === null) return clean();
  const data: unknown = JSON.parse(raw);
  if (!object(data) || (data.v !== 1 && data.v !== 2) || !object(data.closed)) throw new Error('Invalid Second look history');
  const records = (values: Record<string, unknown>) => Object.fromEntries(Object.entries(values).flatMap(([key, at]) => {
    if (!writableKeys.has(key)) return []; // An older catalogue entry can retire.
    if (typeof at !== 'number' || !timestamp(at)) throw new Error('Invalid Second look record');
    return [[key, at]];
  }));
  const closed = records(data.closed);
  if (data.v === 1) return { ...clean(), closed }; // Preserve historical closures; never restamp them.
  if (!object(data.attempts) || !object(data.used) || (data.reviewed !== undefined && !object(data.reviewed))) {
    throw new Error('Invalid Second look notebook');
  }
  const reviewed = data.reviewed === undefined ? {} : records(data.reviewed);
  const attempts = Object.fromEntries(Object.entries(data.attempts).flatMap(([key, attempt]) => {
    if (!writableKeys.has(key)) return [];
    if (!object(attempt) || (typeof attempt.at !== 'number' || !timestamp(attempt.at)) || !validId(attempt.original) || !object(attempt.items)) {
      throw new Error('Invalid Second look attempt');
    }
    const items = Object.fromEntries(Object.entries(attempt.items).map(([id, evidence]) => {
      if (!validId(id)) throw new Error('Invalid Second look item');
      return [id, parseEvidence(evidence)];
    }));
    return [[key, { at: attempt.at, original: attempt.original, items }]];
  }));
  const used = Object.fromEntries(Object.entries(data.used).map(([id, binding]) => {
    if (!validId(id) || typeof binding !== 'string' || binding.length > 240) throw new Error('Invalid Second look binding');
    return [id, binding];
  }));
  return { v: 2, closed, reviewed, attempts, used };
}

export class SecondLookChanged extends Error {
  constructor() { super('This Second look is no longer available.'); }
}

/** A transfer must be newly authored, have three distinct options, and target
 * the verified missed skill. Its ID is not a regular Quick check bookmark. */
function freshFor(repair: Repair, variantFor: (check: QuickCheck) => QuickCheck | undefined) {
  const alt = variantFor(repair.check);
  if (alt && validId(alt.id) && alt.id !== repair.check.id && alt.prompt !== repair.check.prompt
    && alt.sources.includes(partKey(repair)) && choice(alt.correct)
    && alt.options.length === 3 && new Set(alt.options).size === 3
    && alt.options[alt.correct] !== repair.check.options[repair.check.correct]) return alt;
}

// Dismissals suppress a suggestion without claiming an independent answer.
function hidden({ closed, reviewed }: Notebook): SecondLookRecords {
  const records = { ...closed };
  for (const [key, at] of Object.entries(reviewed)) {
    if (at > (records[key] ?? -1)) records[key] = at;
  }
  return records;
}

/** Read inside an existing study transaction without re-entering the write queue. */
export async function readRetiredChecks(io: Pick<FreshIO, 'getItem'>) {
  return hidden(readNotebook(await io.getItem(SECOND_LOOK_KEY)));
}

/** Run identity is scoped to the exact missed part and original item; a used
 * variant ID is reserved separately so a reused sibling cannot offer the same
 * seen solution as fresh. No source receipt or ordinary Quick check is edited. */
export function createSecondLookStore(io: FreshIO, write: <T>(task: () => Promise<T>) => Promise<T>,
  source: (lessonId: string) => Promise<SecondLookState>, variantFor: (check: QuickCheck) => QuickCheck | undefined = secondLookVariant) {
  const read = async () => readNotebook(await io.getItem(SECOND_LOOK_KEY));
  const resolve = async (repair: Repair, notebook: Notebook) => {
    const key = partKey(repair);
    if (!writableKeys.has(key) || !timestamp(repair.at)) throw new SecondLookChanged();
    const available = secondLook(await source(repair.lessonId), {}, repair);
    if (!available || available.at !== repair.at || available.check.id !== repair.check.id
      || notebook.closed[key] === available.at || notebook.reviewed[key] === available.at) throw new SecondLookChanged();
    const saved = notebook.attempts[key];
    const record = saved?.at === available.at && saved.original === available.check.id
      ? saved : { at: available.at, original: available.check.id, items: {} };
    const binding = JSON.stringify([key, available.at, available.check.id]);
    const alt = freshFor(available, variantFor);
    const fresh = alt && (!Object.hasOwn(notebook.used, alt.id) || notebook.used[alt.id] === binding) ? alt : undefined;
    return { key, record, binding, base: available.check, fresh };
  };
  return {
    load: () => write(async () => (await read()).closed),
    loadRecommendations: () => write(() => readRetiredChecks(io)),
    list(lessonId: string) {
      return write(async () => isSecondLookLesson(lessonId)
        ? secondLookChoices(await source(lessonId), hidden(await read()), lessonId) : []);
    },
    find(lessonId: string, partId?: string) {
      return write(async () => {
        if (!isSecondLookLesson(lessonId) || (partId !== undefined && !writableKeys.has(partKey({ lessonId, partId })))) return;
        return secondLook(await source(lessonId), hidden(await read()), { lessonId, partId });
      });
    },
    open(repair: Repair, kind?: 'fresh'): Promise<SecondLookAttempt> {
      return write(async () => {
        const notebook = await read();
        const { base, fresh, record, binding } = await resolve(repair, notebook);
        const check = kind === 'fresh' ? fresh : base;
        if (!check) throw new SecondLookChanged();
        // Reserve a new example before showing its words to this verified
        // repair. Merely loading the ordinary/guided view never writes.
        if (kind === 'fresh' && !Object.hasOwn(notebook.used, check.id)) {
          notebook.used[check.id] = binding;
          await io.setItem(SECOND_LOOK_KEY, JSON.stringify(notebook));
        }
        const evidence = record.items[check.id];
        return { check, fresh, evidence, freshStarted: !!fresh && notebook.used[fresh.id] === binding,
          independent: kind === 'fresh' && evidence === undefined };
      });
    },
    dismiss(repair: Repair): Promise<void> {
      return write(async () => {
        const notebook = await read();
        const { key, record, base, fresh } = await resolve(repair, notebook);
        const evidence = record.items[(fresh ?? base).id];
        if (!evidence || evidence.stage === 'retry') throw new SecondLookChanged();
        // This is a learner's opt-out from a suggestion, not proof of mastery.
        // Never retire an untried independent variant by finishing guided work.
        notebook.reviewed = { ...notebook.reviewed, [key]: repair.at };
        await io.setItem(SECOND_LOOK_KEY, JSON.stringify(notebook));
      });
    },
    record(repair: Repair, itemId: string, picked: number, expected?: RepairEvidence['stage']) {
      return write(async () => {
        if (!choice(picked)) throw new SecondLookChanged();
        const notebook = await read();
        const { key, record, binding, base, fresh } = await resolve(repair, notebook);
        const check = itemId === base.id ? base : fresh?.id === itemId && notebook.used[itemId] === binding ? fresh : undefined;
        if (!check) throw new SecondLookChanged();
        const prior = record.items[itemId];
        if (prior && (prior.stage !== expected || prior.stage !== 'retry' || prior.picked === picked)) {
          return { evidence: prior, closed: false }; // Racing or repeating a check cannot bypass the first miss.
        }
        if (!prior && expected !== undefined) throw new SecondLookChanged();
        const right = picked === check.correct;
        const evidence: RepairEvidence = prior
          ? { stage: right ? 'assisted' : 'revealed', picked, rejected: prior.picked }
          : { stage: right ? 'correct' : 'retry', picked };
        const independent = check === fresh && evidence.stage === 'correct';
        notebook.attempts[key] = { ...record, items: { ...record.items, [itemId]: evidence } };
        if (independent) notebook.closed = { ...notebook.closed, [key]: repair.at };
        // A hint, exposure, or closure is one write before the UI displays it.
        await io.setItem(SECOND_LOOK_KEY, JSON.stringify(notebook));
        return { evidence, closed: independent };
      });
    },
  };
}
