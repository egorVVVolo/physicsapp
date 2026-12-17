// The memory model, as pure functions. It replaces the Leitner boxes of review.ts.
//
// Every question the learner has met is a card with a stability S (days) and a difficulty D (1 easy … 10 hard).
// The chance to recall it t days after it was last seen is R = 0.9^(t / S): after S days, nine in ten.
// A card is due once R falls below 0.85. Right on your own makes S grow (more when the recall was late and the
// question is easy); right after a hint makes it grow a little; a shown answer drops it back to half a day (due tomorrow).
//
// A specification point is Not started, Learning, Secure (every question known for a week or more, and still
// remembered) or Fading (it was secure, but the memory has worn thin). No percentages reach the screen.
//
// Wrong answers carry a misconception id (`mistake` on options, chips, lines…). The same mistake in two lessons is
// a weak spot: practice brings back the questions that test it, until two of them are answered right after the slip.
import { lessons } from '../content/lessons.ts';
import { pickables, questionOf } from '../content/mistakes.ts';
import type { ExamPart, Lesson, Screen } from '../content/types.ts';
import type { Outcome } from '../session/logic.ts';
import { addDays, dayNumber } from '../session/streak.ts';
import type { Item } from './bank.ts';
import { INTERVALS, spreadLessons, type Queue } from './review.ts';

// ── Cards ────────────────────────────────────────────────────────────────────────────────

/** One question in memory. `seen` is the day it was last answered ('YYYY-MM-DD'), `n` how many times. */
export type Card = { s: number; d: number; seen: string; n: number; lapses: number; last: Outcome };
/** A wrong answer that stands for a misconception: which, in which question ('lessonId/screenId'), on which day. */
export type Slip = { mistake: string; key: string; day: string };
export type Memory = { v: 1; cards: Record<string, Card>; slips: Slip[] };

export const emptyMemory = (): Memory => ({ v: 1, cards: {}, slips: [] });

/** Due once the chance of recall falls below this. */
export const DUE_R = 0.85;
/** Known for this many days: the card counts as secure. */
export const SECURE_S = 7;
const MAX_S = 365;
const MIN_S = 0.5;
/** R = DUE_R this many stabilities after the last answer (ln 0.85 / ln 0.9 ≈ 1.54). */
const DUE_AFTER = Math.log(DUE_R) / Math.log(0.9);

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const round = (x: number) => Math.round(x * 100) / 100;

/** The chance to recall the card on `today`. */
export function recall(card: Card, today: string): number {
  const t = Math.max(0, dayNumber(today) - dayNumber(card.seen));
  return Math.pow(0.9, t / card.s);
}

/** The first day R is below DUE_R. */
export function dueDay(card: Card): string {
  return addDays(card.seen, Math.max(1, Math.ceil(card.s * DUE_AFTER)));
}

export const isDue = (card: Card, today: string) => recall(card, today) < DUE_R;

/** The card after an answer on `today`. A first answer (in the lesson) sets S and D from the outcome alone. */
export function answer(card: Card | undefined, outcome: Outcome, today: string): Card {
  if (!card) {
    const first = { independent: [3, 4], assisted: [1, 6], revealed: [MIN_S, 7] }[outcome];
    return { s: first[0], d: first[1], seen: today, n: 1, lapses: 0, last: outcome };
  }
  const r = recall(card, today);
  const base = { seen: today, n: card.n + 1, last: outcome };
  if (outcome === 'independent') {
    const ease = (11 - card.d) / 10; // 1.0 for the easiest, 0.1 for the hardest
    const growth = 1 + 1.6 * ease * (0.3 + 4 * (1 - r)); // recalled late: grows more; again the same day: a little
    return { ...card, ...base, s: round(clamp(card.s * growth, MIN_S, MAX_S)), d: round(clamp(card.d - 0.3, 1, 10)) };
  }
  if (outcome === 'assisted') return { ...card, ...base, s: round(clamp(card.s * 1.2, MIN_S, MAX_S)), d: round(clamp(card.d + 1, 1, 10)) };
  return { ...card, ...base, s: MIN_S, d: round(clamp(card.d + 2, 1, 10)), lapses: card.lapses + 1 };
}

/** A finished lesson or a practice set: every answered question updates its card, every wrong pick with a mistake id is kept. */
export function recordAnswers(mem: Memory, answers: { key: string; outcome: Outcome }[], slips: Slip[], today: string): Memory {
  // An exam-only finish can have genuine slips but no standalone review cards.
  if (!answers.length && !slips.length) return mem;
  const cards = { ...mem.cards };
  for (const a of answers) cards[a.key] = answer(cards[a.key], a.outcome, today);
  return { v: 1, cards, slips: [...mem.slips, ...slips].slice(-200) };
}

// ── Mistakes ─────────────────────────────────────────────────────────────────────────────

/** Every `mistake` id a question carries, on any of its wrong answers (the figure is not searched). */
export function mistakesOf(screen: Screen): string[] {
  const out = new Set<string>();
  const walk = (x: unknown, key?: string) => {
    if (key === 'fig' || key === 'scene' || key === 'after' || !x || typeof x !== 'object') return;
    if (Array.isArray(x)) return x.forEach((y) => walk(y));
    const o = x as Record<string, unknown>;
    if (typeof o.mistake === 'string') out.add(o.mistake);
    for (const [k, v] of Object.entries(o)) walk(v, k);
  };
  walk(screen);
  return [...out];
}

/**
 * The mistake id behind a wrong pick (an option, chip, line, item or graph id) on a screen or exam part, if the
 * content names one. "Find the mistake": any line picked wrongly means the learner missed the wrong line's mistake.
 */
export function mistakeOfPick(q: Screen | ExamPart, pickId: string): string | undefined {
  if ('kind' in q && q.kind === 'spotError') return q.lines.find((l) => l.wrong)?.mistake;
  return pickables(q).find((p) => p.id === pickId && p.mistake)?.mistake;
}

/** The slips of one lesson run: its wrong picks (question id, 'screen.part' for exam cards → picked ids) turned into mistake ids. */
export function slipsOfRun(lesson: Lesson, wrong: Record<string, string[]>, today: string): Slip[] {
  const out: Slip[] = [];
  for (const [qid, picks] of Object.entries(wrong)) {
    const q = questionOf(lesson, qid);
    if (!q) continue;
    // one slip per mistake per question: two wrong tries at the same thing are one mistake
    const found = new Set(picks.map((p) => mistakeOfPick(q, p)).filter((m): m is string => !!m));
    for (const mistake of found) out.push({ mistake, key: `${lesson.id}/${qid}`, day: today });
  }
  return out;
}

const lessonOf = (key: string) => key.split('/')[0];

/** What each mistake id means, as the end of "You … twice, in 2 lessons." */
export const MISTAKE_NAMES: Record<string, string> = {
  'X-TRIG': 'picked the wrong side or angle for sin and cos',
  'X-RADIUS': 'mixed up radius and diameter',
  'X-UNITS': 'left a unit unconverted',
  'X-HALF': 'lost the ½',
  'X-ROOT': 'missed a square or a square root',
  'K-SIGN-CONV': 'lost a sign',
  'K-DIST-DISP': 'mixed up distance and displacement',
  'K-SPEED-VEL': 'mixed up speed and velocity',
  'K-SCALAR-VEC': 'added vectors like plain numbers',
  'K-POINT-INTERVAL': 'used the wrong interval',
  'K-SLOPE-HEIGHT': 'mixed up the height, gradient and area of a graph',
  'K-AREA-SIGN': 'ignored the sign of an area',
  'K-ACC-DIR': 'gave acceleration the wrong direction',
  'K-TOP-ZERO-A': 'made the acceleration zero at the top',
  'K-SUVAT-PICK': 'picked an equation that does not fit what you know',
  'K-HIDDEN-KNOWN': 'missed a value hidden in the words',
  'K-ROOT-PICK': 'took the wrong root',
  'K-BRAKE-LINEAR': 'made braking distance grow in step with speed',
  'K-RELEASE-REST': 'started a moving body from rest',
  'K-PROJ-TIME': 'let sideways speed change the fall time',
  'K-PROJ-HORIZ-A': 'changed the sideways velocity in flight',
  'F-BY-NOT-ON': 'mixed up forces on a body with forces it exerts',
  'F-MOTION-FORCE': 'added a force just to keep something moving',
  'F-SMOOTH-DIR': 'turned the push of a smooth surface the wrong way',
  'F-FRICTION-WHOLE': 'got friction at a steady speed wrong',
  'F-N-EQUALS-W': 'took the normal reaction as always equal to the weight',
  'F-FBD-MOTION': 'read the direction of motion off the forces',
  'F-APPLIED-NOT-RESULTANT': 'used one force instead of the resultant',
  'F-MASS-WEIGHT': 'mixed up mass and weight',
  'F-PART-MASS': 'accelerated only part of the mass',
  'F-WEIGHT-FORGOT': 'got the weight wrong in the resultant',
  'F-PAIR': 'mixed up third-law pairs with balanced forces',
  'F-START-SLOW': 'changed the acceleration at the very start of a fall',
  'F-CHUTE-UP': 'tied the resultant to the direction of motion',
  'F-TERMINAL-NO-FORCE': 'removed the resultant while the speed was changing',
  'F-DRAG-LINEAR': 'made drag grow in step with speed',
  'P-UNIT': 'got momentum or its unit wrong',
  'P-SPEED-ONLY': 'judged momentum by speed alone',
  'P-SPEED-KEPT': 'passed on speed instead of momentum',
  'P-ONE-MASS': 'divided by the wrong mass',
  'P-TOTAL-SIZES': 'added momenta without their directions',
  'P-ALWAYS': 'kept momentum constant with an outside force acting',
  'M-POINT': 'used the wrong distance for a moment',
  'M-UNIT': 'built a moment the wrong way',
  'M-SENSE': 'added moments that turn opposite ways',
  'M-BIG-FORCE': 'gave the bigger force the bigger moment',
  'M-THROUGH': 'gave a moment to a force through the pivot',
  'M-CANCEL': 'cancelled forces whose moments add',
  'B-SAME-SIDE': 'lost one of the moments on the same side',
  'B-SELF-WEIGHT': 'misplaced or forgot the weight of the beam',
  'B-END': 'measured from the end instead of the pivot',
  'B-SHARED': 'shared the load equally between two supports',
  'B-EQUAL-WEIGHT': 'took balance to mean equal weights',
  'B-INVERSE': 'turned the ratio of a balance upside down',
  'B-ONE-POINT': 'allowed moments only about a real pivot',
  'W-RESULTANT': 'counted no work at a steady speed',
  'W-UNIT': 'built work the wrong way',
  'W-WEIGHT': 'used a distance that the force does not act along',
  'W-EFFORT': 'counted effort as work',
  'W-WHOLE': 'used the whole force instead of its component',
  'E-MOMENTUM': 'used mv for kinetic energy',
  'E-LINEAR': 'made kinetic energy grow in step with speed',
  'E-MASS-HEIGHT': 'let the mass change the height',
  'E-FINAL': 'used the wrong change in kinetic energy',
  'C-ADD-SPEED': 'added speeds instead of energies',
  'C-START': 'left out the starting energy',
  'C-HEIGHT-DIST': 'mixed up the height and the distance moved',
  'C-DIRECTION': 'let the path change the energy',
  'C-LOST': 'got the energy lost to friction wrong',
  'P-NOT-RATE': 'gave work instead of power',
  'P-STEADY': 'counted no power at a steady speed',
  'P-F-V': 'combined force and speed the wrong way',
  'P-ONE-FACTOR': 'changed only one factor of the power',
  'EFF-WASTED': 'used the wasted power for efficiency',
  'EFF-DIRECTION': 'swapped input and useful power',
  'D-UPSIDE': 'turned density upside down',
  'U-BODY': 'used the body instead of the fluid for upthrust',
  'U-MASS': 'gave a mass where upthrust is a weight',
  'F-VOLUME': 'got the displaced volume wrong',
  'F-FULL': 'got upthrust and weight wrong for a floating body',
  'V-SIZE-LINEAR': 'made a double-sized ball only twice as much',
  'V-NO-UPTHRUST': 'left out the upthrust',
  'V-DRAG-SIZE': 'forgot that drag depends on size and speed',
  'V-ANY': 'used Stokes’ law where the flow is not laminar',
  'V-DRAG-UP': 'pointed drag the wrong way',
  'H-LENGTH': 'used a length instead of the extension',
  'H-UPSIDE': 'turned stiffness upside down',
  'H-SHARE': 'shared the load along one spring',
  'H-MATERIAL': 'treated stiffness as a property of the material',
  'H-SOFTER': 'got which spring is stiffer wrong',
  'H-ONE-LOAD': 'used one load with a change in length',
  'Y-STRAIN-DX': 'mixed up strain and extension',
  'Y-PI': 'got the area of a circle wrong',
  'Y-WIDTH': 'forgot that area grows with the width squared',
  'Y-MATERIAL-K': 'mixed up stiffness and the Young modulus',
  'Y-LONG-THIN': 'changed the Young modulus with the shape of the wire',
};

/**
 * Weak spots: mistakes made in two or more lessons and not yet cleared. A mistake is cleared once, after its last
 * slip, two questions that test it were answered right on their own. Most lessons first.
 */
export function weakSpots(mem: Memory, bank: Item[]): { mistake: string; lessons: number; times: number }[] {
  const by = new Map<string, Slip[]>();
  for (const s of mem.slips) by.set(s.mistake, [...(by.get(s.mistake) ?? []), s]);
  const out: { mistake: string; lessons: number; times: number }[] = [];
  for (const [mistake, slips] of by) {
    const lessonsHit = new Set(slips.map((s) => lessonOf(s.key))).size;
    if (lessonsHit < 2) continue;
    const lastSlip = Math.max(...slips.map((s) => dayNumber(s.day)));
    const cleared = bank.filter((it) => {
      const c = mem.cards[it.key];
      return c && c.last === 'independent' && dayNumber(c.seen) > lastSlip && mistakesOf(it.screen).includes(mistake);
    }).length;
    if (cleared < 2) out.push({ mistake, lessons: lessonsHit, times: slips.length });
  }
  return out.sort((a, b) => b.lessons - a.lessons || b.times - a.times || a.mistake.localeCompare(b.mistake));
}

/** "twice", "3 times". */
const times = (n: number) => (n === 2 ? 'twice' : `${n} times`);

export function weakReason(spot: { mistake: string; lessons: number; times: number }): string {
  const name = MISTAKE_NAMES[spot.mistake];
  return name ? `You ${name} ${times(spot.times)}, in ${spot.lessons} lessons.` : `The same mistake came up in ${spot.lessons} lessons.`;
}

// ── Topics ───────────────────────────────────────────────────────────────────────────────

export type TopicState = 'not-started' | 'learning' | 'secure' | 'fading';

/**
 * A specification point from the cards of its questions (`keys`: the bank of every lesson that teaches it).
 * Secure: every question has a card known for SECURE_S days and, on average, still remembered. Fading: the same
 * cards, but the average chance of recall has fallen below DUE_R. Anything begun short of that: Learning.
 */
export function topicState(mem: Memory, keys: string[], started: boolean, today: string): TopicState {
  const cards = keys.map((k) => mem.cards[k]).filter((c): c is Card => !!c);
  if (cards.length === 0) return started ? 'learning' : 'not-started';
  if (cards.length < keys.length || cards.some((c) => c.s < SECURE_S)) return 'learning';
  const mean = cards.reduce((sum, c) => sum + recall(c, today), 0) / cards.length;
  return mean >= DUE_R ? 'secure' : 'fading';
}

// ── Picking questions ────────────────────────────────────────────────────────────────────

/** The due questions, the weakest memory (lowest R) first. */
export function dueItems(mem: Memory, bank: Item[], today: string): Item[] {
  return bank
    .filter((it) => mem.cards[it.key] && isDue(mem.cards[it.key], today))
    .sort((a, b) => recall(mem.cards[a.key], today) - recall(mem.cards[b.key], today) || a.key.localeCompare(b.key));
}

/** Questions that test a mistake, the ones not yet known first. */
export function itemsForMistake(mem: Memory, bank: Item[], mistake: string, today: string, n = 3): Item[] {
  const r = (it: Item) => (mem.cards[it.key] ? recall(mem.cards[it.key], today) * Math.min(1, mem.cards[it.key].s / SECURE_S) : 0);
  return spreadLessons(bank.filter((it) => mistakesOf(it.screen).includes(mistake)).sort((a, b) => r(a) - r(b) || a.key.localeCompare(b.key)).slice(0, n));
}

/**
 * Today's review, mixed across lessons: the due questions (weakest first), one question for the top weak spot,
 * then, to make up `n`, questions never practised (the newest lessons first).
 */
export function pickReview(mem: Memory, bank: Item[], today: string, n = 5): Item[] {
  const out: Item[] = [];
  const add = (it: Item | undefined) => it && !out.some((o) => o.key === it.key) && out.length < n && out.push(it);
  const due = dueItems(mem, bank, today);
  due.slice(0, n - 1).forEach(add);
  const spot = weakSpots(mem, bank)[0];
  if (spot) add(itemsForMistake(mem, bank, spot.mistake, today, 1)[0]);
  due.forEach(add);
  bank.filter((it) => !mem.cards[it.key] || mem.cards[it.key].n === 1).reverse().forEach(add);
  return spreadLessons(out);
}

/** A practice set leaning on what is weakest: the lowest chance of recall (never seen counts as weak), mixed across lessons. */
export function pickWeighted(mem: Memory, bank: Item[], today: string, n: number): Item[] {
  const r = (it: Item) => (mem.cards[it.key] ? recall(mem.cards[it.key], today) * (mem.cards[it.key].last === 'independent' ? 1 : 0.5) : 0.4);
  return spreadLessons([...bank].sort((a, b) => r(a) - r(b) || a.key.localeCompare(b.key)).slice(0, n));
}

/** Questions whose last answer was not right on your own, the newest lessons last, up to `n`. */
export function mistakeItems(mem: Memory, bank: Item[], n = 8): Item[] {
  return spreadLessons(bank.filter((it) => mem.cards[it.key] && mem.cards[it.key].last !== 'independent').slice(0, n));
}

/** The next day after `today` when questions of the bank fall due, and how many. */
export function nextReviewDay(mem: Memory, bank: Item[], today: string): { day: string; count: number } | null {
  const t = dayNumber(today);
  const days = bank.map((it) => mem.cards[it.key]).filter((c): c is Card => !!c).map(dueDay).filter((d) => dayNumber(d) > t).sort();
  if (days.length === 0) return null;
  return { day: days[0], count: days.filter((d) => d === days[0]).length };
}


/** The slips of a practice set: wrong picks per question key ('lessonId/screenId'). */
export function slipsOfPractice(items: Item[], wrong: Record<string, string[]>, today: string): Slip[] {
  const out: Slip[] = [];
  for (const it of items) {
    // As in a lesson run, two steps can demonstrate the same misconception.
    const found = new Set((wrong[it.key] ?? []).map(p => mistakeOfPick(it.screen, p)));
    for (const mistake of found) if (mistake) out.push({ mistake, key: it.key, day: today });
  }
  return out;
}

// ── What next ────────────────────────────────────────────────────────────────────────────

export type NextStep =
  | { kind: 'review'; items: Item[]; reason: string }
  | { kind: 'practise'; items: Item[]; reason: string }
  | { kind: 'continue'; lessonId: string; reason: string }
  | { kind: 'start'; lessonId: string; reason: string }
  | { kind: 'rest'; reason: string };

export type NextInput = {
  mem: Memory;
  /** The question bank of the finished lessons. */
  bank: Item[];
  /** Every specification point with a name and the state from topicState. */
  topics: { name: string; state: TopicState }[];
  /** A lesson begun and not finished. */
  inProgress?: string;
  /** The first lesson not finished, in course order. */
  nextLesson?: string;
  /** The lesson finished most recently. */
  lastLesson?: string;
};

/** Due questions piling up past this: review before anything new. */
export const DUE_PILE = 10;

/** Ends a reason with a full stop, unless it already ends with ? or !. */
const stop = (t: string) => (/[?!.]$/.test(t) ? t : `${t}.`);

/**
 * The one thing to do now, with the reason in one line:
 * fading topics → review; a pile of due questions → review; a lesson begun → continue; a mistake made in two
 * lessons → practise it; three or more questions of the last lesson needed help and were not practised since →
 * practise them; otherwise the next lesson; at the very end, whatever is due, or rest.
 */
export function nextStep(x: NextInput, today: string): NextStep {
  const { mem, bank } = x;
  const fading = x.topics.filter((t) => t.state === 'fading');
  const due = dueItems(mem, bank, today);
  if (fading.length > 0 && due.length > 0) {
    return { kind: 'review', items: pickReview(mem, bank, today), reason: fading.length === 1 ? `${fading[0].name} is fading.` : `${fading.length} topics are fading.` };
  }
  if (due.length >= DUE_PILE) return { kind: 'review', items: pickReview(mem, bank, today), reason: `${due.length} questions are due.` };
  if (x.inProgress && lessons[x.inProgress]) return { kind: 'continue', lessonId: x.inProgress, reason: 'Pick up where you left off.' };
  const spot = weakSpots(mem, bank)[0];
  if (spot) {
    const items = itemsForMistake(mem, bank, spot.mistake, today, 3);
    if (items.length > 0) return { kind: 'practise', items, reason: weakReason(spot) };
  }
  if (x.lastLesson && lessons[x.lastLesson]) {
    const shaky = bank.filter((it) => it.lessonId === x.lastLesson && mem.cards[it.key]?.n === 1 && mem.cards[it.key].last !== 'independent');
    if (shaky.length >= 3) {
      return { kind: 'practise', items: shaky.slice(0, 3), reason: stop(`You needed help on ${shaky.length} questions in ${lessons[x.lastLesson].title}`) };
    }
  }
  if (x.nextLesson && lessons[x.nextLesson]) return { kind: 'start', lessonId: x.nextLesson, reason: stop(`Next: ${lessons[x.nextLesson].title}`) };
  if (due.length > 0) return { kind: 'review', items: pickReview(mem, bank, today), reason: due.length === 1 ? '1 question is due.' : `${due.length} questions are due.` };
  const next = nextReviewDay(mem, bank, today);
  const soon = next ? dayNumber(next.day) - dayNumber(today) : null;
  return { kind: 'rest', reason: soon === null ? 'All caught up.' : `All caught up. Next review ${soon === 1 ? 'tomorrow' : `in ${soon} days`}.` };
}

// ── Saving and the old queue ─────────────────────────────────────────────────────────────

/**
 * The old Leitner queue as cards, due on the same day as before: the last answer is put one interval before the
 * due day, and S is chosen so that R reaches DUE_R exactly then.
 */
export function fromQueue(queue: Queue): Memory {
  const cards: Record<string, Card> = {};
  for (const [storedKey, e] of Object.entries(queue)) {
    if (!e || !Number.isInteger(e.box) || e.box < 0 || e.box >= INTERVALS.length ||
      !OUTCOMES.has(e.last) || !validDay(e.due)) continue;
    // Some early queues kept the id only as the dictionary key.
    const key = typeof e.key === 'string' && e.key ? e.key : storedKey;
    const gap = INTERVALS[e.box];
    const d = e.last === 'independent' ? 5 - e.box * 0.5 : e.last === 'assisted' ? 6 : 7;
    cards[key] = { s: Math.max(MIN_S, Math.floor((gap / DUE_AFTER) * 1000) / 1000), d, seen: addDays(e.due, -gap), n: e.box + 1, lapses: 0, last: e.last };
  }
  return { v: 1, cards, slips: [] };
}

const OUTCOMES = new Set<string>(['independent', 'assisted', 'revealed']);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// RegExp.test coerces arrays such as ['2026-03-10'] to strings. Such an
// entry can survive until a second slip triggers dayNumber and blank Review.
function validDay(value: unknown): value is string {
  return typeof value === 'string' && DAY.test(value) && addDays(value, 0) === value;
}

/** Saved memory, checked card by card; nothing saved yet → the old queue carried over. */
export function parseMemory(json: string | null, oldQueue: Queue): Memory {
  if (!json) return fromQueue(oldQueue);
  try {
    const raw = JSON.parse(json) as Partial<Memory>;
    if (raw?.v !== 1 || !raw.cards || typeof raw.cards !== 'object' || Array.isArray(raw.cards)) return fromQueue(oldQueue);
    // Some old cards have no lapse counter. Keep recall history and start
    // counting from zero rather than incrementing undefined to NaN.
    const cards = Object.fromEntries(
      Object.entries(raw.cards).filter(
        ([, c]) => c && Number.isFinite(c.s) && c.s > 0 && Number.isFinite(c.d) && validDay(c.seen) &&
          OUTCOMES.has(c.last) && Number.isInteger(c.n) && c.n >= 1,
      ).map(([key, c]) => [key, Number.isSafeInteger(c.lapses) && c.lapses >= 0 ? c : { ...c, lapses: 0 }]),
    ) as Record<string, Card>;
    const slips = (Array.isArray(raw.slips) ? raw.slips : []).filter((s) => s && typeof s.mistake === 'string' && typeof s.key === 'string' && validDay(s.day));
    return { v: 1, cards, slips };
  } catch {
    return fromQueue(oldQueue);
  }
}
