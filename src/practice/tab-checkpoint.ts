import { pickables } from '../content/mistakes.ts';
import type { ExamPart } from '../content/types.ts';
import type { Outcome } from '../session/logic.ts';
import { pairedCheckOf, type PracticeItem, type PracticeResult } from './checked-set.ts';
import type { Memory } from './memory.ts';
import { momentumRecovery } from './momentum-checkpoint.ts';
import { MOTION_RETRY_MODE } from './motion-retry.ts';

export const LIMIT_AGE = 3 * 60 * 60 * 1000;
const LIMIT_BYTES = 48_000;
type Context = { mode: string; today: string; now: number; memory: Memory };
type Slot = { key: string; item: PracticeItem; index: number; part?: ExamPart };
type Row = { key: string; o: Outcome; mark?: [number, number]; picks?: string[] };
export type RestoredPractice = { items: PracticeItem[]; index: number; result: PracticeResult; partScores: number[]; blocked: boolean; updated?: true };
const dict = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const outcome = (x: unknown): x is Outcome => x === 'independent' || x === 'assisted' || x === 'revealed';
const canStore = (mode: string) => mode === MOTION_RETRY_MODE || /^(review|mistakes|mock|next|(?:level|topic)-[a-z0-9-]+)$/.test(mode);

const tags = new WeakMap<object, string>();
function tag(item: PracticeItem, memory: Memory) {
  // Cheap change detection on immutable authored data, not a security or authentication token.
  let authored = tags.get(item.screen);
  if (!authored) {
    let h = 2166136261;
    const source = JSON.stringify(item.screen);
    for (let i=0; i<source.length; i++) h = Math.imul(h ^ source.charCodeAt(i), 16777619);
    authored = source.length + ':' + (h >>> 0).toString(36);
    tags.set(item.screen, authored);
  }
  const c = memory.cards[item.key];
  return authored + '|' + (c ? [c.n,c.seen,c.last,c.lapses,c.s,c.d].join(':') : '-');
}
function slots(items: PracticeItem[]): Slot[] {
  return items.flatMap((item,index): Slot[] => item.screen.kind === 'examCard'
    ? item.screen.parts.map(part => ({key:item.key+'.'+part.id,item,index,part})) : [{key:item.key,item,index}]);
}
function allowedPicks(slot: Slot) {
  const q = slot.item.screen;
  // ResponseView passes raw entries to onWrong; they are not misconception IDs. Exam parts have no bank cards.
  if (slot.part || q.kind === 'response') return new Set<string>();
  if (q.kind === 'spotError') return new Set(q.lines.map(line=>line.id));
  return new Set(pickables(q).filter(p=>p.mistake).map(p=>p.id));
}
function validMark(m: unknown, slot: Slot, o: Outcome): m is [number,number] {
  if (!Array.isArray(m) || m.length !== 2 || !m.every(Number.isSafeInteger)) return false;
  const [got,of] = m;
  if (of < 1 || got < 0 || got > of) return false;
  // The four paired checks can still have a one-mark receipt from before
  // the split. Keep that denominator, including on the next checkpoint.
  if (slot.part) {
    if (of !== slot.part.marks) return false;
  } else if (slot.item.screen.kind !== 'response' || (of !== 1 && !(of === 2 && pairedCheckOf(slot.item)))) return false;
  return o === 'independent' ? got === of : o === 'revealed' ? got === 0
    : got > 0 && got < of && (!slot.part || slot.part.kind === 'build');
}
const compared = (slot: Slot | undefined, key: unknown) =>
  Boolean(slot && key === slot.item.key && slot.item.screen.kind === 'response' && 'criterion' in slot.item.screen.answer);

/** Only confirmed, ordered outcomes and authored pick IDs. Never serialize the raw result/draft or answer rubric. */
export function packPractice(items: PracticeItem[], result: PracticeResult, exposed: string | null, ctx: Context): string | null {
  if (!canStore(ctx.mode) || !items.length || items.length > 16) return null;
  const all=slots(items), checked: Row[] = [];
  for (const slot of all) {
    const o=result.outcomes[slot.key];
    if (!outcome(o)) break;
    const row: Row = {key:slot.key,o};
    const m=result.marks[slot.key];
    if (m && validMark(m,slot,o)) row.mark=m;
    const ids=allowedPicks(slot);
    const picks=[...new Set((result.wrong[slot.key]??[]).filter(value=>ids.has(value)))];
    if (picks.length) row.picks=picks;
    checked.push(row);
  }
  const blocked = compared(all[checked.length],exposed);
  if (!checked.length && !blocked) return null;
  return JSON.stringify({v:1,mode:ctx.mode,day:ctx.today,at:ctx.now,queue:items.map(it=>[it.key,tag(it,ctx.memory)]),checked,exposed:blocked ? exposed : null});
}

/** Match a short-lived tab draft against today's available bank, never render a screen supplied by storage. */
export function unpackPractice(raw: string | null, pool: PracticeItem[], ctx: Context): RestoredPractice | null {
  if (!raw || raw.length > LIMIT_BYTES || !canStore(ctx.mode)) return null;
  try {
    const d: unknown=JSON.parse(raw);
    if (!dict(d) || d.v!==1 || d.mode!==ctx.mode || d.day!==ctx.today || typeof d.at!=='number' || !Number.isSafeInteger(d.at)
      || d.at>ctx.now || ctx.now-d.at>LIMIT_AGE || !Array.isArray(d.queue) || d.queue.length<1 || d.queue.length>16 || !Array.isArray(d.checked)) return null;
    const byKey=new Map(pool.map(it=>[it.key,it])), seen=new Set<string>(), items:PracticeItem[]=[];
    let updated = false;
    for (const row of d.queue) {
      if (!Array.isArray(row) || row.length!==2 || typeof row[0]!=='string' || seen.has(row[0])) return null;
      const item=byKey.get(row[0]); if (!item) return null;
      const current = tag(item,ctx.memory);
      if (current !== row[1]) {
        const recovery = momentumRecovery(item.key, row[1], current);
        if (!recovery) return null;
        if (recovery === 'finish') updated = true;
      }
      seen.add(item.key); items.push(item);
    }
    const all=slots(items), n=d.checked.length, open=all[n];
    const blocked=compared(open,d.exposed);
    if (n>all.length || (!n&&!blocked) || (d.exposed!==null&&!blocked)) return null;
    const result:PracticeResult={outcomes:{},marks:{},wrong:{}};
    for (let i=0;i<n;i++) {
      const row:unknown=d.checked[i],slot=all[i];
      if (!dict(row) || row.key!==slot.key || !outcome(row.o)) return null;
      result.outcomes[slot.key]=row.o;
      if (slot.part || slot.item.screen.kind==='response' || row.mark !== undefined) {
        if (!validMark(row.mark,slot,row.o)) return null;
        result.marks[slot.key]=row.mark;
      }
      if (row.picks!==undefined) {
        const ids=allowedPicks(slot);
        if (!Array.isArray(row.picks) || row.picks.length>ids.size || row.picks.some(v=>typeof v!=='string'||!ids.has(v)) || new Set(row.picks).size!==row.picks.length) return null;
        result.wrong[slot.key]=row.picks as string[];
      }
    }
    const index=open?.index??items.length;
    const partScores=open?.part ? all.slice(0,n).filter(s=>s.index===index).map(s=>result.marks[s.key][0]) : [];
    if (updated && n) return {items,index,result,partScores,blocked:true,updated:true};
    return {items,index,result,partScores,blocked};
  } catch { return null; }
}
