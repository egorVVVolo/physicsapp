import type { Skill } from './graph.ts';
import type { Observation } from './model.ts';

type JournalStorage = {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
};

const journalKey = 'physicsapp/knowledge/pilot/v1';
// An exhaustive manifest forces schema review whenever the pilot graph changes.
const journalSkills: Record<Skill, true> = {
  speed: true, stop: true, direction: true, slope: true, area: true,
  distance: true, momentum: true, total: true, change: true,
};

function journalTime(value: unknown): asserts value is number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > 8.64e15)
    throw Error('Invalid journal timestamp');
}

function journalRow(input: unknown, now: number): Observation {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Invalid journal row');
  const {id, skill, family, at, format, result, first, cue, historyLimited} = input as Observation;
  journalTime(at);
  if (at > now || typeof skill !== 'string' || !Object.hasOwn(journalSkills, skill)
    || [id, family].some(s => typeof s !== 'string' || !s.trim() || s.length > 256)
    || !['recognise','guided','apply'].includes(format)
    || !['solo','miss','corrected','assisted','revealed','partial'].includes(result)
    || !['right','wrong','unknown'].includes(first) || (result === 'solo') !== (first === 'right')
    || (cue !== undefined && (typeof cue !== 'string' || cue.length > 512 || /[<>]/.test(cue)))
    || (historyLimited !== undefined && typeof historyLimited !== 'boolean'))
    throw Error('Invalid journal evidence');
  // Never save answer drafts, user identifiers or arbitrary extra properties.
  return {id, skill, family: family === 'bounce-check' ? 'bounce' : family, at, format, result, first,
    ...(cue === undefined ? {} : {cue}), ...(historyLimited === undefined ? {} : {historyLimited})};
}

function journalRows(input: readonly unknown[], now: number): Observation[] {
  journalTime(now);
  const ids = new Set<string>();
  const rows = input.map(value => {
    const row = journalRow(value, now);
    if (ids.has(row.id)) throw Error('Duplicate journal event');
    ids.add(row.id);
    return row;
  });
  return rows.sort((a,b) => a.at - b.at || a.id.localeCompare(b.id));
}

function journalDecode(raw: string | null, now: number): Observation[] {
  if (raw === null) return journalRows([], now);
  const data = JSON.parse(raw);
  if (data?.version !== 1 || !Array.isArray(data.rows)) throw Error('Unsupported journal');
  return journalRows(data.rows, now);
}

// Single writer. A single setItem keeps the previous snapshot on quota failure.
// Optimistic checks detect stale snapshots but localStorage cannot guarantee multi-tab CAS.
export function openJournal(storage: JournalStorage) {
  return {
    read(now: number): Observation[] {
      return journalDecode(storage.getItem(journalKey), now);
    },
    append(row: Observation): void {
      const now = Date.now();
      const next = journalRow(row, now);
      const raw = storage.getItem(journalKey);
      const rows = journalDecode(raw, now);
      const prior = rows.find(r => r.id === next.id);
      if (prior) {
        if (JSON.stringify(prior) !== JSON.stringify(next)) throw Error('Conflicting journal event');
        return;
      }
      const updated = JSON.stringify({version: 1, rows: [...rows, next]});
      if (storage.getItem(journalKey) !== raw) throw Error('Journal changed during append');
      storage.setItem(journalKey, updated);
      if (storage.getItem(journalKey) !== updated) throw Error('Journal write not confirmed');
    },
    reset(): void {
      storage.removeItem(journalKey);
      if (storage.getItem(journalKey) !== null) throw Error('Journal reset not confirmed');
    },
  };
}

// Provisional elapsed-time intervals, independent of local midnight or timezone.
// A reminder never lowers attainment. A familiar clean review can snooze a due
// reminder for one day, but never establishes transfer or resolves a known gap.
export function dueSkills(rows: readonly Observation[], now: number): Set<Skill> {
  const day = 86400000;
  const ordered = journalRows(rows, now);
  const due = new Set<Skill>();
  for (const skill of new Set(ordered.map(row => row.skill))) {
    const history = ordered.filter(row => row.skill === skill);
    const exposed = new Set<string>();
    let count = 0, deadline = Infinity, gap = false, retained = false;
    let confirmed: number | undefined;
    for (let i = 0; i < history.length;) {
      const start = i, at = history[i].at;
      while (i < history.length && history[i].at === at) i++;
      const batch = history.slice(start, i);
      const trouble = batch.some(r => r.result !== 'solo');
      const clean = batch.filter(r => r.format === 'apply' && !r.historyLimited && r.result === 'solo');
      const novel = new Set(clean.filter(r => !exposed.has(r.family)).map(r => r.family));
      for (const row of batch) exposed.add(row.family);
      if (trouble) {
        gap = true;
        deadline = Math.min(deadline, at + day);
      } else if (novel.size) {
        gap = false;
        count += novel.size;
        if (confirmed !== undefined && at - confirmed >= 7 * day) retained = true;
        if (count >= 2) confirmed ??= at;
        deadline = at + day * (retained ? 14 : count >= 2 ? 7 : 3);
      } else if (deadline === Infinity || (!gap && clean.length && at >= deadline)) {
        deadline = at + day;
      }
    }
    if (now >= deadline) due.add(skill);
  }
  return due;
}
