// Lesson "The push from the floor" — normal reaction, WPH11 points 8, 9, 10, 12 (and 3 in the Skill check).
// The story: Bo, a 60 kg panda, takes the bathroom scales into a lift. At home they say 60.0 kg; as the lift starts
// up they say 69.2 kg. Did Bo gain 9 kg?
// The answer: scales measure the push N (and show N ÷ g), not your weight.
// Every number below comes from src/physics; wrong options are named mistakes, recomputed by the test.
import { liftLog } from './forces-studies.ts';
import { G } from '../physics/kinematics.ts';
import { normalInLift, resultant, scaleKg, weight } from '../physics/dynamics.ts';
import { fixed } from '../physics/format.ts';
const NB = '\u00A0';
import type { Lesson, LiftFig, Option } from './types.ts';

/** "679 N": a force rounded to the newton, the way the lesson shows it. */
export const newtons = (x: number): string => `${fixed(x, 0)} N`;
const forceN = (x: number, dp = 1) => `${fixed(x, dp)}${NB}N`;
/** "69.2 kg": what bathroom scales show for a push N (they divide by g). */
export const kilos = (n: number): string => `${fixed(scaleKg(n), 1)} kg`;
/** "+1.5 m s⁻²" with no-break spaces. */
const acc = (a: number) => `${a > 0 ? '+' : ''}${fixed(a, 1)} m s⁻²`;

// Bo, and the numbers of each question.
export const M = 60; // kg
export const PUZZLE = { m: M, a: 1.5 }; // the lift starting up in the puzzle
export const CALC = { m: 80, a: 1.2 }; // Bo's cousin Momo in a lift speeding up upward
export const STEADY_V = 2; // m s⁻¹, the lift moving up at a steady speed
export const SLOW = { u: 2, a: -1.2 }; // moving up and slowing down
export const DOWN_SLOW = { m: 75, a: 2.0 }; // lift moving down, slowing down → acceleration upward
export const EXAM = { m: 55, a: -1.0 }; // a passenger in a lift starting downward (the exam card)
export const TRIP = [
  { id: 'A', dt: 2, a: 1.2 }, // speeding up upward
  { id: 'B', dt: 4, a: 0 }, // steady speed
  { id: 'C', dt: 2, a: -1.2 }, // slowing down
];

/** Answers and named mistakes, used by the screens and re-checked by normal-reaction.test.ts. */
export const ANSWERS = {
  calc: {
    right: normalInLift(CALC.m, CALC.a), // N = m(g + a)
    forgotA: weight(CALC.m), // N = W
    subtractedA: normalInLift(CALC.m, -CALC.a), // N = m(g − a)
    onlyMa: resultant(CALC.m, CALC.a), // N = ma
  },
  /** The puzzle: what the scales show at home and in the lift starting up (they show N ÷ g). */
  scales: {
    home: kilos(weight(M)),
    startingUp: kilos(normalInLift(PUZZLE.m, PUZZLE.a)), // right
    subtractedA: kilos(normalInLift(PUZZLE.m, -PUZZLE.a)), // m(g − a) ÷ g
    addedToKg: `${fixed(PUZZLE.m + PUZZLE.a, 1)} kg`, // added a straight to the kilograms
    n: normalInLift(PUZZLE.m, PUZZLE.a),
  },
  exam: { right: normalInLift(EXAM.m, EXAM.a), wrongSign: normalInLift(EXAM.m, -EXAM.a), weight: weight(EXAM.m) },
  weight: weight(M),
  freeFall: { right: normalInLift(M, -G), weight: weight(M), double: 2 * weight(M) },
  downSlow: {
    right: normalInLift(DOWN_SLOW.m, DOWN_SLOW.a), // acceleration upward
    wrongSign: normalInLift(DOWN_SLOW.m, -DOWN_SLOW.a), // took "going down" as a downward acceleration
    weight: weight(DOWN_SLOW.m),
  },
};

const lift = (over: Partial<LiftFig>): LiftFig => ({ kind: 'lift', m: M, a: 0, forces: [], ...over });

const hookOptions: Option[] = [
  { id: 'more', label: 'It goes up', correct: true },
  { id: 'less', label: 'It goes down' },
  { id: 'same', label: 'It stays the same' },
];

const c = ANSWERS.calc;
const d = ANSWERS.downSlow;
const k = ANSWERS.scales;
const e = ANSWERS.exam;
/** "0 m s⁻²"-style chip for an acceleration with its sign */
const accChip = (a: number) => `${a > 0 ? '+' : a < 0 ? '−' : ''}${fixed(Math.abs(a), 1)}${NB}m${NB}s⁻²`;

export const normalReaction: Lesson = {
  id: 'normal-reaction',
  title: 'The push from the floor',
  spec: [8, 9, 10, 12],
  minutes: 12,
  // Pre-lab v2 saves had no revision. Keep their exact next question, check and completion.
  progressRevision: 1,
  resumeFrom: { revision: undefined, indices: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19, 20, 21] },
  chapters: [
    { title: 'A moving scale', from: 'intro' },
    { title: 'Read the push', from: 'at-rest' },
    { title: 'Brake the lift', from: 'reading' },
  ],
  cast: ['Bo', 'Momo'],
  story: [
    {
      id: 'intro',
      kind: 'intro',
      title: 'The push from the floor',
      body: `Bo weighs in before the lift leaves. The scales read ${k.home}. Can a lift ride change that number?`,
      fig: lift({ reading: 'shown' }),
    },
    {
      id: 'hook',
      kind: 'predict',
      prompt: 'The lift starts upward. What happens to the reading in that first second?',
      fig: lift({ a: PUZZLE.a, motion: { u: 0, text: 'starting up' } }),
      options: [...hookOptions, { id: 'unsure', label: "I'm not sure" }],
      after: 'Check at rest',
    },
    {
      id: 'at-rest',
      kind: 'choice',
      prompt: 'The scales push up on Bo with N, the normal reaction. The lift is at rest. How does N compare with W, Bo’s weight?',
      fig: lift({ forces: ['W', 'N'], unknownN: true, nOnPerson: true }),
      options: [
        { id: 'bigger', label: 'N is bigger than W', hint: 'Then there would be a resultant force upward. Is Bo accelerating?' },
        { id: 'equal', label: 'N is equal to W', correct: true },
        { id: 'smaller', label: 'N is smaller than W', hint: 'That would give a downward resultant. Is Bo accelerating?' },
      ],
      why: 'The dot represents Bo. N and W are the only vertical forces on Bo. With no vertical acceleration they balance: N = W.',
    },
    {
      id: 'weight',
      kind: 'text',
      body: [`One arrow is fixed throughout the ride. Earth pulls Bo down with **weight** W = mg = ${M} × ${G} = ${forceN(ANSWERS.weight)}.`],
      fig: lift({ forces: ['W'], values: true, showG: true }),
    },
    {
      id: 'spring',
      kind: 'text',
      body: ['Look inside a spring scale. Bo presses the top plate down. Greater compression means a larger upward push.'],
      fig: { kind: 'scales', m: M },
    },
    {
      id: 'slider',
      kind: 'explore',
      instruction: 'One lift heads up, the other down. Give both the same upward acceleration.',
      fig: lift({ comparisonSpeed: 3, reading: 'shown' }),
      slider: { min: 0, max: 2, step: 2, start: 0, label: 'Acceleration of both lifts', unit: 'm s⁻²', symbol: 'a', dp: 1, signed: true },
      question: {
        prompt: 'Both lifts now accelerate upwards. Which scale jumps above 60 kg?',
        options: [
          { id: 'up', label: 'Only the upward lift', hint: 'Moving down and slowing down is also an upward acceleration.' },
          { id: 'both', label: 'Both scales', correct: true },
          { id: 'none', label: 'Neither scale', hint: 'To accelerate up, N must exceed W. What do the two displays do?' },
        ],
        right: 'The speeds are changing in opposite ways, but both accelerations are upward. Both scales push harder.',
      },
    },
    {
      id: 'what-scales-read',
      kind: 'text',
      body: [
        'Same mass, opposite velocities. The scales matched because both lifts had the same signed acceleration.',
        'At zero acceleration, N = W. The scales divide the push **N** by g, so they show the actual mass then, not during acceleration.',
      ],
      fig: lift({ forces: ['W', 'N'], reading: 'shown', values: true }),
      card: { term: 'Normal reaction', text: 'The push of a surface on an object, at right angles to the surface.' },
    },
    {
      id: 'slowing',
      kind: 'tapFig',
      prompt: 'The lift is moving up but slowing down. How long is the N arrow?',
      instruction: 'Tap the N arrow you expect.',
      fig: lift({ a: SLOW.a, forces: ['W'], candidates: true, motion: { u: SLOW.u, text: 'slowing down' } }),
      options: [
        { id: 'shorter', label: 'Shorter than W', correct: true },
        { id: 'equal', label: 'Equal to W', hint: 'Equal arrows mean no acceleration. Is the speed changing?' },
        { id: 'longer', label: 'Longer than W', hint: 'That would speed the lift up. This one is slowing down.' },
      ],
      why: 'Slowing down while moving up means the acceleration is downward. So the resultant force is downward: N is smaller than W.',
    },
    {
      id: 'second-law',
      kind: 'text',
      fig: lift({ a: SLOW.a, forces: ['N', 'W'], values: true, showAcc: true }),
      body: [
        "Start with both forces on Bo. With **up positive**, ΣF = N − W. Setting this equal to ma gives N = mg + ma.",
        'As the lift brakes on the way up, a is negative. For Bo, N = 60 × (9.81 − 1.2) = 516.6 N. Compare this with his weight.',
      ],
    },
    {
      id: 'calc',
      kind: 'build',
      prompt: `Bo’s cousin Momo has a mass of ${CALC.m} kg. The lift accelerates upward at ${fixed(CALC.a, 1)} m s⁻². Find the push of the scales on Momo.`,
      fig: lift({ m: CALC.m, a: CALC.a, forces: ['W', 'N'], unknownN: true, showAcc: true }),
      choose: {
        prompt: 'Find N from N − mg = ma.',
        options: [
          { id: 'right', label: 'N = m(g + a)', correct: true },
          { id: 'minus', label: 'N = m(g − a)', hint: 'What cancels −mg on the left?' },
          { id: 'weight', label: 'N = mg', hint: 'Would that leave any net force?' },
        ],
      },
      equation: 'N = {m} × ({g} + {a})',
      boxes: { m: 'mass', g: 'field', a: 'acc' },
      chips: [
        { id: 'mass', label: `${CALC.m}${NB}kg` },
        { id: 'field', label: `${G}${NB}N${NB}kg⁻¹` },
        { id: 'acc', label: accChip(CALC.a) },
        { id: 'down', label: accChip(-CALC.a), hint: 'The acceleration is upward, so a is positive.' },
        { id: 'zero', label: accChip(0), hint: 'The lift is accelerating, so a is not zero.' },
        { id: 'reading', label: `${fixed(c.right / G, 1)}${NB}kg`, hint: 'That is what the scales would show, N ÷ g. Put in Momo’s mass.' },
      ],
      result: { symbol: 'N', value: c.right, unit: 'N' },
      why: `Momo needs an upward resultant. With up positive, N − mg = ma, so N = m(g + a) = ${CALC.m} × (${G} + ${fixed(CALC.a, 1)}) = ${forceN(c.right)} ≈ ${newtons(c.right)}.`,
    },
    {
      id: 'reading',
      kind: 'estimate',
      prompt: `Bo’s mass is 60 kg. The lift starts at ${acc(PUZZLE.a)}. Set the display in kilograms, not newtons.`,
      fig: lift({ a: PUZZLE.a, motion: { u: 0, text: 'starting up' } }),
      after: lift({ a: PUZZLE.a, motion: { u: 0, text: 'starting up' }, reading: 'shown' }),
      scale: { min: 40, max: 90, step: 0.5, tick: 10, unit: 'kg', symbol: 'reading', dp: 1, label: 'Reading of the scales' },
      answer: scaleKg(k.n),
      tolerance: 1.5,
      why: `N = ${M} × (${G} + ${fixed(PUZZLE.a, 1)}) = ${forceN(k.n)}. The scales show N ÷ g ≈ ${k.startingUp}.`,
    },
    {
      id: 'hook-again',
      kind: 'choice',
      revisitOf: 'hook',
      prompt: 'Back to Bo’s lift. Why do the scales show more than at home while it starts up?',
      fig: lift({ a: PUZZLE.a, motion: { u: 0, text: 'starting up' }, reading: 'shown' }),
      options: [
        { id: 'mass', label: 'Bo’s mass has gone up', hint: 'Bo’s mass is 60 kg anywhere. The lift does not change it.' },
        { id: 'gravity', label: 'Gravity is stronger in a moving lift', hint: 'g is the same inside the lift. The push of the scales is what changes.' },
        { id: 'push', label: 'The scales push harder: N is bigger than W', correct: true },
      ],
      why: `Starting up, Bo needs an upward resultant. The push rises to ${forceN(k.n)}, but Bo’s weight stays ${forceN(ANSWERS.weight)}.`,
    },
    {
      id: 'pairs',
      kind: 'text',
      body: [
        'At rest N and W balance on Bo. Now swap the bodies: **N**, the scales push Bo up. **P**, Bo pushes the scales down.',
        '**W**, Earth pulls Bo down. **E**, Bo pulls Earth up. A **third-law pair** is equal and opposite even when the lift accelerates, because it describes one interaction.',
      ],
      fig: { kind: 'pairs', m: M, explode: true },
    },
    {
      id: 'pair-sort',
      kind: 'sort',
      prompt: 'Sort these pairs of forces: a third-law pair, or two balanced forces on one body?',
      bins: [
        { id: 'pair', label: 'Third-law pair' },
        { id: 'balanced', label: 'Balanced forces' },
      ],
      items: [
        { id: 'floor', label: "Floor's push on Bo, Bo's push on the floor", bin: 'pair', hint: 'Two bodies, each pushing the other: a third-law pair.' },
        { id: 'earth', label: 'Bo’s weight, Bo’s pull on the Earth', bin: 'pair', hint: 'Earth pulls Bo down and Bo pulls Earth up. These are the two sides of one interaction.' },
        { id: 'rest', label: "Bo's weight, the floor's push (at rest)", bin: 'balanced', hint: 'Both act on Bo and cancel: balanced forces, not a pair.' },
        { id: 'lamp', label: "A lamp's weight, the cable's pull (at rest)", bin: 'balanced', hint: 'Both act on the lamp and cancel: balanced forces on one body.' },
        { id: 'book', label: "Table's push on book, book's push on table", bin: 'pair', hint: 'Two bodies pushing each other: a third-law pair.' },
      ],
      why: 'A third-law pair comes from one interaction: swap the giver and receiver of the force. Balanced forces act on the same body and give a zero resultant.',
    },
    liftLog,
  ],
  skillCheck: [
    {
      id: 'down-slow',
      kind: 'build',
      prompt: `A ${DOWN_SLOW.m} kg passenger rides in a descending lift. Its speed falls by ${fixed(DOWN_SLOW.a, 1)} m/s each second. Find the normal reaction on the passenger.`,
      fig: lift({ m: DOWN_SLOW.m, a: DOWN_SLOW.a, motion: { u: -4, text: 'moving down' }, forces: ['W', 'N'], unknownN: true, schematicForces: true }),
      equation: 'N = {m} × ({g} + {a})',
      boxes: { m: 'mass', g: 'field', a: 'acc' },
      chips: [
        { id: 'mass', label: `${DOWN_SLOW.m}${NB}kg` },
        { id: 'field', label: `${G}${NB}N${NB}kg⁻¹` },
        { id: 'acc', label: accChip(DOWN_SLOW.a) },
        { id: 'down', label: accChip(-DOWN_SLOW.a), hint: 'Moving down and slowing down: the acceleration points up, so it is positive.' },
        { id: 'zero', label: accChip(0), hint: 'The lift is slowing down, so a is not zero.' },
        { id: 'reading', label: `${fixed(d.right / G, 1)}${NB}kg`, hint: 'That is what the scales would show, N ÷ g. Put in the mass.' },
      ],
      result: { symbol: 'N', value: d.right, unit: 'N' },
      why: `Moving down but slowing means the acceleration is upward (+${fixed(DOWN_SLOW.a, 1)} m s⁻²). N = ${DOWN_SLOW.m} × (${G} + ${fixed(DOWN_SLOW.a, 1)}) = ${forceN(d.right, 2)} ≈ ${newtons(d.right)}.`,
    },
    {
      id: 'scales-sort',
      kind: 'sort',
      prompt: 'Bo sits on the scales. Sort these forces by the body they act on.',
      bins: [
        { id: 'person', label: 'On Bo' },
        { id: 'scales', label: 'On the scales' },
      ],
      items: [
        { id: 'weight', label: "Bo's weight", bin: 'person' },
        { id: 'push', label: "The scales' push on Bo", bin: 'person' },
        { id: 'press', label: "Bo's push on the scales", bin: 'scales' },
        { id: 'own', label: "The scales' own weight", bin: 'scales' },
      ],
      why: "Bo's weight and the scales' push act on Bo. Bo's push and the scales' own weight act on the scales.",
    },
    {
      id: 'free-fall',
      kind: 'choice',
      prompt: `A thought experiment: the cable snaps and the lift falls freely. What is the normal reaction on ${M} kg Bo?`,
      fig: lift({ a: -G, motion: { u: 0, text: 'falling freely' } }),
      options: [
        { id: 'zero', label: newtons(ANSWERS.freeFall.right), correct: true },
        { id: 'weight', label: newtons(ANSWERS.freeFall.weight) },
        { id: 'double', label: newtons(ANSWERS.freeFall.double) },
      ],
      why: 'Gravity still pulls Bo down. Bo and the scales fall together at a = −g, so there is no support force: N = m(g + a) = 0.',
    },
    {
      id: 'passenger',
      kind: 'examCard',
      context: `A ${EXAM.m} kg passenger stands on the floor of a lift. The lift starts moving down with an acceleration of ${fixed(-EXAM.a, 1)} m s⁻². g = ${G} N kg⁻¹.`,
      parts: [
        {
          id: 'a',
          command: 'State',
          text: 'the direction of the resultant force on the passenger.',
          marks: 1,
          kind: 'choice',
          options: [
            { id: 'down', label: 'Downward', correct: true },
            { id: 'up', label: 'Upward' },
            { id: 'zero', label: 'There is no resultant force' },
            { id: 'sideways', label: 'Horizontal' },
          ],
          why: 'The lift accelerates downward, so the resultant force on the passenger points downward: W is bigger than N.',
        },
        {
          id: 'b',
          command: 'Calculate',
          text: 'the normal reaction on the passenger.',
          marks: 2,
          kind: 'build',
          build: {
            equation: 'N = {m} × ({g} + {a})',
            boxes: { m: 'mass', g: 'field', a: 'acc' },
            chips: [
              { id: 'mass', label: `${EXAM.m}${NB}kg` },
              { id: 'field', label: `${G}${NB}N${NB}kg⁻¹` },
              { id: 'acc', label: accChip(EXAM.a) },
              { id: 'up', label: accChip(-EXAM.a), hint: 'The lift accelerates downward, so a is negative with up positive.' },
              { id: 'weight', label: newtons(e.weight), hint: 'That is the weight. The lift is accelerating, so N is not W.' },
              { id: 'reading', label: `${fixed(e.right / G, 1)}${NB}kg`, hint: 'That is what the scales would show, N ÷ g. Put in the mass.' },
            ],
            result: { symbol: 'N', value: e.right, unit: 'N' },
          },
          why: `With up positive, a = ${fixed(EXAM.a, 1)} m s⁻². N = ${EXAM.m} × (${G} − ${fixed(-EXAM.a, 1)}) = ${forceN(e.right, 2)} ≈ ${newtons(e.right)}, less than the weight ${forceN(e.weight, 2)}.`,
        },
      ],
    },
  ],
  challenge: {
    id: 'contact-pair', kind: 'challenge',
    prompt: 'Whose force is it?',
    hint: 'Check which cart the hand actually touches.',
    solution: 'The carts push each other equally in opposite directions. Each push acts on a different cart. They cancel only in the force sum for A + B.',
  },
  youCanNow: [
    'Explain why scales in a lift show more or less than at home',
    'Use N = m(g + a) with up as positive',
    "Pick out a Newton's third law pair",
  ],
  recap: {
    fig: { kind: 'liftPair', m: PUZZLE.m, a: PUZZLE.a },
    text: `The extra force accelerates Bo upwards. The display jumps to ${k.startingUp} while Bo’s mass stays ${M} kg.`,
  },
  card: {
    formula: 'N = m(g + a)',
    idea: 'Take up as positive: a is the signed vertical acceleration, not the direction of travel. The scales measure the support force N.',
  },
};
