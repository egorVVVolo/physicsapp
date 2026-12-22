// Pure lesson logic: which screen is on, the honest outcome of each question, what is saved. No React.
import { readStillTrial, stillTrialAt, type StillTrialDraft } from './still-trial-draft.ts';
import { readAverageRuleDraft, type AverageRuleDraft } from './average-rule-draft.ts';
import { estimateRoundoff, isCheckedEstimate } from './estimate-resume.ts';
import { isCheckedOrder } from './order.ts';
import { readSortCheck, type SortCheck } from './sort.ts';
import { questionIds, type ExamCardScreen, type Fig, type Lesson, type Screen } from '../content/types.ts';
import { revealed } from './reveal.ts';
import { isBuildDraft } from './build.ts';
import { workoutReplacement } from './run-skill-check.ts';

/** independent: right first time · assisted: right after a hint · revealed: the answer was shown. */
export type Outcome = 'independent' | 'assisted' | 'revealed';

/** Story questions allow one more try after a hint; the second miss shows the answer. */
export const STORY_TRIES = 2;

export function outcomeOf(wrong: number, phase: Phase): Outcome {
  if (wrong === 0) return 'independent';
  if (phase === 'check' || wrong >= STORY_TRIES) return 'revealed';
  return 'assisted';
}

export type Phase = 'story' | 'check';

/**
 * An estimate has one try. Within the tolerance: independent. A miss shows the truth: in the story a near miss
 * (less than two tolerances off) counts as assisted; a far miss, or any miss in the Skill check, as revealed.
 */
export function estimateOutcome(guess: number, answer: number, tolerance: number, phase: Phase): Outcome {
  const off = Math.abs(guess - answer);
  if (off <= tolerance + 1e-9) return 'independent';
  // Two tolerances is deliberately outside the near-miss band. Compare
  // symmetrically even when a decimal answer is a few floating-point ULPs high.
  const rounding = estimateRoundoff(guess, answer);
  if (phase === 'story' && off < 2 * tolerance - rounding) return 'assisted';
  return 'revealed';
}

/** The story, Skill check splash and questions, then an optional extension. */
export type Item = { kind: 'screen'; screen: Screen; phase: Phase } | { kind: 'checkIntro' };

export function itemsOf(lesson: Lesson): Item[] {
  return [
    ...lesson.story.map((screen) => ({ kind: 'screen' as const, screen, phase: 'story' as const })),
    { kind: 'checkIntro' },
    ...lesson.skillCheck.map((screen) => ({ kind: 'screen' as const, screen, phase: 'check' as const })),
    ...(lesson.challenge ? [{ kind: 'screen' as const, screen: lesson.challenge, phase: 'story' as const }] : []),
  ];
}

/** The cover's button: Start, or where the learner left off. */
export function coverButtonLabel(lesson: Lesson, index: number): string {
  if (index <= 0) return 'Start';
  const item = itemsOf(lesson)[index];
  if (item?.kind === 'screen' && item.screen.kind === 'challenge') return 'Continue · Optional challenge';
  if (index >= lesson.story.length) return 'Continue · Skill check';
  const ch = chapterOf(lesson, index);
  return ch === null ? 'Continue' : `Continue · chapter ${ch + 1}`;
}

/** The figure an item shows, if any (the Skill check splash shows none). */
export function figOf(item: Item | undefined): Fig | undefined {
  if (item?.kind === 'screen' && item.screen.kind === 'graphPick') return item.screen.scene ?? item.screen.graphs[0].fig;
  return item?.kind === 'screen' && 'fig' in item.screen ? item.screen.fig : undefined;
}

/**
 * The figure a text screen without its own figure carries over: the last one shown in the story before it,
 * as it was left (a question's figure with its answer shown). Undefined for every other screen.
 */
export function carriedFig(lesson: Lesson, index: number): Fig | undefined {
  const here = lesson.story[index];
  if (!here || here.kind !== 'text' || here.fig) return undefined;
  for (let j = index - 1; j >= 0; j--) {
    const s = lesson.story[j];
    if (s.kind === 'graphPick') return s.graphs.find((g) => g.correct)?.fig;
    if (!('fig' in s) || !s.fig) continue;
    if (s.kind === 'estimate') return s.after;
    return s.kind === 'choice' || s.kind === 'tapFig' ? revealed(s.fig) : s.fig;
  }
  return undefined;
}

/** The figure on an item's screen: its own, or the one a text screen carries over. */
export function shownFigOf(lesson: Lesson, index: number): Fig | undefined {
  return figOf(itemsOf(lesson)[index]) ?? carriedFig(lesson, index);
}

/**
 * FIG numbers, in order of appearance. Neighbouring screens with the same kind of figure show one figure
 * changing state (its sheet stays in place), so they keep one number. `count` is the last number used.
 */
export function figNumbers(lesson: Lesson): { of: Record<string, number>; count: number } {
  const of: Record<string, number> = {};
  let n = 0;
  let last: Fig['kind'] | undefined;
  for (const [i, item] of itemsOf(lesson).entries()) {
    const fig = figOf(item) ?? carriedFig(lesson, i); // a carried figure keeps the number it had
    if (fig && fig.kind !== last) n += 1;
    if (fig && item.kind === 'screen') of[item.screen.id] = n;
    last = fig?.kind;
    // a graph pick with a scene shows two sheets: the scene, then the graphs under the next number
    if (item.kind === 'screen' && item.screen.kind === 'graphPick' && item.screen.scene) {
      n += 1;
      last = item.screen.graphs[0].fig.kind;
    }
  }
  return { of, count: n };
}

export type LessonState = {
  index: number; // position in itemsOf(lesson)
  outcomes: Record<string, Outcome>; // question id → first honest outcome
  /** Optional intra-screen bookmark; older releases safely ignore it. Never a mark or a completed run. */
  averageRule?: AverageRuleDraft;
  stillTrial?: StillTrialDraft;
  picks: Record<string, string>; // predict screen id → the option the learner picked
  /** Last submitted permutation/estimate only. Unchecked interactions are not written here. */
  orderChecks?: Record<string, string[]>;
  estimateChecks?: Record<string, number>;
  finished: boolean;
  wrong: Record<string, string[]>; // question id → option ids picked wrongly, in order
  activeMs: number; // time on screens, each gap capped at 3 minutes
  lastAt: number | null; // when the last screen was opened
  /** Exam-style parts: part question id → [marks got, marks it is worth]. Missing in saves from before exam cards. */
  marks?: Record<string, [number, number]>;
  /** Only the last checked Sort miss while a story retry is still open. Not part of finished runs. */
  sortChecks?: Record<string, SortCheck>;
};

export const startState: LessonState = { index: 0, outcomes: {}, picks: {}, finished: false, wrong: {}, activeMs: 0, lastAt: null };

/** Longest stretch on one screen that still counts as working (longer means the learner was away). */
export const MAX_GAP_MS = 180_000;

/** The first outcome of a question stays, even if it is replayed after a resume. */
export function recordOutcome(s: LessonState, id: string, outcome: Outcome): LessonState {
  if (s.outcomes[id] !== undefined) return s;
  return { ...s, outcomes: { ...s.outcomes, [id]: outcome } };
}

export function recordPick(s: LessonState, predictId: string, optionId: string): LessonState {
  return { ...s, picks: { ...s.picks, [predictId]: optionId } };
}

/** The marks of an exam-style part (the first answer counts, like the outcome). */
export function recordMarks(s: LessonState, partId: string, marks: [number, number]): LessonState {
  if (s.marks?.[partId]) return s;
  return { ...s, marks: { ...s.marks, [partId]: marks } };
}

/** The parts already answered, in order, for resuming an exam card. */
export function examScores(screen: ExamCardScreen, marks: LessonState['marks']): number[] {
  const scores: number[] = [];
  for (const id of questionIds(screen)) {
    const marked = marks?.[id];
    if (!marked) break;
    scores.push(marked[0]);
  }
  return scores;
}

/**
 * The honest outcome of one screen. An exam-style card has one only once every part is answered:
 * independent if every part was right, revealed if none was, assisted in between.
 */
export function screenOutcome(s: LessonState, screen: Screen): Outcome | undefined {
  if (screen.kind !== 'examCard') return s.outcomes[screen.id];
  const parts = questionIds(screen).map((id) => s.outcomes[id]);
  if (parts.some((o) => o === undefined)) return undefined;
  if (parts.every((o) => o === 'independent')) return 'independent';
  return parts.every((o) => o === 'revealed') ? 'revealed' : 'assisted';
}

/** Store the checked placement until the next scored result, not until the next tap. */
export function recordSortCheck(s: LessonState, questionId: string, check: SortCheck | null): LessonState {
  if (s.finished || s.outcomes[questionId] !== undefined) return s;
  if (check) return { ...s, sortChecks: { ...s.sortChecks, [questionId]: check } };
  if (!s.sortChecks || !Object.hasOwn(s.sortChecks, questionId)) return s;
  const { sortChecks, ...rest } = s;
  const remaining = Object.fromEntries(Object.entries(sortChecks).filter(([id]) => id !== questionId));
  return Object.keys(remaining).length ? { ...rest, sortChecks: remaining } : rest;
}

export function recordWrong(s: LessonState, questionId: string, optionId: string): LessonState {
  return { ...s, wrong: { ...s.wrong, [questionId]: [...(s.wrong[questionId] ?? []), optionId] } };
}

/** Counts the time since the last screen was opened (at most MAX_GAP_MS) and starts timing from now. */
export function tick(s: LessonState, now: number): LessonState {
  const gap = s.lastAt === null ? 0 : Math.min(Math.max(0, now - s.lastAt), MAX_GAP_MS);
  return { ...s, activeMs: s.activeMs + gap, lastAt: now };
}

export function next(s: LessonState, lesson: Lesson, now = Date.now()): LessonState {
  const index = s.index + 1;
  const { averageRule: _previousScreen, stillTrial: _previousComparison, ...advanced } = tick(s, now);
  return { ...advanced, index, finished: index >= itemsOf(lesson).length };
}

export function countOutcomes(s: LessonState): Record<Outcome, number> {
  const n = { independent: 0, assisted: 0, revealed: 0 };
  for (const o of Object.values(s.outcomes)) n[o] += 1;
  return n;
}

/** Where each chapter starts and ends in the story (end exclusive). Empty without chapters. */
function chapterSpans(lesson: Lesson): { start: number; end: number }[] {
  const starts = (lesson.chapters ?? []).map((c) => lesson.story.findIndex((x) => x.id === c.from));
  return starts.map((start, i) => ({ start, end: starts[i + 1] ?? lesson.story.length }));
}

/** The chapter (0, 1, 2…) a story item belongs to; null in the Skill check or for a lesson without chapters. */
export function chapterOf(lesson: Lesson, index: number): number | null {
  if (index >= lesson.story.length) return null;
  const spans = chapterSpans(lesson);
  const i = spans.findIndex((c) => index >= c.start && index < c.end);
  return i < 0 ? null : i;
}

/** How much of each chapter lies behind the story item at `index`, 0 to 1. */
export function chapterShares(lesson: Lesson, index: number): number[] {
  return chapterSpans(lesson).map((c) => Math.min(1, Math.max(0, (index - c.start) / (c.end - c.start))));
}

/** Progress bar: share of the story done (and of each chapter), and how many Skill check questions are answered. */
export function progressOf(s: LessonState, lesson: Lesson): { story: number; chapters: { share: number }[]; checkDone: number; checkTotal: number } {
  const n = lesson.story.length;
  const story = Math.min(1, s.index / n);
  const chapters = chapterShares(lesson, s.index).map((share) => ({ share }));
  const checkDone = lesson.skillCheck.filter((q) => screenOutcome(s, q) !== undefined).length;
  return { story, chapters, checkDone, checkTotal: lesson.skillCheck.length };
}

// ── A finished run ───────────────────────────────────────────────────────────────────────

/** One finished pass through a lesson, kept for the lesson-end breakdown and for review. */
export type Run = {
  at: number;
  ms: number;
  outcomes: Record<string, Outcome>;
  wrong: Record<string, string[]>;
  /** The lesson's first prediction: what was picked and whether the puzzle bore it out. */
  prediction: { id: string; pick: string; right: boolean } | null;
  feel: 'easy' | 'right' | 'hard' | null;
  /** Exam-style parts: part id → [got, of]. */
  marks: Record<string, [number, number]>;
};

export function runOf(lesson: Lesson, s: LessonState, now: number): Run {
  const predict = lesson.story.find((x) => x.kind === 'predict');
  const pick = predict ? s.picks[predict.id] : undefined;
  return {
    at: now,
    ms: s.activeMs,
    outcomes: s.outcomes,
    wrong: s.wrong,
    prediction: predict && pick ? { id: predict.id, pick, right: predict.options.some((o) => o.id === pick && o.correct === true) } : null,
    feel: null,
    marks: s.marks ?? {},
  };
}

// ── What is saved on the device ──────────────────────────────────────────────────────────

export type SavedProgress = { v: 2; lessonId: string; revision?: number; state: LessonState; updatedAt: number };

/** An absent map is different from a map for saves with no revision field. */
export function progressMap(lesson: Lesson, revision: number | undefined) {
  return lesson.resumeFrom && lesson.resumeFrom.revision === revision
    ? lesson.resumeFrom
    : lesson.olderResumes?.find(map => map.revision === revision);
}

/**
 * An unversioned save can reopen past a newly inserted story question. Do
 * not count a non-existent attempt as a revealed answer on the results page
 * or write a lapse to Memory. Old questions keep their historical fallback.
 */
export function countsForRun(lesson: Lesson, state: LessonState, id: string): boolean {
  if (state.outcomes[id] || state.marks?.[id] || state.wrong[id]?.length || lesson.edition === 'motion') return true;
  const legacy = progressMap(lesson, undefined);
  if (!legacy) return true;
  const index = lesson.story.findIndex(screen => screen.id === id);
  return index < 0 || (!state.finished && index >= state.index) || legacy.indices.includes(index);
}

/** Discard mismatched checked payloads without discarding the learner's marks. */
function checkedPayloads<S extends { id: string }, V>(raw: unknown, screens: S[], accepts: (s: S, raw: unknown) => raw is V) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const items = Object.entries(raw).flatMap(([id, value]) => {
    const screen = screens.find(s => s.id === id);
    return screen && accepts(screen, value) ? [[id, value] as const] : [];
  });
  return items.length ? Object.fromEntries(items) : undefined;
}

function isMarkPair(value: unknown): value is [number, number] {
  return Array.isArray(value) && value.length === 2 && value.every(Number.isSafeInteger)
    && value[0] >= 0 && value[1] > 0 && value[0] <= value[1];
}

/** Ignore unusable optional drafts. Return null for an unreadable grade so strict storage protects the save. */
export function parseProgress(json: string | null, lesson: Lesson): SavedProgress | null {
  if (!json) return null;
  try {
    const p = JSON.parse(json) as SavedProgress;
    const st = p.state;
    const all = [...lesson.story, ...lesson.skillCheck];
    const questions = new Set(all.flatMap(questionIds));
    const recordedInputs = new Set(all.filter(x => x.kind === 'predict' || x.kind === 'response'
      || (x.kind === 'lab' && x.experiment === 'accelerationGraph')
      || (lesson.id === 'measuring-g' && x.kind === 'lab' && x.id === 'experiment' && x.experiment === 'drop')).map(x => x.id));
    // Optional constructions may save a draft, never an outcome or exam mark.
    if (lesson.challenge) recordedInputs.add(lesson.challenge.id);
    // A numeric question may keep its id when its input changes to a formula build. Keep its outcome, but only preserve versioned build drafts.
    const builds = new Set(all.filter((x) => x.kind === 'build').map((x) => x.id));
    if (p.v !== 2 || p.lessonId !== lesson.id || !st || typeof st.outcomes !== 'object' || typeof st.picks !== 'object') return null;
    const retired = lesson.id === 'motion-workout' ? workoutReplacement.retired : undefined;
    const outcomesOk = Object.entries(st.outcomes).every(([id, o]) => (questions.has(id) || id === retired) && ['independent', 'assisted', 'revealed'].includes(o));
    const picksOk = Object.keys(st.picks).every((id) => recordedInputs.has(id) || builds.has(id));
    const items = itemsOf(lesson);
    const total = items.length;
    const migration = progressMap(lesson, p.revision);
    const index = p.revision === lesson.progressRevision ? st.index : migration?.indices[st.index];
    if (!outcomesOk || !picksOk || !Number.isInteger(st.index) || index === undefined || !Number.isInteger(index) || index < 0 || index > total) return null;
    // saves from before the run record have no wrong / activeMs / lastAt: start those afresh
    const wrong = st.wrong && typeof st.wrong === 'object' && !Array.isArray(st.wrong)
      ? Object.fromEntries(Object.entries(st.wrong).filter(([, values]) =>
        Array.isArray(values) && values.every(value => typeof value === 'string')))
      : {};
    // Marks lock checked parts, including partial credit. Never guess a score
    // from a malformed tuple or let a re-opened part replace that score.
    const marks = st.marks;
    if (marks !== undefined && (!marks || typeof marks !== 'object' || Array.isArray(marks)
      || !Object.values(marks).every(isMarkPair))) return null;
    // A previous Workout replaced one check in place. Keep the rest of the run;
    // a finished run stays finished, but a live session must answer the new check.
    const withoutRetired = <T>(record: Record<string, T>) =>
      retired ? Object.fromEntries(Object.entries(record).filter(([id]) => id !== retired)) : record;
    const hadRetired = retired && (Object.hasOwn(st.outcomes, retired) || Object.hasOwn(wrong, retired) || Object.hasOwn(marks ?? {}, retired));
    const replacement = workoutReplacement.current;
    const replacementRecorded = Object.hasOwn(st.outcomes, replacement) || Object.hasOwn(wrong, replacement) || Object.hasOwn(marks ?? {}, replacement);
    const replacementIndex = hadRetired && !replacementRecorded && !st.finished
      ? itemsOf(lesson).findIndex(item => item.kind === 'screen' && item.screen.id === replacement)
      : -1;
    const orderChecks = checkedPayloads(st.orderChecks, all.filter(x => x.kind === 'order'), isCheckedOrder);
    const estimateChecks = checkedPayloads(st.estimateChecks, all.filter(x => x.kind === 'estimate'), isCheckedEstimate);
    // Bad or stale Sort checkpoints must never invalidate otherwise readable lesson progress.
    const sortChecks: Record<string, SortCheck> = {};
    if (!st.finished && st.sortChecks && typeof st.sortChecks === 'object' && !Array.isArray(st.sortChecks)) {
      for (const screen of lesson.story) {
        if (screen.kind !== 'sort' || st.outcomes[screen.id] !== undefined || !Object.hasOwn(st.sortChecks, screen.id)) continue;
        const check = readSortCheck(screen, st.sortChecks[screen.id]);
        if (check) sortChecks[screen.id] = check;
      }
    }
    const currentItem = items[index];
    const averageRule = lesson.id === 'average-speed' && !st.finished && currentItem?.kind === 'screen' && currentItem.screen.id === 'average-rule'
      ? readAverageRuleDraft(st.averageRule) : undefined;
    const stillTrial = !st.finished && currentItem?.kind === 'screen' && currentItem.screen.kind === 'lab'
      ? readStillTrial(st.stillTrial, stillTrialAt(lesson.id, currentItem.screen.id)) : undefined;
    const state: LessonState = {
      ...(stillTrial && { stillTrial }),
      ...(averageRule && { averageRule }),
      index: replacementIndex >= 0 ? Math.min(index, replacementIndex) : index,
      outcomes: withoutRetired(st.outcomes),
      picks: Object.fromEntries(Object.entries(st.picks).filter(([id, value]) =>
        typeof value === 'string' && (recordedInputs.has(id) || (builds.has(id) && isBuildDraft(value))))),
      ...(orderChecks && { orderChecks }),
      ...(estimateChecks && { estimateChecks }),
      finished: st.finished === true,
      wrong: withoutRetired(wrong),
      activeMs: Number.isFinite(st.activeMs) && st.activeMs >= 0 ? st.activeMs : 0,
      lastAt: Number.isFinite(st.lastAt) ? st.lastAt : null,
      ...(marks ? { marks: withoutRetired(marks) } : {}),
      ...(Object.keys(sortChecks).length ? { sortChecks } : {}),
    };
    return { ...p, revision: lesson.progressRevision, state };
  } catch {
    return null;
  }
}
