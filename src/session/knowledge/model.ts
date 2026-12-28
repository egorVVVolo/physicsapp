import { graph, skills, type Format, type Skill } from './graph.ts';

export type Result = 'solo' | 'miss' | 'corrected' | 'assisted' | 'revealed' | 'partial';
export type Observation = Readonly<{
  id: string;
  skill: Skill;
  family: string;
  format: Format;
  result: Result;
  at: number;
  first: 'right' | 'wrong' | 'unknown';
  // null means that only completion was observed. Directly timed answers omit the bound.
  earliestAt?: number | null;
  cue?: string;
  historyLimited?: boolean;
}>;

export type Verdict = 'unseen' | 'practising' | 'recognised' | 'independent' | 'consistent' | 'retained';
export type Action = 'try' | 'clarify' | 'transfer' | 'offer-shorter' | 'review' | 'reload';
export type View = {
  skill: Skill;
  level: Verdict;
  action: Action;
  reviewDue: boolean;
  cue: string;
  evidence: Observation[];
  families: number;
};
export const week = 7 * 86400000;

// Fold by timestamp, not array order. A conflict at the same instant prevents shortening.
// Only the first exposure of a family can establish independent breadth.
export function foldHistory<T extends Omit<Observation, 'skill'>>(history: T[], reviewDue: boolean, complete: boolean, fallback: string) {
  const exposed = new Set<string>();
  const successes = new Set<string>();
  let applied = false, conflict = false, retained = false;
  let confirmedAt: number | undefined;
  let cue = '';
  for (let i = 0; i < history.length;) {
    const at = history[i].at;
    const start = i;
    while (i < history.length && history[i].at === at) i++;
    const batch = history.slice(start, i);
    const trouble = batch.find(row => row.result !== 'solo');
    let freshSuccess = false;
    for (const row of batch) {
      if (exposed.has(row.family)) continue;
      exposed.add(row.family);
      if (row.historyLimited || row.result !== 'solo' || batch.some(other => other.family === row.family && other.result !== 'solo')) continue;
      successes.add(row.family);
      if (row.format === 'apply') {
        applied = true;
        freshSuccess = true;
        if (!trouble && confirmedAt !== undefined && row.earliestAt !== null
          && (row.earliestAt ?? at) - confirmedAt >= week) retained = true;
      }
    }
    if (trouble) {
      conflict = true;
      cue = trouble.cue ?? fallback;
    } else if (freshSuccess) {
      conflict = false;
      cue = '';
    }
    if (!conflict && applied && successes.size >= 2) confirmedAt ??= at;
  }
  const level: Verdict = retained ? 'retained' : confirmedAt !== undefined ? 'consistent'
    : applied ? 'independent' : successes.size ? 'recognised' : history.length ? 'practising' : 'unseen';
  const action: Action = !complete ? 'reload' : conflict ? 'clarify' : reviewDue ? 'review'
    : confirmedAt !== undefined ? 'offer-shorter' : history.length ? 'transfer' : 'try';
  return { level, action, reviewDue, cue: complete ? cue : '', evidence: history, families: successes.size, confirmedAt };
}

export function projectSkills(rows: readonly Observation[], now: number,
  due: ReadonlySet<Skill> = new Set(), complete = true) {
  const unique = new Map<string, Observation>();
  const invalid = new Set<string>();
  for (const row of rows) {
    if (!Number.isSafeInteger(row.at) || row.at < 0 || row.at > now || !row.id || !row.family ||
        (row.earliestAt != null && (!Number.isSafeInteger(row.earliestAt) || row.earliestAt < 0 || row.earliestAt > row.at)) ||
        !Object.hasOwn(graph, row.skill) || (row.result === 'solo' && row.first !== 'right')) {
      complete = false;
      invalid.add(row.id);
      continue;
    }
    const prior = unique.get(row.id);
    if (prior && (prior.skill !== row.skill || prior.family !== row.family || prior.at !== row.at ||
        prior.earliestAt !== row.earliestAt || prior.historyLimited !== row.historyLimited || prior.result !== row.result || prior.first !== row.first || prior.format !== row.format || prior.cue !== row.cue)) {
      invalid.add(row.id);
      complete = false;
    }
    unique.set(row.id, row);
  }
  for (const id of invalid) unique.delete(id);
  const ordered = [...unique.values()].sort((a,b) => a.at - b.at || a.id.localeCompare(b.id));
  const profiles = {} as Record<Skill, View>;
  for (const skill of skills) profiles[skill] = { skill, ...foldHistory(ordered.filter(r => r.skill === skill), due.has(skill), complete, graph[skill][2]) };
  return { complete, profiles };
}

// Shadow experiment only. No default calibration. Neither marks nor access depend on this.
export function shadowEstimate(view: View, initial: number, guess: number, slip: number, learn: number) {
  if (![initial, guess, slip, learn].every(x => Number.isFinite(x) && x >= 0 && x <= 1) || guess + slip >= 1)
    throw new RangeError('Invalid knowledge tracing parameters');
  if (view.action === 'reload') return null;
  let p = initial, count = 0;
  const seen = new Set<string>();
  for (const row of view.evidence) {
    if (seen.has(row.family)) continue;
    seen.add(row.family);
    // Compare like tasks only. No inference from assistance, recognition or an ambiguous first attempt.
    if (row.historyLimited || row.format !== 'apply' || row.first === 'unknown' || view.evidence.some(other =>
      other !== row && other.at === row.at && other.family === row.family)) continue;
    const right = row.first === 'right';
    const known = p * (right ? 1 - slip : slip);
    const other = (1 - p) * (right ? guess : 1 - guess);
    if (known + other === 0) return null;
    const posterior = known / (known + other);
    p = posterior + (1 - posterior) * learn;
    count++;
  }
  return count ? { probability: p, count } : null;
}
