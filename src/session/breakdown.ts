// The lesson-end breakdown, as pure functions: the ribbon of questions, what tripped you up, the prediction, the
// numbers in the table. No React. Everything is counted from what the learner really did (LessonState).
import { learnerScreen } from '../content/learner-screen.ts';
import { materialsUnitCue } from '../content/materials-display.ts';
import { isQuestion, questionIds, type ExamPart, type Lesson, type Screen } from '../content/types.ts';
import { puzzleMoment } from './puzzle.ts';
import { restoreBuild } from './build.ts';
import { isSelfMarked } from './self-marking.ts';
import { chapterOf, countsForRun, screenOutcome, STORY_TRIES, type LessonState, type Outcome } from './logic.ts';

/** What a wrong pick was, in words, and the hint the lesson gave for it (if it has one of its own). */
export type Picked = { text: string; hint?: string };

/** One graded question, story or Skill check; an exam-style card gives one entry per part. */
export type Entry = {
  id: string;
  phase: 'story' | 'check';
  /** The chapter of a story question (0, 1, 2); null in the Skill check. */
  chapter: number | null;
  prompt: string;
  why: string;
  /** Turns an id kept in `wrong` into words. */
  picked: (wrongId: string) => Picked;
};

const optionPick = (options: { id: string; label: string; hint?: string }[]) => (id: string): Picked => {
  const o = options.find((x) => x.id === id);
  return o ? { text: o.label, hint: o.hint } : { text: id };
};

// History stores rejected chip IDs, not their positions. The same centimetre
// chip could have been placed in Δx or in a force box. Do not copy the live
// “right length” message into the recap, even for a single lost mark.
function buildPick(key: string, pick: Entry['picked']): Entry['picked'] {
  const cue = materialsUnitCue(key);
  if (!cue) return pick;
  return id => {
    // Both a formula and a chip used 'length' here.
    if (key === 'hooke/stiffness' && id === 'length') {
      return { text: 'Loaded length instead of extension', hint: 'Subtract the unloaded length first.' };
    }
    const p = pick(id);
    if (!p.hint || (id !== 'cm' && id !== 'mm')) return p;
    const conversion = id === 'cm' ? 'Divide centimetres by 100.' : 'Divide millimetres by 1000.';
    return { text: p.text, hint: cue + ' ' + conversion };
  };
}

function pickerOf(lessonId: string, s: Screen): (id: string) => Picked {
  switch (s.kind) {
    case 'choice':
    case 'tapFig':
      return optionPick(s.options);
    case 'build':
      return buildPick(lessonId + '/' + s.id, optionPick([...(s.choose?.options ?? []), ...s.chips]));
    case 'order':
      return (id) => ({ text: s.steps.find((x) => x.id === id)?.text ?? id, hint: s.hint });
    case 'spotError':
      return (id) => {
        const l = s.lines.find((x) => x.id === id);
        return l ? { text: l.text, hint: l.hint } : { text: id };
      };
    case 'sort':
      return (id) => {
        const it = s.items.find((x) => x.id === id);
        return it ? { text: it.label, hint: it.hint } : { text: id };
      };
    case 'graphPick':
      return (id) => ({ text: `Graph ${id}`, hint: s.graphs.find((g) => g.id === id)?.hint });
    case 'estimate':
      return (id) => ({ text: `${id} ${s.scale.unit}` });
    default:
      return (id) => ({ text: id });
  }
}

function partPicker(key: string, part: ExamPart): (id: string) => Picked {
  if (part.kind === 'choice') return optionPick(part.options);
  if (part.kind === 'build') return buildPick(key, optionPick(part.build.chips));
  return (id) => ({ text: part.steps.find((x) => x.id === id)?.text ?? id });
}

/** Every graded question of the lesson in the order it is met: the story first, then the Skill check. */
export function entriesOf(lesson: Lesson): Entry[] {
  const out: Entry[] = [];
  const add = (raw: Screen, phase: 'story' | 'check', chapter: number | null) => {
    const s = learnerScreen(lesson.id, raw);
    if (s.kind === 'examCard') {
      for (const part of s.parts) {
        const id = s.id + '.' + part.id;
        out.push({ id, phase, chapter, prompt: `${part.command} ${part.text}`, why: part.why, picked: partPicker(lesson.id + '/' + id, part) });
      }
    } else if (isQuestion(s)) {
      out.push({ id: s.id, phase, chapter, prompt: s.prompt, why: s.why, picked: pickerOf(lesson.id, s) });
    }
  };
  lesson.story.forEach((s, i) => add(s, 'story', chapterOf(lesson, i)));
  lesson.skillCheck.forEach((s) => add(s, 'check', null));
  return out;
}

export function skillCheckScore(lesson: Lesson, state: LessonState) {
  const score = { earned: 0, available: 0, partial: 0 };
  for (const screen of lesson.skillCheck) {
    const parts = screen.kind === 'examCard'
      ? screen.parts.map(part => ({ id: `${screen.id}.${part.id}`, marks: part.marks }))
      : [{ id: screen.id, marks: 1 }];
    for (const part of parts) {
      const earned = state.outcomes[part.id] === 'independent' ? part.marks : 0;
      const [got, worth] = state.marks?.[part.id] ?? [earned, part.marks];
      score.earned += got;
      score.available += worth;
      if (got > 0 && got < worth) score.partial++;
    }
  }
  return score;
}

/** The outcome kept for a question; a question somehow left unanswered counts as shown. */
const outcomeFor = (state: LessonState, id: string): Outcome => state.outcomes[id] ?? 'revealed';

/** The ribbon: a group of squares per chapter that has questions, then the Skill check. */
export type Ribbon = { groups: { label: string; cells: { id: string; outcome: Outcome }[] }[]; counts: Record<Outcome, number> };

export function ribbonOf(lesson: Lesson, state: LessonState): Ribbon {
  const entries = entriesOf(lesson).filter(e => countsForRun(lesson, state, e.id));
  const counts: Record<Outcome, number> = { independent: 0, assisted: 0, revealed: 0 };
  const groups: Ribbon['groups'] = [];
  const keys: { phase: Entry['phase']; chapter: number | null; label: string }[] = [
    { phase: 'story', chapter: null, label: 'DURING THE LESSON' },
    ...lesson.chapters.map((c, i) => ({ phase: 'story' as const, chapter: i, label: c.title.toUpperCase() })),
    { phase: 'check', chapter: null, label: 'SKILL CHECK' },
  ];
  for (const key of keys) {
    const cells = entries
      .filter(e => e.phase === key.phase && e.chapter === key.chapter)
      .map((e) => ({ id: e.id, outcome: outcomeFor(state, e.id) }));
    for (const cell of cells) counts[cell.outcome] += 1;
    if (cells.length > 0) groups.push({ label: key.label, cells });
  }
  return { groups, counts };
}

/** A complete Skill check need not mean every earlier answer was saved.
 * Never present the legacy fallback as an observed result. */
export function hasCompleteRibbon(ribbon: Ribbon, state: LessonState): boolean {
  return ribbon.groups.every(group => group.cells.every(cell => state.outcomes[cell.id] === cell.outcome));
}

/** The ribbon in words, for a screen reader: "9 on your own, 2 after a hint, 1 shown". */
export const ribbonLabel = (c: Record<Outcome, number>, assistedLabel = 'after a hint'): string =>
  `${c.independent} on your own, ${c.assisted} ${assistedLabel}, ${c.revealed} shown`;

/** "9/12": the questions answered right first time, out of all of them. */
export const onYourOwn = (c: Record<Outcome, number>): string => `${c.independent}/${c.independent + c.assisted + c.revealed}`;

/** The time on screens in whole minutes, at least one. */
export const minutesOf = (ms: number): number => Math.max(1, Math.round(ms / 60000));

/** Cuts a question to `n` characters at a word, adding an ellipsis. */
export function shorten(text: string, n = 80): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > n * 0.6 ? cut.slice(0, space) : cut).replace(/[,;:.\s]+$/, '')}…`;
}

/** A question that was not right first time, with what was picked and why it was wrong. */
export type Tripped = { id: string; prompt: string; picked: string | null; note: string };

function firstPick(lesson: Lesson, state: LessonState, entry: Entry, first: string): Picked | null {
  // These two old IDs each name both an equation and a value. Equations come first;
  // only a validated draft can tell us whether the learner missed one. Don't pass
  // historical misses to restoreBuild: it would infer an equation from the same ID.
  const shared = (lesson.id === 'viscosity' && entry.id === 'lab' && first === 'diameter')
    || (lesson.id === 'density-upthrust' && entry.id === 'weigh' && first === 'steel');
  if (!shared) return entry.picked(first);
  const screen = lesson.story.find(s => s.id === entry.id);
  if (screen?.kind !== 'build') return null;
  const draft = restoreBuild(screen, STORY_TRIES, state.picks[entry.id]);
  if (draft.equationMisses[0] === first) return entry.picked(first);
  if (draft.equationMisses.length || !draft.boxMisses) return null;
  return optionPick(learnerScreen(lesson.id, screen).chips)(first);
}

export function trippedUp(lesson: Lesson, state: LessonState): Tripped[] {
  const out: Tripped[] = [];
  for (const e of entriesOf(lesson)) {
    if (!countsForRun(lesson, state, e.id) || outcomeFor(state, e.id) === 'independent') continue;
    const first = state.wrong[e.id]?.[0];
    const p = first === undefined ? null : firstPick(lesson, state, e, first);
    out.push({ id: e.id, prompt: shorten(e.prompt), picked: p ? shorten(p.text, 90) : null, note: p?.hint ?? e.why });
  }
  return out;
}

/** The lesson's first prediction: what was said, what the puzzle showed, whether the guess was right. */
export function predictionOf(lesson: Lesson, state: LessonState): { you: string; was: string; right: boolean } | null {
  const raw = lesson.story.find((s) => s.kind === 'predict');
  if (!raw || raw.kind !== 'predict') return null;
  const predict = learnerScreen(lesson.id, raw);
  const pick = predict.options.find((o) => o.id === state.picks[predict.id]);
  const correct = predict.options.find((o) => o.correct);
  if (!pick || !correct) return null;
  return { you: pick.label, was: correct.label, right: pick.correct === true };
}

/** Add a second mark only if the lesson revisited the guess and actually recorded a grade. */
export function predictionMarks(lesson: Lesson, state: LessonState): boolean[] | null {
  const prediction = predictionOf(lesson, state);
  if (!prediction) return null;
  if (prediction.right) return [true];
  const revisit = puzzleMoment(lesson);
  const outcome = revisit ? screenOutcome(state, revisit) : undefined;
  if (outcome === undefined) return [false];
  // An estimate has one try; assisted here means outside the tolerance, not solved after a hint.
  return [false, revisit?.kind === 'estimate' ? outcome === 'independent' : outcome !== 'revealed'];
}

/** Follow up on past work without promising the exact date or contents of a new set. */
export function reviewLine(n: number): string {
  if (n === 0) return 'Nothing to review: every answer was right first time.';
  return n === 1 ? '1 question to revisit. Find it under Review past work in Practice.'
    : `${n} questions to revisit. Find them under Review past work in Practice.`;
}

function kindOf(outcomes: readonly (Outcome | undefined)[]): Outcome {
  if (outcomes.length > 0 && outcomes.every(o => o === 'independent')) return 'independent';
  return outcomes.filter(o => o === 'revealed').length * 2 > outcomes.length ? 'revealed' : 'assisted';
}

/** Each final question part is one piece of evidence, regardless of mark weight. */
export function stampKind(lesson: Lesson, state: LessonState): Outcome {
  return kindOf(lesson.skillCheck.flatMap(questionIds).map(id => state.outcomes[id]));
}

/** Call with checked entries only, not the offered set or unsubmitted writing. */
export function checkedSelfMarks(items: readonly { lesson: Lesson | undefined; id: string }[]): number {
  return items.filter(({ lesson, id }) => isSelfMarked(lesson, id.split('|', 1)[0])).length;
}

export function lessonVerdict(lesson: Lesson, state: LessonState) {
  const ids = lesson.skillCheck.flatMap(questionIds);
  const outcomes = ids.map(id => state.outcomes[id]);
  const kind = kindOf(outcomes);
  const score = skillCheckScore(lesson, state);
  const complete = outcomes.length > 0 && outcomes.every(o => o !== undefined);
  const stamp = !complete ? 'Incomplete record'
    : kind === 'independent' ? 'On your own'
    : kind === 'revealed' ? 'Answers shown'
    : score.partial > 0 ? 'Partial credit' : 'With some help';
  const selfMarked = ids.some(id => (state.outcomes[id] !== undefined || state.marks?.[id] !== undefined) && isSelfMarked(lesson, id));
  return { kind, stamp, score, selfMarked };
}
