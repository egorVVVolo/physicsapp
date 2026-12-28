import {readKnowledge} from './read.ts';
import {coach} from './coach.ts';
import {skills, type Skill} from './graph.ts';
import type {Observation} from './model.ts';

// Optional app adapter. Preserve the existing course's eligibility checks at launch.
export async function buildStudyMap(device: Parameters<typeof readKnowledge>[0], now: number,
  extra: readonly Observation[] = [], focus?: Skill) {
  const source = await readKnowledge(device,now);
  if (!source.complete || !source.profiles) return null;
  try {
    const views = Object.values(source.profiles);
    const rows = [...views.flatMap(v=>v.evidence),...extra];
    const plan = coach(rows,now,focus,new Set(views.filter(v=>v.reviewDue).map(v=>v.skill)));
    for (const s of skills) {
      if(source.profiles[s].action==='transfer' && source.profiles[s].level==='consistent' &&
        plan.profiles[s].action==='offer-shorter') plan.profiles[s].action='transfer';
    }
    return plan;
  } catch { return null; }
}
