import { subjectTopics } from '../content/practice/fresh-topics.ts';
import { lessons } from '../content/lessons.ts';
import { questionIds } from '../content/types.ts';
import { timestamp } from '../practice/fresh-evidence.ts';
import type { SecondLookRecords } from '../practice/second-look.ts';
import type { CourseState } from '../session/useCourseState.ts';
import type { LevelEvidence, LessonEvidence } from './lessonEvidence.ts';
import { recommendationAt } from './recommendation-receipt.ts';
import { trails } from './skillTrail.ts';

type Options<S extends string> = {
  skillForQuestion: (key: string) => S | undefined;
  skillForLesson: (lessonId: string) => S | undefined;
  lessonId?: string;
  closed?: SecondLookRecords;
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
  'displacement': ['Displacement', 'Subtract the starting position from the final position.', 'Compare distance and displacement on a new route.'],
  'position-slope': ['Position graphs', 'Read velocity from the slope of the position graph.', 'Try tracking the direction of motion on a new graph.'],
  'signed-area': ['Signed area', 'Give the area below the time axis a negative sign.', 'Try reading a different velocity graph.'],
  'braking-signs': ['Braking signs', 'Choose a positive direction before comparing velocities.', 'Try braking in the opposite direction.'],
};
const cues: Record<string, string> = {
  'distance-direction/turn': 'Compare the length of the trip with the change in position.',
  'distance-direction/yard-distance': 'For distance, add the lengths of both legs.',
  'distance-direction/yard-velocity': 'For average velocity, divide displacement by total time.',
  'distance-direction/vector-pair': 'Which quantity needs a direction as well as a size?',
  'position-graph/same-height-log': 'Compare the slopes where the graph reaches the same height.',
  'position-graph/stop-at-seven': 'What does a flat stretch tell you about velocity?',
  'position-graph/sled-tangent': 'Choose two far-apart points on the tangent.',
  'position-graph/turn-or-cross': 'Look for a change in the sign of the slope at a turn.',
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
  'normal-reaction/free-fall': 'What pushes on the passenger when both fall together?',
  'terminal-velocity/down': 'Above terminal speed, compare drag with weight.',
  'collisions/gliders': 'Keep the sign when adding the second glider’s momentum.',
  'balance/any': 'Try balancing the moments about a different point.',
  'conservation/ramps': 'Separate the time taken from the speed gained in a given drop.',
  'density-upthrust/river': 'How much fresh water weighs as much as the displaced seawater?',
  'strain-energy/band': 'Compare the areas under the graph over the two intervals.',
  'strain-energy/stretch': 'Use the area under the force–extension graph.',
};

type Candidate<S extends string> = {
  skillId: string; bankId?: S; title: string; cue: string; source: LessonEvidence;
  key: string; latest: number; count: number; order: number;
};

/** One neutral, inspectable next step. A lesson detail only sees that lesson.
 * This is not a grade, a mastery estimate or a count of incorrect attempts. */
export function practiceSignal<S extends string>(
  level: LevelEvidence, state: Pick<CourseState, 'memory' | 'lastRuns'>,
  { skillForQuestion, skillForLesson, lessonId, signals, closed }: Options<S>,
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
      const bankId = skillForQuestion(key);
      const at = recommendationAt(row.id, id, state.lastRuns[row.id], state.memory.cards[key], closed,
        bankId ? signals?.lastMissAt[bankId] : undefined);
      if (at === undefined) continue;
      const anchor = anchors.find(a => a.keys.includes(key));
      const skillId = bankId ?? anchor?.keys[0];
      if (!skillId) continue;
      const title = concepts[skillId]?.[0] ?? subjectTopics.find(t => t.id === bankId)?.title ?? anchor?.title;
      const cue = cues[key] ?? concepts[skillId]?.[1] ?? cues[skillId];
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
  const followUp = concepts[skillId]?.[2] ?? subjectTopics.find(t => t.id === bankId)?.reason;
  return { skillId, freshSkillId, title: first.title, cue: improved ? followUp ?? first.cue : first.cue,
    lessonId: source.id, sourceKey: first.key, unresolved: first.count, improved };
}
