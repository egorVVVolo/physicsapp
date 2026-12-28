import { extension } from './transfer.ts';
import { planCheck } from './check.ts';
import type { Pilot, Skill } from './graph.ts';
import type { Observation } from './model.ts';

// Fixed answer units are printed alongside the field. Only a signed number is entered.
type Problem = readonly [Skill, string, string, number, string];
export const bank: readonly Problem[] = [
  ['speed','walk','Walk 30 m in 10 s, then 10 m in 10 s. Average speed?',2,'m/s'],
  ['speed','ferry','A ferry covers 60 m at 3 m/s. Loading took 10 s. Average speed including loading?',2,'m/s'],
  ['stop','bus','A bus waits 5 s twice. It covers 80 m in 40 s including stops. How long was it moving?',30,'s'],
  ['stop','delay','A train travels for 6 s at 5 m/s and waits. Its average is 3 m/s. How long did it wait?',4,'s'],
  ['direction','west','East is positive. A cyclist rides west at 4 m/s. Velocity?',-4,'m/s'],
  ['direction','axis','Up is positive. A ball falls 6 m in 2 s. Average velocity?',-3,'m/s'],
  ['slope','cross','A straight velocity trace goes from +6 to −2 m/s in 4 s. Acceleration?',-2,'m/s²'],
  ['slope','reverse','On a velocity graph a line joins (2 s, −8 m/s) to (5 s, −2 m/s). Acceleration?',2,'m/s²'],
  ['area','triangle','Velocity drops uniformly from 0 to −6 m/s in 2 s. Displacement?',-6,'m'],
  ['area','trapezium','Velocity rises uniformly from −4 to −2 m/s in 4 s. Displacement?',-12,'m'],
  ['distance','rectangles','Velocity is +3 m/s for 2 s then −2 m/s for 3 s. Total distance?',12,'m'],
  ['distance','split','Velocity rises uniformly from −4 to +4 m/s in 4 s. Total distance?',8,'m'],
  ['total','boats','East is positive. Two boats have momenta +8 and −5 kg m/s. Total momentum?',3,'kg m/s'],
  ['total','pair','Right is positive. 2 kg moves right at 3 m/s and 4 kg left at 2 m/s. Total momentum?',-2,'kg m/s'],
  ['momentum','mass','A body has momentum −12 kg m/s and velocity −3 m/s. Mass?',4,'kg'],
  ['momentum','grams','Up is positive. A 250 g stone falls at 8 m/s. Momentum?',-2,'kg m/s'],
  ['change','brake','A 3 kg trolley slows from +5 to +2 m/s. Change in momentum?',-9,'kg m/s'],
  ['change','launch','A 500 g rocket starts at rest and reaches +12 m/s. Change in momentum?',6,'kg m/s'],
  ...extension.map(([s,id,q,a,u]) => [s,id,q,a,u] as const),
];

export function nextProblem(lesson: Pilot, attempts: readonly Observation[], seen: ReadonlySet<string>) {
  let problem: Problem | undefined;
  const decision = planCheck(lesson, attempts, seen, (task, excluded) => {
    problem = bank.find(([skill, name]) => skill === task.skill && !excluded.has(name));
    return !!problem;
  });
  return { decision, problem };
}

export function gradeNumber(problem: Problem, raw: string): boolean | null {
  const clean = raw.trim().replace('−','-').replace(',','.');
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(clean)) return null;
  return Number(clean) === problem[3];
}
