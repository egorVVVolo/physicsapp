import { checks, graph, type Pilot, type Skill } from './graph.ts';
import type { Observation } from './model.ts';

type Task = { skill: Skill; difficulty: 'medium' | 'hard' | 'probe' };
type Decision =
  | { kind: 'ask'; task: Task }
  | { kind: 'confirmed' }
  | { kind: 'retry'; skill: Skill; cue: string; canRetryNow: true; reason: 'gap' | 'limit' | 'bank' };

// Request a task from an eligible, pre-filtered bank. No unlocks or state writes.
// Attempts belong to this check only. Pass earlier exposures separately across retries.
export function planCheck(lesson: Pilot, attempts: readonly Observation[],
  seen: ReadonlySet<string> = new Set(), available: (task: Task, excluded: ReadonlySet<string>) => boolean = () => true): Decision {
  const targets: Skill[] = [...new Set(Object.values(checks[lesson]).map(binding => binding[0]))];
  if (lesson === 'average-speed') targets.push('stop');
  const excluded = new Set(seen);
  const credited = new Set<string>();
  const passed = new Set<Skill>();
  let pending: Observation | undefined;
  let count = 0;
  function retry(skill: Skill, reason: 'gap' | 'limit' | 'bank', cue = graph[skill][2] as string): Decision {
    return { kind: 'retry', skill, reason, cue, canRetryNow: true };
  }
  for (const row of attempts) {
    if (count >= 6) return retry(pending?.skill ?? targets.find(s => !passed.has(s)) ?? targets[0], 'limit');
    count++;
    const novel = !excluded.has(row.family) && !row.historyLimited;
    excluded.add(row.family);
    const ok = row.result === 'solo' && row.first === 'right';
    if (pending) {
      if (!ok) return retry(row.skill, 'gap', row.cue);
      return retry(pending.skill, 'gap', pending.cue);
    }
    if (!targets.includes(row.skill)) continue;
    if (!ok) {
      if (row.cue) return retry(row.skill, 'gap', row.cue);
      pending = row;
    } else if (novel && row.format === 'apply') {
      passed.add(row.skill);
      credited.add(row.family);
    }
  }
  const missing = targets.find(s => !passed.has(s));
  if (!pending && !missing && credited.size >= 2) return { kind: 'confirmed' };
  const skill = pending?.skill ?? missing ?? targets[0];
  if (count >= 6) return retry(skill, 'limit');
  const task: Task = pending ? { skill: graph[skill][1][0] ?? skill, difficulty: 'probe' }
    : { skill, difficulty: count ? 'hard' : 'medium' };
  return available(task, excluded) ? { kind: 'ask', task } : retry(skill, 'bank');
}
