// Named, editorial anchors. A lesson completion or a neighbouring wrong answer is
// NOT evidence for the skill. The trail is a selection of skills, not syllabus coverage.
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
export type SkillRow = Skill & { signal: SkillEvidence; solo: number; recorded: number; status: 'retry' | 'practised' | 'unrecorded'; source?: string; outcome?: Outcome; variant?: string; locked: boolean };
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
        return [{ key, outcome: card.last, day: card.seen }];
      }
      return outcome && runDay ? [{ key, outcome, day: runDay }] : [];

    });
    // A card retains the latest outcome for one distinct question. Multiple
    // attempts at that same question do not establish independent transfer.
    const solo = evidence.filter(row => row.outcome === 'independent').length;
    const signal: SkillEvidence = !evidence.length ? 'unseen' : solo === 0 ? 'retry'
      : solo < evidence.length ? 'mixed' : solo === 1 ? 'single' : 'repeated';
    const rank = { revealed: 0, assisted: 1, independent: 2 };
    const sorted = evidence.sort((a, b) => b.day.localeCompare(a.day) || rank[a.outcome] - rank[b.outcome]);
    const e = sorted.find(row => row.outcome !== 'independent') ?? sorted[0];
    const [lesson, q] = e?.key.split('/') ?? [];
    const variant = e && e.outcome !== 'independent' ? transferForRun(lesson, { [q]: e.outcome })?.id : undefined;
    return {
      ...s, signal, solo, recorded: evidence.length, locked: !available.has(s.lesson),
      status: !e ? 'unrecorded' : e.outcome === 'independent' ? 'practised' : 'retry',
      source: e?.key, outcome: e?.outcome, variant,
    };
  });
}
export function firstSkill(rows: SkillRow[]): SkillRow | undefined {
  return rows.find(s => !s.locked && s.status === 'retry' && s.variant)
    ?? rows.find(s => !s.locked && s.status === 'retry')
    ?? rows.find(s => !s.locked && s.status === 'unrecorded')
    ?? rows.find(s => !s.locked) ?? rows[0];
}
