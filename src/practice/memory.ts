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
import type { Lesson, Screen } from '../content/types.ts';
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

/** The mistake id behind a wrong pick (an option, chip, line, item or graph id), if the content names one. */
export function mistakeOfPick(screen: Screen, pickId: string): string | undefined {
  let found: string | undefined;
  const walk = (x: unknown, key?: string) => {
    if (found || key === 'fig' || key === 'scene' || key === 'after' || !x || typeof x !== 'object') return;
    if (Array.isArray(x)) return x.forEach((y) => walk(y));
    const o = x as Record<string, unknown>;
    if (o.id === pickId && typeof o.mistake === 'string') found = o.mistake;
    else for (const [k, v] of Object.entries(o)) walk(v, k);
  };
  walk(screen);
  return found;
}

/** The slips of one lesson run: its wrong picks (question id → picked ids) turned into mistake ids. */
export function slipsOfRun(lesson: Lesson, wrong: Record<string, string[]>, today: string): Slip[] {
  const screens = [...lesson.story, ...lesson.skillCheck];
  const out: Slip[] = [];
  for (const [qid, picks] of Object.entries(wrong)) {
    const screen = screens.find((s) => s.id === qid.split('.')[0]);
    if (!screen) continue;
    for (const p of picks) {
      const mistake = mistakeOfPick(screen, p);
      if (mistake) out.push({ mistake, key: `${lesson.id}/${qid}`, day: today });
    }
  }
  return out;
}

const lessonOf = (key: string) => key.split('/')[0];

/** Short names for the reason line: "You mixed up mass and weight twice". More come with the tags in the content. */
export const MISTAKE_NAMES: Record<string, string> = {
  'F-MASS-WEIGHT': 'mixed up mass and weight',
  'K-SIGN-CONV': 'lost a sign',
  'K-ACC-DIR': 'gave acceleration the direction of motion',
  'K-DIST-DISP': 'mixed up distance and displacement',
  'F-APPLIED-NOT-RESULTANT': 'used one force instead of the resultant',
  'P-SCALAR': 'dropped the sign of a momentum',
  'M-POINT': 'used the wrong distance for a moment',
  'E-HALF': 'forgot the ½',
  'C-START': 'left out the starting energy',
  'V-DIAMETER': 'used a diameter for the radius',
  'Y-RADIUS': 'used a diameter for the radius',
  'H-LENGTH': 'used the length for the extension',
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
  for (const it of items) for (const p of wrong[it.key] ?? []) {
    const mistake = mistakeOfPick(it.screen, p);
    if (mistake) out.push({ mistake, key: it.key, day: today });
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
  const days = Object.values(mem.cards).map((c) => dayNumber(dueDay(c)) - dayNumber(today)).filter((n) => n > 0);
  const soon = days.length ? Math.min(...days) : null;
  return { kind: 'rest', reason: soon === null ? 'All caught up.' : `All caught up. Next review ${soon === 1 ? 'tomorrow' : `in ${soon} days`}.` };
}

// ── Saving and the old queue ─────────────────────────────────────────────────────────────

/**
 * The old Leitner queue as cards, due on the same day as before: the last answer is put one interval before the
 * due day, and S is chosen so that R reaches DUE_R exactly then.
 */
export function fromQueue(queue: Queue): Memory {
  const cards: Record<string, Card> = {};
  for (const e of Object.values(queue)) {
    const gap = INTERVALS[e.box];
    const d = e.last === 'independent' ? 5 - e.box * 0.5 : e.last === 'assisted' ? 6 : 7;
    cards[e.key] = { s: Math.max(MIN_S, Math.floor((gap / DUE_AFTER) * 1000) / 1000), d, seen: addDays(e.due, -gap), n: e.box + 1, lapses: 0, last: e.last };
  }
  return { v: 1, cards, slips: [] };
}

const OUTCOMES = new Set<string>(['independent', 'assisted', 'revealed']);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Saved memory, checked card by card; nothing saved yet → the old queue carried over. */
export function parseMemory(json: string | null, oldQueue: Queue): Memory {
  if (!json) return fromQueue(oldQueue);
  try {
    const raw = JSON.parse(json) as Partial<Memory>;
    if (raw?.v !== 1 || !raw.cards || typeof raw.cards !== 'object') return fromQueue(oldQueue);
    const cards = Object.fromEntries(
      Object.entries(raw.cards).filter(
        ([, c]) => c && typeof c.s === 'number' && c.s > 0 && typeof c.d === 'number' && typeof c.seen === 'string' && DAY.test(c.seen) && OUTCOMES.has(c.last) && typeof c.n === 'number',
      ),
    ) as Record<string, Card>;
    const slips = (Array.isArray(raw.slips) ? raw.slips : []).filter((s) => s && typeof s.mistake === 'string' && typeof s.key === 'string' && DAY.test(s.day));
    return { v: 1, cards, slips };
  } catch {
    return fromQueue(oldQueue);
  }
}
