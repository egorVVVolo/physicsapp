import { lessons } from '../content/lessons.ts';
import { questionIds } from '../content/types.ts';
import type { Card } from '../practice/memory.ts';
import type { Run } from '../session/logic.ts';
import { dayKey } from '../session/streak.ts';
import type { CourseState } from '../session/useCourseState.ts';
import type { LevelEvidence, LessonEvidence } from './lessonEvidence.ts';
import { trails } from './skillTrail.ts';

type Options<S extends string> = {
  skillForQuestion: (key: string) => S | undefined;
  skillForLesson: (lessonId: string) => S | undefined;
  lessonId?: string;
  signals?: {
    /** One timestamp per distinct item, not per tap or session. */
    independentAt: Partial<Record<S, readonly number[]>>;
    lastMissAt: Partial<Record<S, number>>;
    lastPractised?: Partial<Record<S, number>>;
  };
};
export type PracticeSignal<S extends string = string> = {
  skillId: string;
  /** Never launch without also checking freshOffer and any active draft. */
  freshSkillId: S | null;
  title: string;
  cue: string;
  lessonId: string;
  sourceKey: string;
  unresolved: number;
  improved: boolean;
};

// Use ids rather than display titles, even for the skills that have no fresh bank.
const concepts: Record<string, [string, string, string]> = {
  'average-speed': ['Average speed', 'Use the total distance and include any waiting time.', 'Try a different journey with a stop.'],
  'signed-area': ['Signed area', 'Give the area below the time axis a negative sign.', 'Try reading a different velocity graph.'],
  'braking-signs': ['Braking signs', 'Choose a positive direction before comparing velocities.', 'Try braking in the opposite direction.'],
};
const cues: Record<string, string> = {
  'position-graph/sled-tangent': 'Choose two far-apart points on the tangent.',
  'measuring-g/fit': 'Use two points on the best-fit line, not two raw readings.',
  'adding-vectors/north-ref': 'Start with the axis the angle is measured from.',
  'one-clock/tray-transfer': 'Use the same flight time in both directions.',
  'free-body/table': 'Keep only the forces acting on the body you chose.',
  'f-ma/puck': 'Check whether the velocity is changing.',
  'normal-reaction/down-slow': 'A scale reads the support force, not the weight.',
  'terminal-velocity/tuck': 'Compare drag with weight at the current speed.',
  'momentum/tennis': 'Give the velocities before and after the bounce opposite signs.',
  'collisions/wagons': 'Add signed momenta for both objects before and after.',
  'moments/pedal': 'Measure the perpendicular distance to the line of force.',
  'balance/moment-about': 'A force through the pivot has zero moment.',
  'work/mower': 'Use the component of force along the displacement.',
  'ke-gpe/half-speed': 'Compare the masses and the squares of the speeds.',
  'conservation/coaster': 'For a frictionless ramp, start with the vertical drop.',
  'power/lift-power': 'Divide useful energy transferred by elapsed time.',
  'density-upthrust/balloon': 'Upthrust equals the weight of the displaced fluid.',
  'viscosity/stokes-sort': 'Check for slow, smooth flow around a sphere.',
  'hooke/pair-error': 'Use the change in force and the change in length.',
  'young/extension': 'Convert both length and area to SI units.',
  'material-graphs/unloading': 'Read the strain left when the stress reaches zero.',
  'strain-energy/stretch': 'Use the area under the force–extension graph.',
};

const timestamp = (at?: number): at is number =>
  at !== undefined && Number.isSafeInteger(at) && at >= 0 && Number.isFinite(new Date(at).getTime());

/** One question contributes at most one current signal. A wrong pick, nearby
 * exam part, or old synthetic "revealed" is not enough to diagnose a mistake. */
function unresolvedAt(id: string, run?: Run, card?: Card): number | undefined {
  const at = run?.at;
  const day = timestamp(at) ? dayKey(new Date(at)) : undefined;
  const bucket = run?.outcomes?.[id];
  let missed: boolean | undefined;
  if (Object.hasOwn(run?.marks ?? {}, id)) {
    const pair = run?.marks[id];
    if (Array.isArray(pair) && pair.length === 2) {
      const [got, worth] = pair;
      if (Number.isSafeInteger(got) && Number.isSafeInteger(worth) && got >= 0 && worth > 0 && got <= worth) missed = got < worth;
    }
  } else if (bucket === 'independent' || bucket === 'assisted' || bucket === 'revealed') {
    missed = bucket !== 'independent';
  }
  if (card && Number.isSafeInteger(card.n) && card.n > 0) {
    const seen = new Date(card.seen + 'T00:00:00').getTime();
    if (timestamp(seen) && dayKey(new Date(seen)) === card.seen &&
      (!day || card.seen > day || (card.seen === day && card.n > 1))) {
      // Finishing a lesson can insert a revealed card for a missing answer.
      // Without a later day or a matching receipt, that is not direct evidence.
      if (card.last === 'revealed' && missed === undefined && (!day || day === card.seen)) return;
      if (card.last === 'independent') return;
      if (card.last === 'assisted' || card.last === 'revealed') return day === card.seen ? at : seen;
    }
  }
  return day && missed ? at : undefined;
}

type Candidate<S extends string> = {
  skillId: string; bankId?: S; title: string; cue: string; source: LessonEvidence;
  key: string; latest: number; count: number; order: number;
};

/** One neutral, inspectable next step. A lesson detail only sees that lesson.
 * This is not a grade, a mastery estimate or a count of incorrect attempts. */
export function practiceSignal<S extends string>(
  level: LevelEvidence, state: Pick<CourseState, 'memory' | 'lastRuns'>,
  { skillForQuestion, skillForLesson, lessonId, signals }: Options<S>,
): PracticeSignal<S> | null {
  const candidates = new Map<string, Candidate<S>>();
  const anchors = trails[level.id] ?? [];
  const seen = new Set<string>();
  for (const row of level.lessons) {
    if (row.status !== 'completed' || (lessonId !== undefined && row.id !== lessonId)) continue;
    const lesson = lessons[row.id];
    if (!lesson) continue;
    for (const id of [...lesson.story, ...lesson.skillCheck].flatMap(questionIds)) {
      const key = row.id + '/' + id;
      if (seen.has(key)) continue;
      seen.add(key);
      const at = unresolvedAt(id, state.lastRuns[row.id], state.memory.cards[key]);
      if (at === undefined) continue;
      const bankId = skillForQuestion(key);
      const anchor = anchors.find(a => a.keys.includes(key));
      const skillId = bankId ?? anchor?.keys[0];
      if (!skillId) continue;
      const title = concepts[skillId]?.[0] ?? anchor?.title;
      const cue = concepts[skillId]?.[1] ?? cues[skillId];
      if (!title || !cue) continue;
      const previous = candidates.get(skillId);
      if (previous && previous.latest >= at) {
        previous.count++;
        continue;
      }
      const order = level.lessons.findIndex(item => bankId ? skillForLesson(item.id) === bankId : item.id === anchor?.lesson);
      candidates.set(skillId, { skillId, title, cue, bankId, source: row, key, latest: at,
        count: (previous?.count ?? 0) + 1, order: order < 0 ? level.lessons.length : order });
    }
  }
  const eligible = [...candidates.values()].flatMap(c => {
    const id = c.bankId;
    const recentMiss = id && signals?.lastMissAt[id];
    const latest = timestamp(recentMiss) ? Math.max(c.latest, recentMiss) : c.latest;
    const solved = id ? signals?.independentAt[id]?.filter(at => timestamp(at) && at > latest).length ?? 0 : 0;
    return solved >= 2 ? [] : [{ ...c, latest, improved: solved === 1 }];
  });
  const first = eligible.sort((a, b) => Math.min(b.count, 2) - Math.min(a.count, 2)
    || b.latest - a.latest || a.order - b.order)[0];
  if (!first) return null;
  const { bankId, source, skillId, improved } = first;
  const prerequisite = bankId && level.lessons.find(l => skillForLesson(l.id) === bankId);
  const freshSkillId = bankId && source.registered && prerequisite?.registered && prerequisite.status === 'completed' ? bankId : null;
  return { skillId, freshSkillId, title: first.title, cue: improved ? concepts[skillId]?.[2] ?? first.cue : first.cue,
    lessonId: source.id, sourceKey: first.key, unresolved: first.count, improved };
}
