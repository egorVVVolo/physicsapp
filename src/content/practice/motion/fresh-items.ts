// Fixed authoring identities: changing a label, unit style, course or transport must never replenish a family.
import type { FreshVisual } from '../../../practice/fresh-visual.ts';
import { MECHANICS_ID } from '../../courses.ts';
import type { ChoiceScreen, ResponseScreen } from '../../types.ts';
import { keepUnitsIn } from '../../units.ts';
import { position, timeAtRest, velocity } from '../../../physics/kinematics.ts';
import { gradient, rate, travelTime } from '../../../physics/motion-lab.ts';

export const FRESH_COURSE_ID = MECHANICS_ID;
export const freshSkills = [
  { id: 'average-speed', title: 'Average speed', lessonId: 'average-speed', reason: 'Connect the distance to the whole journey time.' },
  { id: 'signed-area', title: 'Signed area', lessonId: 'velocity-graph', reason: 'Try reading a different velocity graph.' },
  { id: 'braking-signs', title: 'Braking signs', lessonId: 'constant-acceleration', reason: 'Choose a direction, then track the change in velocity.' },
] as const;
export type FreshSkillId = (typeof freshSkills)[number]['id'];
type Numeric = ResponseScreen & { answer: { value: number; unit: string; tolerance: number } };
type Mode = 'word' | 'reasoning' | 'timeline' | 'route' | 'lap-clock' | 'intervals' | 'belt' |
  'unknown-width' | 'return-time' | 'strobe' | 'opposing' | 'reversal';
export type FreshItem = {
  id: string;
  familyId: string;
  canonicalId: string;
  skillId: FreshSkillId;
  lessonId: string;
  courseIds: readonly string[];
  prerequisites: readonly string[];
  starter: boolean;
  title: string;
  representation: Mode;
  visual?: FreshVisual;
  mistake: string;
  hint: string;
  feedback: string;
  screen: ChoiceScreen | Numeric;
};

type Prompt = Pick<FreshItem, 'title' | 'visual' | 'representation' | 'mistake' | 'hint' | 'feedback'> & {
  family: string;
  prompt: string;
  why: string;
};
type NumericData = { value: number; unit: string; cues?: ReadonlyArray<[number, string]> };
type ChoiceData = { options: ReadonlyArray<[label: string, hint?: string]>; right: number };

function author(skill: (typeof freshSkills)[number]) {
  return (id: string, data: Prompt & (NumericData | ChoiceData), starter = false): FreshItem => {
    const { family, title, representation, mistake, prompt, why, hint, feedback } = data;
    const screen: FreshItem['screen'] = 'options' in data ? {
      kind: 'choice', id, prompt, why,
      options: data.options.map(([label, cue], i) => ({
        id: 'abc'[i], label, ...(i === data.right ? { correct: true } : { hint: cue ?? hint }),
      })),
    } : {
      kind: 'response', id, prompt, why, hint, feedback,
      answer: { value: data.value, unit: data.unit, tolerance: 0.001 },
      missCues: data.cues?.map(([value, cue]) => ({ value, cue })),
    };
    return keepUnitsIn({
      id, familyId: 'kinematics/' + family, canonicalId: 'motion/' + id, courseIds: [FRESH_COURSE_ID],
      lessonId: skill.lessonId, skillId: skill.id, prerequisites: starter ? [] : [skill.lessonId],
      starter, title, representation, mistake, hint, feedback, screen,
      ...(data.visual && { visual: data.visual }),
    });
  };
}

const speed = author(freshSkills[0]), area = author(freshSkills[1]), braking = author(freshSkills[2]);
const run = (t: number, u: number, a = 0) => position(t, { s0: 0, u, a });

export const freshBank: readonly FreshItem[] = [
  speed('pace-whistle', {
    family: 'equal-clock-final-snapshot', title: 'At the whistle', representation: 'reasoning', mistake: 'final-speed',
    prompt: 'In 20 s Jo swims 24 m and Sam swims 21 m. Sam is faster at the whistle. Who has the higher average speed?',
    options: [['Jo'], ['Sam', 'The whistle tells you the final speed, not the whole swim.'], ['They tie', 'They swim for the same time. Do they cover the same distance?']], right: 0,
    hint: 'Compare the distances covered in the same time.',
    feedback: 'Jo covers more ground in the same time.',
    why: 'Jo averages 24 ÷ 20 = 1.2 m/s. Sam averages 21 ÷ 20 = 1.05 m/s. A fast finish alone cannot tell you the average.',
  }, true),

  // Average speed: recover a pause, trace a reversal, infer a time split.
  speed('pace-wait', {
    family: 'infer-stationary-time', title: 'Waiting time', representation: 'timeline', mistake: 'moving-time',
    prompt: 'A ferry covers 180 m. It moves at 6 m/s but averages 4 m/s including one wait. How many seconds does it wait?',
    value: travelTime(180, 4) - travelTime(180, 6), unit: 's',
    cues: [[45, 'That is the full journey time. Remove the time spent moving.'], [30, 'That is the moving time. Compare it with the total time.']],
    hint: 'Find two times for the same distance: moving and total.',
    feedback: 'The gap between those times is the wait.',
    why: 'The crossing takes 180 ÷ 4 = 45 s. The ferry moves for 180 ÷ 6 = 30 s. It waits for 45 − 30 = 15 s.',
  }),
  speed('pace-turn', {
    family: 'turning-mark-mean-speed', title: 'Camera rail', representation: 'route', mistake: 'displacement-for-distance',
    prompt: 'A camera follows this route in 6 s. Find its average speed in m/s.',
    value: rate(Math.abs(13 - 5) + Math.abs(9 - 13), 6), unit: 'm/s',
    cues: [[2 / 3, 'The start-to-finish gap misses the return leg.'], [3, 'The marks are positions. Subtract them to find each leg.']],
    hint: 'How far does the camera move on each leg?',
    feedback: 'Both legs add to the distance, even on the way back.',
    why: 'It goes from 5 m to 13 m, travelling 8 m. Then it travels 4 m back to 9 m. The average speed is (8 + 4) ÷ 6 = 2 m/s.',
  }),
  speed('pace-share', {
    family: 'infer-weights-from-midpoint', title: 'Two settings', representation: 'reasoning', mistake: 'equal-legs',
    prompt: 'A belt runs only at 2 m/s and 8 m/s, without stopping. It averages 5 m/s. What must be equal at the two speeds?',
    options: [['Distances', 'The faster setting covers the same distance in less time.'], ['Times'], ['Neither', 'The average is exactly halfway between the two settings.']], right: 1,
    hint: 'One second at each setting would move the belt 10 m in total.',
    feedback: 'Each second carries the same weight in the average.',
    why: 'Each second at 2 m/s falls 3 m short of a 5 m/s pace. Each second at 8 m/s gains 3 m. They cancel only with equal times.',
  }),

  // A later set changes what the learner must do, not just the numbers.
  speed('pace-laps', {
    family: 'cumulative-lap-clock', title: 'Lap clock', representation: 'lap-clock', mistake: 'clock-offset',
    prompt: 'Each lap is 200 m. The clock runs from the start. Find the average speed over laps 2 and 3 together in m/s.',
    value: rate(2 * 200, 115 - 35), unit: 'm/s',
    cues: [[400 / 115, 'The final time includes the first lap. When did lap 2 start?'], [2.5, 'The interval covers two full laps.']],
    hint: 'Subtract the clock reading at the end of lap 1.',
    feedback: 'The two readings bracket exactly 400 m.',
    why: 'The last reading is 1 min 55 s = 115 s. The two laps take 115 − 35 = 80 s, so the average speed is 400 ÷ 80 = 5 m/s.',
  }),
  speed('pace-gap', {
    family: 'recover-missing-section-distance', title: 'Lost signal', representation: 'word', mistake: 'whole-as-part',
    prompt: 'A runner averages 2.4 m/s for 30 s. The tracker records only 38 m before losing signal. How many metres go unrecorded?',
    value: run(30, 2.4) - 38, unit: 'm',
    cues: [[72, 'That covers the whole run. Which part was recorded?']],
    hint: 'Use the average to reconstruct the total distance.',
    feedback: 'The recorded and missing distances add up to the full run.',
    why: 'The full distance is 2.4 × 30 = 72 m. The tracker recorded 38 m, so the missing distance is 72 − 38 = 34 m.',
  }),
  speed('pace-switch', {
    family: 'find-speed-change-position', title: 'Switch point', representation: 'word', mistake: 'equal-time-assumption',
    prompt: 'A trolley moves at 2 m/s, then 6 m/s. It covers 104 m in 24 s. How many metres does it travel before the switch?',
    value: run(travelTime(run(24, 6) - 104, 6 - 2), 2), unit: 'm',
    cues: [[10, 'That is a time in seconds. How far does it travel in that time?'], [24, 'Equal times would give an average of 4 m/s. Check that against the trip.'], [40, 'The shortfall is not the distance travelled. Use it to find the slower time.']],
    hint: 'Imagine all 24 s at 6 m/s. How many metres does each slower second cost?',
    feedback: 'Each second at the lower setting loses 4 m against the faster run.',
    why: 'At 6 m/s throughout, the trolley would cover 144 m. The shortfall is 40 m. Each slower second loses 4 m, so it spends 10 s at 2 m/s and travels 20 m before the switch.',
  }),

  // Signed area: read the interval, combine contributions, then invert a trace with a hidden time scale.
  area('area-back', {
    family: 'identify-return-interval', title: 'Direction', representation: 'intervals', mistake: 'slope-for-direction',
    prompt: 'Which stretch takes the trolley back towards its starting point?',
    options: [['A · 0 to 3 s'], ['B · 3 to 5 s']], right: 1,
    hint: 'Look at the sign of velocity, not the slope.',
    feedback: 'Below the time axis, the trolley moves back.',
    why: 'A takes it 2 × 3 = 6 m forwards. B takes it 1 × 2 = 2 m back. It stays on the same side of the start, so all of B is a return journey.',
  }),
  area('area-belt', {
    family: 'opposing-belt-intervals', title: 'Displacement', representation: 'belt', mistake: 'unsigned-sum',
    prompt: 'A belt moves a marker right, then left. Right is positive. Find its signed displacement in metres.',
    value: run(4, 1.5) + run(3, -2), unit: 'm',
    cues: [[12, 'That’s the total distance. Which direction should count as negative?'], [6, 'The return journey also contributes to displacement.']],
    hint: 'Multiply the speed by the time for each leg, then give each leg a sign.',
    feedback: 'The two signed contributions cancel.',
    why: 'The first leg adds 1.5 × 4 = +6 m. The second adds −2 × 3 = −6 m. The marker finishes at the start: +6 − 6 = 0 m.',
  }),
  area('area-duration', {
    family: 'infer-negative-interval', title: 'Missing time', representation: 'unknown-width', mistake: 'triangle-as-rectangle',
    prompt: 'Right is positive. The carriage finishes 2 m right of its start. How many seconds did it move left?',
    value: travelTime(run(4, 0, 3 / 4) - 2, 2), unit: 's',
    cues: [[5, 'Is the positive region a rectangle or a triangle?'], [3, 'That would take it all the way back to its start.']],
    hint: 'First find the triangular area. How much of it must the return trip cancel?',
    feedback: 'The negative area removes part of the positive area.',
    why: 'The triangle gives ½ × 4 × 3 = 6 m. The carriage gives back 6 − 2 = 4 m. Moving left at 2 m/s takes 4 ÷ 2 = 2 s.',
  }),

  area('area-order', {
    family: 'permuting-signed-intervals', title: 'Reverse the order', representation: 'reasoning', mistake: 'order-changes-sum',
    prompt: 'A pen moves right 6 m then left 4 m. It repeats from the same start, left 4 m then right 6 m. What changes?',
    options: [['Total distance', 'Count both paths without signs.'], ['Final displacement', 'Do the signed contributions change when swapped?'], ['Furthest point to the right']], right: 2,
    hint: 'Trace both routes from zero and mark the turning points.',
    feedback: 'The order changes the extreme position, not the signed sum.',
    why: 'The first route reaches +6 m. The second goes to −4 m and ends at +2 m. Both travel 10 m and finish 2 m right of the start.',
  }),
  area('area-odometer', {
    family: 'split-total-and-net-areas', title: 'Two readings', representation: 'word', mistake: 'net-as-positive',
    prompt: 'A trolley travels 26 m. Its signed velocity–time area is −8 m. How many metres come from above the time axis?',
    value: (26 + (-8)) / 2, unit: 'm',
    cues: [[17, 'That is the larger region. Which side of the axis must be larger?'], [18, 'The negative part cancels when you add the two readings. What remains twice?']],
    hint: 'Add the distance and the signed displacement. Which region gets counted twice?',
    feedback: 'The total and the signed sum together separate the two regions.',
    why: 'Let P and N be the sizes above and below zero. P + N = 26 m and P − N = −8 m. Adding gives 2P = 18 m, so P = 9 m.',
  }),
  area('area-return', {
    family: 'first-return-balanced-triangles', title: 'First return', representation: 'return-time', mistake: 'zero-speed-for-return',
    prompt: 'At what time after launch does the puck first return to its starting point? Answer in seconds.',
    value: 2 * timeAtRest({ s0: 0, u: 4, a: -2 })!, unit: 's',
    cues: [[2, 'That is when the puck turns. What displacement has it built up by then?']],
    hint: 'Find when the area below the axis first cancels the area above it.',
    feedback: 'Equal opposite areas bring the puck back to its start.',
    why: 'By 2 s the positive triangle has area ½ × 2 × 4 = 4 m. The equal negative triangle runs from 2 s to 4 s. The displacement is zero again at 4 s.',
  }),

  // Braking: direction from observations, signed rate of change, and two frames sharing one axis.
  braking('brake-flashes', {
    family: 'strobe-sign-pair', title: 'Flash photos', representation: 'strobe', mistake: 'negative-means-slowing',
    prompt: 'Flashes mark equal times. Acceleration is constant. Right is positive. Which signs fit velocity and acceleration?',
    options: [['Velocity −, acceleration −', 'Do the gaps grow or shrink as it moves left?'], ['Velocity +, acceleration +', 'Follow the numbered flashes in order.'], ['Velocity −, acceleration +']], right: 2,
    hint: 'Read the numbers in order. Compare successive gaps.',
    feedback: 'Smaller leftward steps mean velocity is becoming less negative.',
    why: 'The positions shift left, so velocity is negative. The object covers less ground in each equal time interval. Velocity moves towards zero, so acceleration is positive.',
  }),
  braking('brake-ferry', {
    family: 'southbound-stop-rate', title: 'Docking', representation: 'word', mistake: 'speed-as-signed-velocity',
    prompt: 'North is positive. A ferry heads south at 6 m/s and stops uniformly in 3 s. Find its signed acceleration in m/s².',
    value: gradient(0, -6, 3, 0), unit: 'm/s²',
    cues: [[-2, 'South is negative. Subtract the starting velocity from the final velocity.'], [6, 'This is the size of the velocity change. Over how many seconds does it happen?']],
    hint: 'Give the initial velocity a sign before subtracting it.',
    feedback: 'The velocity increases from a negative value to zero.',
    why: 'It starts at −6 m/s and ends at zero. The change is 0 − (−6) = +6 m/s. Divide by 3 s to get +2 m/s².',
  }),
  braking('brake-pair', {
    family: 'closing-carts-common-axis', title: 'Two brakes', representation: 'opposing', mistake: 'independent-axes',
    prompt: 'The carts approach each other. Both brake. Right is positive. Which way do their accelerations point?',
    options: [['A left, B right'], ['A right, B left', 'Those are their velocities. Both carts are slowing.'], ['Both left', 'The carts share an axis, but they travel in opposite directions.']], right: 0,
    hint: 'Consider one cart at a time. Which way would its velocity need to change?',
    feedback: 'Each acceleration opposes its own cart’s velocity.',
    why: 'A moves right, so it needs a leftward acceleration to slow down. B moves left, so its acceleration must point right. On this axis those signs are − and +.',
  }),

  braking('brake-crossing', {
    family: 'end-of-braking-at-reversal', title: 'After braking', representation: 'reversal', mistake: 'fixed-acceleration-effect',
    prompt: 'The shuttle has constant positive acceleration. At what time in seconds does it switch from slowing down to speeding up?',
    value: timeAtRest({ s0: 0, u: -6, a: 2 })!, unit: 's',
    hint: 'Compare the speed on either side of the zero line.',
    feedback: 'Acceleration stays positive as velocity changes sign.',
    why: 'At 3 s the velocity reaches zero. Before this it is negative and gets closer to zero. Afterwards it is positive and grows, so the speed increases.',
  }),
  braking('brake-equation', {
    family: 'audit-sign-in-velocity-formula', title: 'One faulty sign', representation: 'reasoning', mistake: 'deceleration-always-negative',
    prompt: 'A cart moving left slows from 8 to 2 m/s at 3 m/s². Right is positive. Which term has the wrong sign in −2 = −8 − 3t?',
    options: [['−2', 'The final velocity still points left.'], ['−8', 'The initial velocity points left too.'], ['−3t']], right: 2,
    hint: 'Which way must velocity change to get closer to zero?',
    feedback: 'A leftward velocity needs a positive change to shrink in size.',
    why: 'Both velocities are negative. To get from −8 to −2 m/s, add a positive change: −2 = −8 + 3t. Then t = 2 s.',
  }),
  braking('brake-rewind', {
    family: 'reconstruct-signed-initial-velocity', title: 'Rewind the test', representation: 'word', mistake: 'backward-time-sign',
    prompt: 'A cart stops after 4 s at a constant acceleration of +1.5 m/s². What was its signed starting velocity in m/s?',
    value: velocity(-4, { s0: 0, u: 0, a: 1.5 }), unit: 'm/s',
    cues: [[6, 'A positive change brings the velocity to zero. Which side of zero did it start on?']],
    hint: 'Work backwards from rest. Subtract the change in velocity.',
    feedback: 'The positive change cancels a negative starting velocity.',
    why: 'The change is +1.5 × 4 = +6 m/s. The final velocity is zero, so the initial velocity was 0 − 6 = −6 m/s.',
  }),
];
