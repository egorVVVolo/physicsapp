// "Worth a look" on the Me tab: up to three lessons that deserve attention, each with its reason in one line and
// the questions to practise. In order: a mistake made in two lessons, then memory that is fading, then lessons
// where several answers still needed help. One card per lesson.
import type { Item } from './bank.ts';
import { SECURE_S, dueItems, itemsForMistake, weakReason, weakSpots, type Memory } from './memory.ts';
import { spreadLessons } from './review.ts';

export type Focus = { lessonId: string; reason: string; items: Item[] };

const SET = 3;
/** A lesson with this many answers that were not right on their own is worth a look. */
const HELP_AT = 2;

const byLesson = (items: Item[]): [string, Item[]][] => {
  const map = new Map<string, Item[]>();
  for (const it of items) map.set(it.lessonId, [...(map.get(it.lessonId) ?? []), it]);
  return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
};

export function focusTopics(mem: Memory, bank: Item[], today: string, max = 3): Focus[] {
  const out: Focus[] = [];
  const add = (f: Focus) => {
    if (out.length < max && f.items.length > 0 && !out.some((o) => o.lessonId === f.lessonId)) out.push(f);
  };
  const inBank = new Set(bank.map((it) => it.lessonId));
  for (const spot of weakSpots(mem, bank)) {
    // the card carries the lesson where the mistake happened last
    const slips = mem.slips.filter((s) => s.mistake === spot.mistake && inBank.has(s.key.split('/')[0]));
    const last = slips.reduce<(typeof slips)[number] | undefined>((a, s) => (!a || s.day >= a.day ? s : a), undefined);
    if (last) add({ lessonId: last.key.split('/')[0], reason: weakReason(spot), items: itemsForMistake(mem, bank, spot.mistake, today, SET) });
  }
  // fading: questions that were known for a week or more and are due again
  for (const [lessonId, items] of byLesson(dueItems(mem, bank, today).filter((it) => mem.cards[it.key].s >= SECURE_S))) {
    add({ lessonId, reason: items.length === 1 ? 'One question here is starting to fade.' : `${items.length} questions here are starting to fade.`, items: spreadLessons(items.slice(0, SET)) });
  }
  const shaky = bank.filter((it) => mem.cards[it.key] && mem.cards[it.key].last !== 'independent');
  for (const [lessonId, items] of byLesson(shaky)) {
    if (items.length >= HELP_AT) add({ lessonId, reason: `You needed help on ${items.length} questions here.`, items: items.slice(0, SET) });
  }
  return out;
}
