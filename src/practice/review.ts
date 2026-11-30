// The old spaced-review queue (Leitner boxes 0–4, intervals 1/1/3/7/21 days), kept only to carry saved queues over
// into the memory model (memory.ts, fromQueue), plus two helpers every practice set uses.
import type { Outcome } from '../session/logic.ts';
import { dayNumber } from '../session/streak.ts';
import type { Item } from './bank.ts';

export type Box = 0 | 1 | 2 | 3 | 4;
/** Days until the next showing for each box. */
export const INTERVALS = [1, 1, 3, 7, 21] as const;

/** One question in the queue: its box, the day it is due ('YYYY-MM-DD') and how it was last answered. */
export type Entry = { key: string; box: Box; due: string; last: Outcome };
export type Queue = Record<string, Entry>;

/** The questions due on `today` or earlier, the most overdue first. */
export function dueEntries(queue: Queue, today: string): Entry[] {
  const t = dayNumber(today);
  return Object.values(queue)
    .filter((e) => dayNumber(e.due) <= t)
    .sort((a, b) => dayNumber(a.due) - dayNumber(b.due) || a.key.localeCompare(b.key));
}

/** "tomorrow", "in 3 days". */
export function whenText(day: string, today: string): string {
  const n = dayNumber(day) - dayNumber(today);
  return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
}

/** Puts the items in an order where, as far as possible, no two in a row come from the same lesson. */
export function spreadLessons(items: Item[]): Item[] {
  const left = [...items];
  const out: Item[] = [];
  while (left.length) {
    const i = left.findIndex((it) => it.lessonId !== out[out.length - 1]?.lessonId);
    out.push(...left.splice(i < 0 ? 0 : i, 1));
  }
  return out;
}
