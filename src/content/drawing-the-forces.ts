// Lesson "Drawing the forces" — free-body diagrams, WPH11 point 8 (with balance, point 9, and components from lesson 6).
// The puzzle: Rose drags a 40 kg crate at a steady speed with a rope at 30°, 120 N. Does the floor push up with the
// crate's weight? No: the rope holds up 60.0 N, so the floor pushes only 332 N against a weight of 392 N.
// Every number below comes from src/physics; wrong options are named mistakes, recomputed by the test.
import { signCables } from './forces-studies.ts';
import { G } from '../physics/kinematics.ts';
import { ladderWallPush, normalWithPull, weight } from '../physics/dynamics.ts';
import { components, onSlope } from '../physics/vectors.ts';
import { fixed } from '../physics/format.ts';
import type { CrateFig, LadderFig, Lesson } from './types.ts';

const NB = '\u00A0';
/** "392 N": a force to the newton. */
export const n0 = (x: number): string => `${fixed(x, 0)}${NB}N`;
/** "60.0 N": a force to 0.1 N. */
export const n1 = (x: number): string => `${fixed(x, 1)}${NB}N`;
const n2 = (x: number): string => `${fixed(x, 2)}${NB}N`;
const RAD = Math.PI / 180;

// The story and the numbers of each question.
export const M = 40; // kg, the crate
export const PULL = 120; // N, Rose's rope (and later her pole)
export const ANGLE = 30; // degrees, above the floor (the pole: below it)
export const LADDER = { m: 12, angle: 65 }; // a uniform ladder on a smooth wall
export const ICE = { m: 30, a: 120, b: 200 }; // a box on smooth ice, pushed both ways
export const SIGN = { m: 6, angle: 50 }; // a sign on two cables
export const SLOPE = { m: 5, angle: 25 }; // a box at rest on a rough slope
export const BOOK = { m: 1.2, press: 30 }; // a book pressed on a wall

/** The figure carries the givens in the lesson; the standalone question retains the original wording. */
export const POLE_WITH_SKETCH = 'A pole pushes down at an angle. Find the support force on the sliding crate.';

const W = weight(M);
const parts = components(PULL, ANGLE);
const STEEP = 60;
const ladderW = weight(LADDER.m);
const wallPush = ladderWallPush(ladderW, LADDER.angle);
const signW = weight(SIGN.m);
const slopeW = weight(SLOPE.m);

/** Answers and named mistakes, used by the screens and re-checked by drawing-the-forces.test.ts. */
export const ANSWERS = {
  weight: W,
  forward: parts.along,
  up: parts.across,
  friction: { right: parts.along, whole: PULL, sin: parts.across },
  /** The puzzle: the floor's push with the rope pulling up at 30°. */
  normal: {
    right: normalWithPull(W, PULL, ANGLE),
    weight: W,
    ropeDown: normalWithPull(W, PULL, -ANGLE), // took the rope as pushing down
    cos: W - parts.along, // took away the forward part
  },
  /** The pole pushing down at 30°. */
  pole: {
    right: normalWithPull(W, PULL, -ANGLE),
    copied: normalWithPull(W, PULL, ANGLE),
    weight: W,
    cos: W + parts.along,
  },
  ladder: { weight: ladderW, wall: wallPush, friction: wallPush, normal: ladderW },
  ice: { weight: weight(ICE.m), resultant: ICE.b - ICE.a },
  sign: {
    right: signW / (2 * Math.sin(SIGN.angle * RAD)),
    half: signW / 2,
    cos: signW / (2 * Math.cos(SIGN.angle * RAD)),
    whole: signW,
    weight: signW,
  },
  slope: { right: onSlope(slopeW, SLOPE.angle).along, cos: onSlope(slopeW, SLOPE.angle).into, whole: slopeW },
  book: { right: weight(BOOK.m), sum: BOOK.press + weight(BOOK.m) },
};

const crate = (over: Partial<CrateFig>): CrateFig => ({ kind: 'crate', m: M, by: 'rope', force: PULL, angle: ANGLE, forces: [], ...over });
const ALL: CrateFig['forces'] = ['W', 'N', 'F', 'T'];
const ladder = (over: Partial<LadderFig>): LadderFig => ({ kind: 'ladder', m: LADDER.m, angle: LADDER.angle, forces: ['W'], values: true, ...over });

const X = ANSWERS;
const N = X.normal;
const P = X.pole;
const S = X.sign;

export const drawingTheForces: Lesson = {
  id: 'free-body',
  title: 'Drawing the forces',
  spec: [8],
  minutes: 12,
  // Pre-lab v2 saves had no revision. Keep their exact next question, check and completion.
  progressRevision: 1,
  resumeFrom: { revision: undefined, indices: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18, 19, 20] },
  chapters: [
    { title: 'The lightening crate', from: 'intro' },
    { title: 'Which body?', from: 'forces' },
    { title: 'Share the load', from: 'hook-again' },
  ],
  cast: ['Rose', 'Hugo'],
  story: [
    {
      id: 'intro',
      kind: 'intro',
      title: 'Drawing the forces',
      body: `A ${M} kg crate slides steadily. Rose pulls with ${PULL} N at ${ANGLE}° above the floor.`,
      fig: crate({ play: true }),
    },
    {
      id: 'hook',
      kind: 'predict',
      prompt: "As Rose pulls, how does the floor’s upward push compare with the crate’s weight?",
      fig: crate({ play: true }),
      options: [
        { id: 'bigger', label: 'Greater' },
        { id: 'equal', label: 'Equal' },
        { id: 'smaller', label: 'Smaller', correct: true },
        { id: 'unsure', label: "I'm not sure" },
      ],
      after: 'Isolate the crate',
    },
    {
      id: 'forces',
      kind: 'sort',
      prompt: 'Sort these forces: which act on the crate, and which does the crate exert on something else?',
      fig: crate({ forces: ALL }),
      bins: [
        { id: 'on', label: 'On the crate' },
        { id: 'by', label: 'By the crate' },
      ],
      items: [
        { id: 'weight', label: "The crate's weight", bin: 'on', hint: "Weight is the Earth's pull on the crate: it acts on the crate." },
        { id: 'normal', label: "The floor's push up on the crate", bin: 'on', hint: 'The floor pushes the crate: that force acts on the crate.' },
        { id: 'friction', label: 'Friction from the floor', bin: 'on', hint: 'The floor rubs on the crate, so friction acts on the crate.' },
        { id: 'rope', label: "The rope's pull on the crate", bin: 'on', hint: 'The rope pulls the crate: that force acts on the crate.' },
        { id: 'push', label: "The crate's push down on the floor", bin: 'by', hint: 'The crate pushes the floor: that force acts on the floor, not on the crate.' },
        { id: 'tug', label: "The crate's pull on the rope", bin: 'by', hint: 'The crate pulls the rope: that force acts on the rope.' },
      ],
      why: "A free-body diagram holds only the forces acting on the crate. The crate's own pushes and pulls act on other bodies: Newton's third law partners, drawn on their diagrams.",
    },
    {
      id: 'fbd',
      kind: 'text',
      body: [
        'Start at the dot. Gravity pulls down (W) and the rope pulls up and right (T). The floor pushes up (N) and friction acts left (F).',
        'We only need the motion of the crate as a whole. Treat it as a **particle**. All four arrows start at one point, and length represents force.',
      ],
      fig: crate({ forces: ALL }),
      card: { term: 'Free-body diagram', text: 'Choose a body. For every arrow, name what pushes or pulls that body.' },
    },
    {
      id: 'motion',
      kind: 'spotError',
      prompt: "Rose lets go and the crate slides on. Hugo draws its forces. His working has one mistake. Which line?",
      fig: crate({ by: 'none', forces: ['W', 'N', 'F'], fbdAfterCheck: true, play: true }),
      lines: [
        { id: 'data', text: 'Rose lets go: the crate slides on and slows down.', hint: 'That line only describes what happens.' },
        { id: 'forces', text: `On the crate: W = ${n0(W)} down, N = ${n0(W)} up, friction F back.`, hint: 'That line is right: the Earth and the floor both act.' },
        { id: 'forward', text: 'It also has a forward force, to keep it moving.', wrong: true, fix: 'The rope no longer acts. Friction is the only horizontal force, so the crate slows down.' },
        { id: 'end', text: 'The friction arrow points opposite to the sliding.', hint: 'That line is right: the crate slides right relative to the floor, so friction on the crate points left.' },
      ],
      why: 'Only the Earth and the floor act on the crate now. It needs no forward force to keep moving: friction is the reason it slows down.',
    },
    {
      id: 'balance',
      kind: 'text',
      body: [
        'Rose takes the rope again. At constant speed in a **straight line**, the crate has zero acceleration. Its forces must cancel along each axis.',
        'Trace the triangle. The horizontal side is T cos θ. The vertical side is T sin θ. These are parts of the same tension, not two extra forces.',
      ],
      fig: crate({ forces: ALL, values: true, split: true, ask: [{ force: 'N', answer: 'unknown' }, { force: 'F', answer: 'unknown' }] }),
    },
    {
      id: 'body',
      kind: 'text',
      body: ['Now keep the ladder’s shape. A push at the top can turn it differently from one at the foot. On a **rigid body**, mark the actual contacts.', 'The ladder is uniform. Gravity acts through its centre of gravity, halfway along the rails. The two supports act at opposite ends.'],
      fig: ladder({}),
    },
    {
      id: 'wall',
      kind: 'tapFig',
      prompt: 'The wall is smooth. Which way does it push on the ladder?',
      instruction: 'Tap the arrow you expect.',
      fig: ladder({ candidates: true }),
      options: [
        { id: 'normal', label: 'At right angles to the wall, away from it', correct: true },
        { id: 'perp', label: 'At right angles to the ladder', hint: 'A surface pushes at right angles to itself: to the wall, not to the ladder.' },
        { id: 'up', label: 'Straight up the wall', hint: 'That would be friction, and a smooth wall has none.' },
      ],
      why: 'A surface pushes at right angles to itself. Smooth means no friction, so the push of the wall is horizontal, away from the wall.',
    },
    {
      id: 'foot',
      kind: 'choice',
      prompt: 'The ladder stays still. How does friction at its foot compare with the wall’s horizontal push?',
      fig: ladder({ forces: ['W', 'S', 'N', 'F'], values: undefined, askF: 'afterCheck' }),
      options: [
        { id: 'away', label: 'The same size, away from the wall', hint: 'Then both sideways forces point away from the wall. They must cancel.' },
        { id: 'zero', label: n0(0), hint: 'Then the wall would push the foot out. The floor has to hold it.' },
        { id: 'right', label: 'The same size, towards the wall', correct: true },
        { id: 'weight', label: 'Equal to the weight, towards the wall', hint: "That's the weight. It is balanced by N, up and down." },
      ],
      why: 'Static friction stops the foot from slipping away from the wall. It acts towards the wall and balances the wall’s horizontal push. Both forces act on the ladder.',
    },
    {
      id: 'friction',
      kind: 'choice',
      prompt: 'The crate slides straight ahead at a steady speed. How big is the friction force on it?',
      fig: crate({ forces: ALL, values: true, split: true, ask: [{ force: 'N', answer: 'unknown' }, { force: 'F', answer: 'afterCheck' }] }),
      options: [
        { id: 'whole', label: n0(X.friction.whole), hint: "That's the whole pull. Only its forward part acts along the floor." },
        { id: 'right', label: n0(X.friction.right), correct: true },
        { id: 'sin', label: n1(X.friction.sin), hint: "That's the upward part. Friction balances the forward part." },
        { id: 'zero', label: n0(0), hint: 'It slides on the floor, so friction acts. Moving does not remove it.' },
      ],
      why: `The horizontal forces balance, so friction equals the forward part of the pull: F = ${n0(PULL)} × cos ${ANGLE}° ≈ ${n0(X.friction.right)}.`,
    },
    {
      id: 'normal',
      kind: 'build',
      prompt: 'Up and down the forces balance too. Build how hard the floor pushes up on the crate.',
      fig: crate({ forces: ALL, values: true, split: true, ask: [{ force: 'N', answer: 'afterCheck' }] }),
      choose: {
        prompt: 'Up: N and the upward part of the pull. Down: the weight. Which equation fits?',
        options: [
          { id: 'right', label: 'N = W − T sin θ', correct: true },
          { id: 'plus', label: 'N = W + T sin θ', hint: 'The rope pulls up: it holds up part of the weight, so take it away.' },
          { id: 'cos', label: 'N = W − T cos θ', hint: 'T cos θ is the forward part. Up and down use T sin θ.' },
        ],
      },
      equation: 'N = {W} − {T} × sin {θ}',
      boxes: { W: 'weight', T: 'pull', θ: 'angle' },
      chips: [
        { id: 'weight', label: n0(W) },
        { id: 'pull', label: n0(PULL) },
        { id: 'angle', label: `${ANGLE}°` },
        { id: 'vertical', label: `${90 - ANGLE}°`, hint: `That is the angle from the vertical. θ is measured from the floor: ${ANGLE}°.` },
        { id: 'forward', label: n0(X.forward), hint: `That is the forward part, ${n0(X.forward)}. The rope itself pulls with ${n0(PULL)}.` },
      ],
      result: { symbol: 'N', value: N.right, unit: 'N' },
      why: `N + ${n1(X.up)} = ${n0(W)}, so N = ${n0(N.right)}. The rope holds up ${n1(X.up)} of the weight.`,
    },
    {
      id: 'hook-again',
      kind: 'choice',
      revisitOf: 'hook',
      prompt: "Back to the crate. Why does the floor push with less than the crate's weight?",
      fig: crate({ forces: ALL, values: true, split: true }),
      options: [
        { id: 'friction', label: 'Friction takes some of the weight', hint: 'Friction acts along the floor. It plays no part in holding the crate up.' },
        { id: 'moving', label: 'The crate is moving, so it weighs less', hint: "Weight is the Earth's pull. Moving does not change it." },
        { id: 'rope', label: 'The rope pulls up, so it holds up part of the weight', correct: true },
      ],
      why: `The rope holds up ${n1(X.up)} of the ${n0(W)} weight, so the floor only has to push with ${n0(N.right)}. The crate is no lighter.`,
    },
    {
      id: 'steeper',
      kind: 'explore',
      instruction: 'Tilt the 120 N rope to get the floor load below 300 N.',
      fig: crate({ forces: ALL, values: true, floorLimit: 300 }),
      slider: { min: ANGLE, max: STEEP, step: STEEP - ANGLE, label: 'Rope angle above the floor', unit: '°', symbol: 'θ', dp: 0, start: ANGLE },
      question: {
        prompt: 'At 60°, how does the forward pull change?',
        options: [
          { id: 'shallow', label: 'It gets stronger', hint: 'Trace the horizontal side of the triangle. Is it longer at 60°?' },
          { id: 'steep', label: 'It gets weaker', correct: true },
          { id: 'both', label: 'It stays the same', hint: 'The full pull stays at 120 N. Does the horizontal part stay fixed too?' },
        ],
        right: `More lift leaves ${n0(normalWithPull(W, PULL, STEEP))} on the floor. Forward pull falls from ${n0(parts.along)} to ${n0(components(PULL, STEEP).along)}.`,
      },
    },
    signCables,
  ],
  skillCheck: [
    {
      id: 'table',
      kind: 'sort',
      prompt: 'A box sits at rest on a table. Sort these forces by where they act.',
      bins: [
        { id: 'on', label: 'On the box' },
        { id: 'not', label: 'Not on the box' },
      ],
      items: [
        { id: 'weight', label: "The box's weight", bin: 'on' },
        { id: 'push', label: "The table's push up on the box", bin: 'on' },
        { id: 'pressing', label: "The box's push down on the table", bin: 'not' },
        { id: 'earth', label: "The box's pull on the Earth", bin: 'not' },
      ],
      why: "The weight and the table's push act on the box. The box's push on the table and its pull on the Earth act on other bodies.",
    },
    {
      id: 'pole',
      kind: 'build',
      prompt: `A crate weighing ${n0(W)} slides steadily along a level floor. A pole pushes with ${n0(PULL)} at ${ANGLE}° below the horizontal. Find the normal reaction.`,
      fig: crate({ by: 'pole', forces: ALL, ask: [{ force: 'N', answer: 'afterCheck' }] }),
      equation: 'N = {W} + {P} × sin {θ}',
      boxes: { W: 'weight', P: 'push', θ: 'angle' },
      chips: [
        { id: 'weight', label: n0(W) },
        { id: 'push', label: n0(PULL) },
        { id: 'angle', label: `${ANGLE}°` },
        { id: 'vertical', label: `${90 - ANGLE}°`, hint: `That is the angle from the vertical. θ is measured from the floor: ${ANGLE}°.` },
        { id: 'forward', label: n0(X.forward), hint: 'That is the forward part. Up and down use the part along the vertical.' },
      ],
      result: { symbol: 'N', value: P.right, unit: 'N' },
      why: `The push points down at the floor, so it adds ${n1(X.up)}: N = ${n0(W)} + ${n1(X.up)} = ${n0(P.right)}.`,
    },
    {
      id: 'ice',
      kind: 'choice',
      prompt: `Two people push a box on smooth ice: ${ICE.a} N to the right and ${ICE.b} N to the left. Which way is the box moving?`,
      fig: {
        kind: 'particle',
        header: `box on smooth ice, W = ${n0(X.ice.weight)}`,
        scale: 0.34,
        forces: [
          { size: X.ice.weight, angle: 270, text: 'W' },
          { size: X.ice.weight, angle: 90, text: 'N' },
          { size: ICE.a, angle: 0, text: `${ICE.a} N` },
          { size: ICE.b, angle: 180, text: `${ICE.b} N` },
        ],
      },
      options: [
        { id: 'left', label: 'To the left' },
        { id: 'right-way', label: 'To the right' },
        { id: 'rest', label: 'It is at rest' },
        { id: 'right', label: "We can't tell: we only know it accelerates to the left", correct: true },
      ],
      why: `The resultant is ${n0(X.ice.resultant)} to the left, so the box accelerates to the left. It may be moving left and speeding up, or moving right and slowing.`,
    },
    {
      id: 'ladder-card',
      kind: 'examCard',
      context: `A uniform ladder of mass ${LADDER.m} kg leans against a smooth wall at ${LADDER.angle}° to the rough floor and does not slip. g = ${G} N kg⁻¹.`,
      fig: ladder({ forces: ['W'] }),
      parts: [
        {
          id: 'a',
          command: 'State',
          text: 'which way the wall pushes.',
          marks: 1,
          kind: 'choice',
          options: [
            { id: 'right', label: 'Horizontal, away from the wall', correct: true },
            { id: 'ladder', label: 'At right angles to the ladder' },
            { id: 'up', label: 'Vertically up' },
            { id: 'down', label: 'Down the wall' },
          ],
          why: 'A smooth wall has no friction, so it pushes at right angles to itself: horizontal, away from the wall.',
        },
        {
          id: 'b',
          command: 'Calculate',
          text: 'the friction force at the foot of the ladder. For this uniform ladder you may use S = W ÷ (2 tan θ), where S is the wall’s push.',
          marks: 2,
          kind: 'build',
          build: {
            equation: 'F = {W} ÷ (2 × tan {θ})',
            boxes: { W: 'weight', θ: 'angle' },
            chips: [
              { id: 'weight', label: n2(X.ladder.weight) },
              { id: 'angle', label: `${LADDER.angle}°` },
              { id: 'other', label: `${90 - LADDER.angle}°`, hint: 'That is the angle from the wall. θ is measured from the floor.' },
              { id: 'mass', label: `${LADDER.m} kg`, hint: 'That is the mass. The equation needs the weight in newtons.' },
              { id: 'half', label: n2(X.ladder.weight / 2), hint: 'That is W ÷ 2 already. The 2 is in the equation.' },
            ],
            result: { symbol: 'F', value: X.ladder.friction, unit: 'N' },
          },
          why: `W = ${LADDER.m} × ${G} = ${n2(X.ladder.weight)}. Keep that value: S = ${n2(X.ladder.weight)} ÷ (2 tan ${LADDER.angle}°) ≈ ${n1(X.ladder.wall)}. Friction balances the wall’s push, so it has the same size and acts towards the wall.`,
        },
      ],
    },
  ],
  challenge: {
    id: 'panel-diagram', kind: 'challenge',
    prompt: 'A non-uniform panel rests on two smooth horizontal supports. Draw only the forces acting on the panel.',
    hint: 'A and B touch the supports. M is the midpoint. G marks the centre of gravity. Arrow lengths are not assessed.',
    solution: 'Draw upward support forces at A and B, and weight downward at G. The forces the panel exerts on the supports belong on different diagrams.',
  },
  youCanNow: [
    'Draw a free-body diagram for a body that is pulled, pushed or leaning',
    'Leave out forces a body exerts on others, and any "force of motion"',
    'Find a missing force from balance in each direction',
    'Tell which way a body accelerates from its diagram',
  ],
  recap: {
    fig: crate({ forces: ALL, values: true, split: true }),
    text: `The weight stays ${n0(W)}. The rope supplies ${n1(X.up)} of support, leaving ${n0(N.right)} for the floor.`,
  },
  card: {
    formula: 'Balance: ΣF = 0',
    idea: 'Isolate one body. Keep the points of contact if it can turn. Balance each axis only when a = 0.',
  },
};
