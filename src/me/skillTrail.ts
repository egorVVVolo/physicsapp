// Named, editorial anchors. A lesson completion or a neighbouring wrong answer is
// NOT evidence for the skill. The trail is a selection of skills, not syllabus coverage.
import { lessons } from '../content/lessons.ts';
import { isSelfMarked } from '../session/self-marking.ts';
import { transferForRun } from '../practice/motion-transfer.ts';
import { type Memory } from '../practice/memory.ts';
import { dayKey } from '../session/streak.ts';
import type { Run, Outcome } from '../session/logic.ts';

type Skill = { title: string; lesson: string; keys: readonly string[] };
const skill = (title: string, lesson: string, questions: string[], other: string[] = []): Skill =>
  ({ title, lesson, keys: [...questions.map(q => lesson + '/' + q), ...other] });

export const trails: Record<string, Skill[]> = {
  motion: [
    skill('Find average speed', 'average-speed', ['inspection-window', 'build-the-method', 'turn', 'photo-speed-si'], ['motion-workout/inspection']),
    skill('Read a tangent slope', 'position-graph', ['sled-tangent']),
    skill('Find displacement from v–t area', 'velocity-graph', ['greenhouse-cart.displacement'], ['motion-workout/encoder']),
    skill('Find g from a slope', 'measuring-g', ['fit'], ['motion-workout/drop-data', 'motion-workout/cp1-raw-g']),
    skill('Split a vector', 'adding-vectors', ['north-ref'], ['motion-workout/beacon']),
    skill('Link flight time and range', 'one-clock', ['tray-transfer'], ['motion-workout/runway-clearance']),
  ],
  forces: [
    skill('Isolate one body', 'free-body', ['table']),
    skill('Relate force to motion', 'f-ma', ['puck']),
    skill('Read a scale in a lift', 'normal-reaction', ['down-slow', 'free-fall']),
    skill('Predict terminal motion', 'terminal-velocity', ['tuck', 'down']),
  ],
  'momentum-moments': [
    skill('Keep the sign in a rebound', 'momentum', ['tennis']),
    skill('Balance collision momentum', 'collisions', ['wagons','gliders']),
    skill('Find the turning moment', 'moments', ['pedal']),
    skill('Choose a pivot', 'balance', ['moment-about','any']),
  ],
  energy: [
    skill('Find work along the motion', 'work', ['mower']),
    skill('Compare kinetic energies', 'ke-gpe', ['half-speed']),
    skill('Follow energy on a ramp', 'conservation', ['coaster','ramps']),
    skill('Find useful power', 'power', ['lift-power']),
  ],
  fluids: [
    skill('Use displaced-fluid weight', 'density-upthrust', ['balloon','river']),
    skill('Decide when Stokes’ law fits', 'viscosity', ['stokes-sort']),
  ],
  materials: [
    skill('Find spring stiffness', 'hooke', ['pair-error']),
    skill('Predict wire extension', 'young', ['extension']),
    skill('Read an unloading graph', 'material-graphs', ['unloading']),
    skill('Find stored strain energy', 'strain-energy', ['stretch','band']),
  ],
};

export type SkillEvidence = 'unseen' | 'retry' | 'mixed' | 'single' | 'repeated';
export type SkillRow = Skill & { signal: SkillEvidence; solo: number; assisted: number; revealed: number; recorded: number; status: 'retry' | 'practised' | 'unrecorded'; source?: string; outcome?: Outcome; variant?: string; locked: boolean };
type Evidence = { key: string; outcome: Outcome; day: string };
export function skillTrail(level: string, available: ReadonlySet<string>, finished: ReadonlySet<string>, memory: Memory, runs: Record<string, Run | undefined>): SkillRow[] {
  return (trails[level] ?? []).map(s => {
    const evidence = [...new Set(s.keys)].flatMap((key): Evidence[] => {
      const [lesson, q] = key.split('/');
      if (!finished.has(lesson)) return [];
      // Memory is updated by later practice. A missing practice-bank key can still
      // have a real recorded exam part in the latest finished run. Never infer a miss.
      const card = memory.cards[key];
      const run = runs[lesson];
      const date = run && new Date(run.at);
      const runDay = date && Number.isFinite(date.getTime()) ? dayKey(date) : undefined;
      const outcome = run?.outcomes?.[q];
      if (card && (!runDay || card.seen >= runDay || !outcome)) {
        // Completing a lesson used to synthesise "revealed" for missing bank
        // responses. When we can identify that fallback, it is not evidence.
        if (card.n === 1 && card.last === 'revealed' && runDay === card.seen && !outcome) return [];
        if (card.last === 'independent' && isSelfMarked(lessons[lesson], q)) return [];
        return [{ key, outcome: card.last, day: card.seen }];
      }
      if (outcome === 'independent' && isSelfMarked(lessons[lesson], q)) return [];
      return outcome && runDay ? [{ key, outcome, day: runDay }] : [];

    });
    // A card retains the latest outcome for one distinct question. Multiple
    // attempts at that same question do not establish independent transfer.
    const counts: Record<Outcome, number> = { independent: 0, assisted: 0, revealed: 0 };
    for (const { outcome } of evidence) counts[outcome]++;
    const { independent: solo, assisted, revealed } = counts;
    const signal: SkillEvidence = !evidence.length ? 'unseen' : solo === 0 ? 'retry'
      : solo < evidence.length ? 'mixed' : solo === 1 ? 'single' : 'repeated';
    const rank = { revealed: 0, assisted: 1, independent: 2 };
    const sorted = evidence.sort((a, b) => b.day.localeCompare(a.day) || rank[a.outcome] - rank[b.outcome]);
    // Among unresolved results, prefer one we can actually practise here.
    // The chosen question must itself support the variant; a neighbouring miss
    // must not recommend practice for an already-independent question.
    const unresolved = sorted.filter(row => row.outcome !== 'independent');
    const transfer = unresolved.map(row => {
      const [lesson, question] = row.key.split('/');
      return { row, variant: transferForRun(lesson, { [question]: row.outcome })?.id };
    }).find(item => item.variant);
    const e = transfer?.row ?? unresolved[0] ?? sorted[0];
    return {
      ...s, signal, solo, assisted, revealed, recorded: evidence.length, locked: !available.has(s.lesson),
      status: !e ? 'unrecorded' : e.outcome === 'independent' ? 'practised' : 'retry',
      source: e?.key, outcome: e?.outcome, variant: transfer?.variant,
    };
  });
}
export function firstSkill(rows: SkillRow[]): SkillRow | undefined {
  return rows.find(s => !s.locked && s.status === 'retry' && s.variant)
    ?? rows.find(s => !s.locked && s.status === 'retry')
    ?? rows.find(s => !s.locked && s.status === 'unrecorded')
    ?? rows.find(s => !s.locked) ?? rows[0];
}


// Each named check contributes only its latest outcome. Avoid "incorrect" when
// the stored bucket also includes partial credit or an unanswered question.
export function evidenceNote({ solo, assisted, revealed, recorded }: SkillRow): string | undefined {
  if (!recorded) return undefined;
  const checks = `${recorded} ${recorded === 1 ? 'check' : 'checks'}`;
  if (solo === recorded) return `${checks} on your own.`;
  if (assisted === recorded) return `${checks} with help or partial credit.`;
  if (revealed === recorded) return recorded === 1 ? '1 check: answer shown or left blank.'
    : `${checks}: answers shown or left blank.`;
  const parts = [
    solo && `${solo} on your own`,
    assisted && `${assisted} with help or partial credit`,
    revealed && `${revealed} shown or unanswered`,
  ].filter(Boolean);
  return `${checks}: ${parts.join(', ')}.`;
}
