import { bank } from './bank.ts';
import { graph, type Skill } from './graph.ts';
import { projectSkills, type Observation } from './model.ts';
import { dueSkills } from './journal.ts';

export const pathOrder: Skill[] = ['speed','stop','direction','slope','area','distance','momentum','total','change'];
export function coach(rows: readonly Observation[], now: number, requested?: Skill, extraDue: ReadonlySet<Skill> = new Set()) {
  const due = dueSkills(rows, now);
  for (const id of extraDue) due.add(id);
  const {profiles,complete} = projectSkills(rows,now,due);
  if (!complete) throw Error('Incomplete profile');
  const used = new Set(rows.map(r => r.family));
  const fresh = (s: Skill) => bank.filter(p => p[0]===s && !used.has(p[1]));
  const last = [...rows].sort((a,b)=>b.at-a.at)[0];
  const parent = last && graph[last.skill][1][0];
  const probe = parent && last.result === 'miss' && !last.cue && fresh(parent).length ? parent : undefined;
  const pool = pathOrder.filter(s => fresh(s).length);
  // One short diagnostic detour. No score propagates from a neighbouring skill.
  const gap = pool.find(s=>profiles[s].action==='clarify');
  const review = pool.find(s=>due.has(s));
  const start = pool.find(s=>!profiles[s].evidence.length);
  const ready = pool.find(s=>profiles[s].families<2 || !bank.some(p=>p[0]===s && used.has(p[1])));
  const automatic = probe ?? gap ?? review ?? start ?? ready;
  const target = requested ?? automatic ?? pathOrder.find(s=>due.has(s)) ?? pathOrder[0];
  const view = profiles[target];
  const options = fresh(target);
  const reserve = !requested && !automatic && profiles[target].families >= 2 && !due.has(target);
  const familiar = reserve || !options.length;
  const known = bank.filter(p=>p[0]===target && used.has(p[1]));
  const problem = familiar ? known[view.evidence.length%known.length] : options[0];
  const reason = familiar ? 'Familiar practice. This won’t count as new evidence.'
    : probe === target ? 'Check a building block before trying that idea again.'
    : view.action === 'clarify' ? view.cue
    : view.reviewDue ? 'Time for a spaced review. Your previous level is safe.'
    : view.families ? 'Try the same idea in a different setting.'
    : 'A first look at this skill.';
  return {profiles,problem,target,reason,familiar};
}
