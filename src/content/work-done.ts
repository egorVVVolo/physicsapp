// Lesson "Work done" — ΔW = FΔs, including a force at an angle to the motion (WPH11 point 17).
// The puzzle: Nadia carries her suitcase 30 m along a platform, Omar pulls his on its wheels. Omar's 40 N pull does
// 600 J; Nadia's 147 N lift does no work at all: it is at right angles to the motion.
// Every number below comes from src/physics; wrong options are named mistakes, recomputed by the test.
import { studioRoute, turnPull, returnTug } from './energy-studios.ts';
import { rampSlot } from '../physics/energy-trials.ts';
import { weight } from '../physics/dynamics.ts';
import { fixed, sig } from '../physics/format.ts';
import { forceFromWork, liftWork, rampPush, workDone } from '../physics/work.ts';
import type { Lesson, PlatformFig, PlatformLane, RampFig } from './types.ts';

const NB = ' '; // a no-break space: a number never parts from its unit
const J = (x: number): string => `${sig(x)}${NB}J`;
const N = (x: number): string => `${sig(x)}${NB}N`;

// The puzzle: identical suitcases taken along a level platform at a steady speed.
export const TRIP = { m: 15, s: 30 }; // kg, m
export const OMAR = { F: 40, angle: 60 }; // N, degrees to the floor
// The mover: a box pushed at a steady speed, her push balancing the friction.
export const MOVER = { m: 40, s: 6.0, friction: 150 };
// The van: a washing machine raised into a van, up a smooth ramp or straight up.
export const VAN = { m: 40, h: 1.2, L: 3.0 };
// Skill check.
export const MOWER = { F: 60, s: 25, angle: 40 };
export const STAIRS = { m: 55, up: 3.6, across: 4.8 };

const caseWeight = weight(TRIP.m);
const omarWork = workDone(OMAR.F, TRIP.s, OMAR.angle);
const nadiaWork = workDone(caseWeight, TRIP.s, 90);
const lift = liftWork(VAN.m, VAN.h);
const stairsAlong = Math.hypot(STAIRS.up, STAIRS.across);
const sinRamp = VAN.h / VAN.L;
/** The spotError's slip: the work divided by the height of the van instead of the length of the ramp. */

/** Answers and named mistakes, used by the screens and re-checked by work-done.test.ts. */
export const ANSWERS = {
  mover: { right: workDone(MOVER.friction, MOVER.s), weight: workDone(weight(MOVER.m), MOVER.s), divided: MOVER.friction / MOVER.s },
  explore: { flat: workDone(OMAR.F, TRIP.s, 0), steep: workDone(OMAR.F, TRIP.s, 90) },
  /** The puzzle. */
  puzzle: { nadia: nadiaWork, omar: omarWork, nadiaWhole: workDone(caseWeight, TRIP.s), omarWhole: workDone(OMAR.F, TRIP.s), weight: caseWeight, resistance: OMAR.F * Math.cos((OMAR.angle * Math.PI) / 180) },
  ramp: { work: lift, weight: weight(VAN.m), short: rampPush(VAN.m, VAN.h, 1.6), long: rampPush(VAN.m, VAN.h, 4.0) },
  rampPush: { right: forceFromWork(lift, VAN.L), weight: weight(VAN.m), into: weight(VAN.m) * Math.sqrt(1 - sinRamp * sinRamp), times: lift * VAN.L },
  mower: { right: workDone(MOWER.F, MOWER.s, MOWER.angle), whole: workDone(MOWER.F, MOWER.s), sin: MOWER.F * MOWER.s * Math.sin((MOWER.angle * Math.PI) / 180), noDistance: workDone(MOWER.F, 1, MOWER.angle) },
  stairs: { right: liftWork(STAIRS.m, STAIRS.up), across: liftWork(STAIRS.m, STAIRS.across), along: liftWork(STAIRS.m, stairsAlong), mass: STAIRS.m * STAIRS.up },
};
const X = ANSWERS;

const nadia: PlatformLane = { name: 'NADIA', how: 'carry', load: 'suitcase', F: caseWeight, angle: 90 };
const omar: PlatformLane = { name: 'OMAR', how: 'pull', load: 'suitcase', F: OMAR.F, angle: OMAR.angle };
const platform = (over: Partial<PlatformFig>): PlatformFig => ({ kind: 'platform', header: `suitcases ${TRIP.m} kg, steady speed`, lanes: [nadia, omar], dist: TRIP.s, ...over });
const van = (over: Partial<RampFig>): RampFig => ({ kind: 'ramp', m: VAN.m, h: VAN.h, L: VAN.L, push: 'shown', work: true, ...over });
const gDeg = (deg: number) => Math.cos((deg * Math.PI) / 180);

export const workDoneLesson: Lesson = {
  id: 'work',
  title: 'Work done',
  spec: [17],
  ...studioRoute(12),
  minutes: 13,
  chapters: [
    { title: 'Two suitcases', from: 'intro' },
    { title: 'Turn the pull', from: 'turn-pull' },
    { title: 'Fit the loading bay', from: 'ramp' },
  ],
  cast: ['Nadia', 'Omar', 'Pia', 'Jonas'],
  story: [
    {
      id: 'intro',
      kind: 'intro',
      title: 'Work done',
      body: 'Two 15 kg cases travel 30 m along a level platform. Nadia carries hers. Omar pulls his on wheels.',
      fig: platform({ play: true }),
    },
    {
      id: 'hook',
      kind: 'predict',
      prompt: 'The cases move at steady speed. Whose hand transfers more energy to a case?',
      fig: platform({ forces: true }),
      options: [
        { id: 'nadia', label: 'Nadia’s stronger lift' },
        { id: 'omar', label: 'Omar’s angled pull', correct: true },
        { id: 'same', label: 'Equal work over 30 m' },
        { id: 'unsure', label: "I'm not sure" },
      ],
      after: 'Test my prediction',
    },
    turnPull,
    {
      id: 'mover',
      kind: 'choice',
      prompt: `Work = force × distance. A mover pushes a box ${fixed(MOVER.s, 1)}${NB}m at a steady speed, balancing ${MOVER.friction}${NB}N of friction. How much work does her push do?`,
      fig: { kind: 'platform', header: `box ${MOVER.m} kg, steady speed`, lanes: [{ name: 'MOVER', how: 'push', load: 'box', F: MOVER.friction, angle: 0, friction: MOVER.friction }], dist: MOVER.s, forces: true, work: 'afterCheck' },
      options: [
        { id: 'zero', label: `0${NB}J`, hint: 'Steady speed means no resultant force, not no work. Her push moves the box.' },
        { id: 'divided', label: J(X.mover.divided), hint: 'Work is force times distance, not force divided by it.' },
        { id: 'right', label: J(X.mover.right), correct: true },
        { id: 'weight', label: J(X.mover.weight), hint: 'The weight acts down and the box moves sideways. Use her push.' },
      ],
      why: `ΔW = FΔs = ${MOVER.friction} × ${fixed(MOVER.s, 1)} = ${J(X.mover.right)}. At a steady speed her push equals the friction, and it still moves the box ${fixed(MOVER.s, 1)}${NB}m.`,
    },
    {
      id: 'work',
      kind: 'text',
      body: [
        'For every metre, the push gives the box **150 J**. Friction takes out the same amount. The speed stays constant.',
        'We call that transfer **work**. Along the motion it is positive; against the motion it is negative. Here the two transfers cancel, so the net work is zero.',
      ],
      card: { term: 'Work done', text: 'For a constant force along the motion, W = Fs. One joule is 1 N acting through 1 m.' },
    },
    {
      id: 'angle',
      kind: 'text',
      fig: platform({ header: 'Nadia carries the case level', lanes: [nadia], forces: true }),
      body: [
        'Trace Nadia’s upward arrow. How far does its base move upwards while she walks?',
        'Zero metres. Her muscles can tire, but her upward force does **no work on the case**. Only the part along the displacement counts.',
      ],
      card: { term: 'Force at an angle', text: 'W = Fs cos θ for constant force F. Measure θ from the displacement. At 90°, cos θ = 0.' },
    },
    {
      id: 'which',
      kind: 'sort',
      prompt: 'Which of these forces do work?',
      bins: [
        { id: 'work', label: 'Does work' },
        { id: 'none', label: 'No work' },
      ],
      items: [
        { id: 'wall', label: 'Your hard push on a wall that does not move', bin: 'none', hint: 'The wall moves 0 m, so ΔW = F × 0 = 0.' },
        { id: 'tray', label: "A waiter's push up on a tray as he walks", bin: 'none', hint: 'The push is up, the motion sideways: at 90° it does no work.' },
        { id: 'cable', label: 'A crane cable pulling a load straight up', bin: 'work', hint: 'The cable pulls along the motion: force × height. It does work.' },
        { id: 'floor', label: "The floor's push up on a sliding box", bin: 'none', hint: 'At right angles to the motion again: no work.' },
        { id: 'friction', label: 'Friction on a box sliding along the floor', bin: 'work', hint: 'Friction acts along the line of motion, backwards: it does negative work.' },
      ],
      why: 'A force does work only when its point moves along it. Forces at 90° to the motion do none; a force against the motion does negative work.',
    },
    {
      id: 'handle',
      kind: 'explore',
      instruction: 'Compare Omar’s work at 0° and 60°. Both pulls are 40 N and act over the same 30 m.',
      fig: { kind: 'platform', header: `pull ${OMAR.F} N`, lanes: [{ ...omar, angle: 0 }], dist: TRIP.s, forces: true, split: true, work: 'shown' },
      slider: { min: 0, max: 90, step: 5, tick: 15, label: 'Angle of the handle to the floor', unit: '°', symbol: 'θ', dp: 0, start: 0 },
      question: {
        prompt: 'Omar pulls at 60° for 30 m. What flat pull with the same 40 N force would transfer just as much energy?',
        options: [
          { id: 'grows', label: '40 N over 60 m', hint: 'The flat pull has a bigger forward component. It does not need to act as far.' },
          { id: 'right', label: '40 N over 15 m', correct: true },
          { id: 'same', label: '40 N over 30 m', hint: 'Compare the horizontal force at 60° and 0°. Does the full force act along the floor in both?' },
        ],
        right: 'The angled pull is like 20 N acting over 30 m. A flat 40 N pull transfers those same 600 J in half the distance.',
      },
    },
    {
      id: 'ramp',
      kind: 'explore',
      instruction: `Push along a frictionless ramp at steady speed. Fit the van bay: at most ${rampSlot.push} N and ${rampSlot.floor.toFixed(1)} m of floor.`,
      fig: van({}),
      slider: { min: 1.6, max: 4.0, step: 0.4, tick: 0.8, label: 'Length of the ramp', unit: 'm', symbol: 'L', dp: 1, start: 1.6 },
      question: {
        prompt: `The strongest push is now ${rampSlot.reducedPush} N. Can any ramp fit the same floor space and still reach the van?`,
        options: [
          { id: 'less', label: 'Yes, use a longer ramp', hint: 'A longer ramp reduces the push, but its horizontal footprint also grows.' },
          { id: 'more', label: 'Yes, use a shorter ramp', hint: 'A shorter ramp saves floor space but needs more force.' },
          { id: 'right', label: 'No, the limits conflict', correct: true },
        ],
        right: 'The height fixes the work at 471 J. A 140 N push needs over 3.36 m of ramp, but 3.0 m of floor and a 1.2 m rise allow only 3.23 m.',
      },
    },
    {
      id: 'ramp-error',
      kind: 'spotError',
      prompt: `Jonas pushes ${VAN.m}${NB}kg along a frictionless ramp at steady speed. Find his first mistake.`,
      fig: van({ push: 'afterCheck' }),
      lines: [
        { id: 'lift', text: `ΔW = mgh = ${fixed(lift, 2)}${NB}J`, hint: 'That line is right: lifting the machine takes mgh.' },
        { id: 'rule', text: 'Push along ramp: F = ΔW ÷ Δs', hint: 'That is the right rule: force = work ÷ distance along it.' },
        { id: 'ds', text: `Δs = vertical rise = ${fixed(VAN.h, 1)}${NB}m`, wrong: true, fix: `Δs = ramp length = ${fixed(VAN.L, 1)}${NB}m` },
        { id: 'f', text: `F = ${fixed(lift, 2)} ÷ ${fixed(VAN.h, 1)} ≈ ${N(X.rampPush.weight)}`, hint: 'This follows from the line above. Check the Δs put in.' },
      ],
      why: `The push acts along the ramp, not vertically. F = ${fixed(lift, 2)} ÷ ${fixed(VAN.L, 1)} = ${fixed(X.rampPush.right, 2)}${NB}N ≈ ${N(X.rampPush.right)}. Dividing by the rise gives the weight instead.`,
    },
    {
      id: 'hook-again',
      kind: 'build',
      prompt: `Back to the platform. Omar pulls with ${OMAR.F}${NB}N at ${OMAR.angle}° to the floor, ${TRIP.s}${NB}m. Build the work his pull does.`,
      fig: platform({ forces: true, split: true, work: 'afterCheck' }),
      choose: {
        prompt: `Omar's pull is at ${OMAR.angle}° to the floor. Which equation gives its work?`,
        options: [
          { id: 'right', label: 'W = F × s × cos θ', correct: true },
          { id: 'sin', label: 'W = F × s × sin θ', hint: 'sin θ gives the part across the motion. Along the floor is cos θ.' },
          { id: 'whole', label: 'W = F × s', hint: 'Only the part of the pull along the floor does work.' },
        ],
      },
      equation: 'W = {F} × {s} × cos {θ}',
      boxes: { F: 'pull', s: 'dist', 'θ': 'angle' },
      chips: [
        { id: 'pull', label: `${OMAR.F}${NB}N` },
        { id: 'dist', label: `${TRIP.s}${NB}m` },
        { id: 'angle', label: `${OMAR.angle}°` },
        { id: 'weight', label: N(caseWeight), hint: "That is the suitcase's weight, Nadia's lift. F is Omar's pull." },
        { id: 'comp', label: `${90 - OMAR.angle}°`, hint: 'θ is the angle between the pull and the motion, along the floor.' },
        { id: 'sCos', label: `${fixed(TRIP.s * gDeg(OMAR.angle), 0)}${NB}m`, hint: 'That is s × cos θ already. The cos is in the equation once.' },
      ],
      result: { symbol: 'W', value: omarWork, unit: 'J' },
      why: `Omar: ${OMAR.F} × ${TRIP.s} × cos ${OMAR.angle}° = ${J(omarWork)}. Nadia’s ${N(caseWeight)} is at 90° to the motion: cos 90° = 0, so she does no work on the suitcase.`,
    },
    {
      id: 'energy',
      kind: 'text',
      body: ['Omar supplies **600 J**. The suitcase gains no speed, so where does that energy go?', 'Resistance transfers the 600 J to the wheels, the ground and the surrounding air. They warm up.'],
      fig: platform({ forces: true, work: 'shown' }),
    },
    {
      id: 'transfer',
      kind: 'choice',
      prompt: 'Track a satellite for just a quarter of a circular orbit. Gravity bends its path. What work does gravity do over that arc?',
      options: [
        { id: 'right', label: 'Zero: gravity is perpendicular to each small step', correct: true },
        { id: 'lots', label: 'Positive: gravity accelerates the satellite', hint: 'An acceleration can change direction without changing speed. Which part of gravity points along the path?' },
        { id: 'speed', label: 'Negative: gravity turns it away from its original direction', hint: 'Negative work needs a force component against the motion, not just a change of heading.' },
      ],
      why: 'At each instant gravity points in and motion is tangent to the circle. Gravity turns the velocity without changing its size: no kinetic energy is transferred, even over part of an orbit.',
    },
    returnTug,
  ],
  skillCheck: [
    {
      id: 'mower',
      kind: 'build',
      prompt: `Pia pushes a lawnmower ${MOWER.s}${NB}m with a ${MOWER.F}${NB}N force along its handle, at ${MOWER.angle}° below the horizontal. Build the work her push does.`,
      equation: 'W = {F} × {s} × cos {θ}',
      boxes: { F: 'push', s: 'dist', 'θ': 'angle' },
      chips: [
        { id: 'push', label: `${MOWER.F}${NB}N` },
        { id: 'dist', label: `${MOWER.s}${NB}m` },
        { id: 'angle', label: `${MOWER.angle}°` },
        { id: 'comp', label: `${90 - MOWER.angle}°`, hint: 'θ is the angle between the push and the lawn: 40°, not 50°.' },
        { id: 'fCos', label: N(MOWER.F * gDeg(MOWER.angle)), hint: 'That is F × cos θ already. The cos is in the equation once.' },
        { id: 'metre', label: `1${NB}m`, hint: `That gives the work per metre. She pushes it ${MOWER.s} m.` },
      ],
      result: { symbol: 'W', value: X.mower.right, unit: 'J' },
      why: `Only the part along the lawn does work: ${MOWER.F} × cos ${MOWER.angle}° = ${N(MOWER.F * gDeg(MOWER.angle))}, times ${MOWER.s}${NB}m gives ${J(X.mower.right)}.`,
    },
    {
      id: 'work-sort',
      kind: 'sort',
      prompt: 'Which of these forces do work on the object named?',
      bins: [
        { id: 'work', label: 'Does work' },
        { id: 'none', label: 'No work' },
      ],
      items: [
        { id: 'fall', label: 'Gravity on a ball as it falls', bin: 'work', hint: 'The ball moves along the pull of gravity: it does work.' },
        { id: 'hold', label: "A weightlifter's push holding a bar still", bin: 'none', hint: 'The bar does not move, so the distance is zero.' },
        { id: 'brake', label: 'The brakes slowing a car down', bin: 'work', hint: 'The force acts along the line of motion, backwards: negative work.' },
        { id: 'ice', label: "The ice's push up on a gliding skater", bin: 'none', hint: 'Up, at 90° to the motion: no work.' },
        { id: 'rope', label: 'A rope pulling a sledge along the snow', bin: 'work', hint: 'The sledge moves along the pull: it does work.' },
      ],
      why: 'Work needs movement along the force: falling, braking and pulling have it. Holding still, or pushing at 90° to the motion, does not.',
    },
    {
      id: 'joule',
      kind: 'choice',
      prompt: 'What is the joule in SI base units?',
      options: [
        { id: 'newton', label: 'kg m s⁻²' },
        { id: 'right', label: 'kg m² s⁻²', correct: true },
        { id: 'momentum', label: 'kg m s⁻¹' },
        { id: 'other', label: 'kg m² s⁻¹' },
      ],
      why: '1 J = 1 N × 1 m, and 1 N = 1 kg m s⁻². So 1 J = 1 kg m² s⁻². (kg m s⁻² is the newton; kg m s⁻¹ is momentum.)',
    },
    {
      id: 'stairs',
      kind: 'examCard',
      fig: { kind: 'energyTask', scene: 'stairs', mass: STAIRS.m, rise: STAIRS.up, run: STAIRS.across },
      context: `A student climbs the staircase shown. Take g = 9.81 N kg⁻¹.`,
      parts: [
        {
          id: 'a',
          command: 'Calculate',
          text: 'the work she does against gravity.',
          marks: 2,
          kind: 'build',
          build: {
            equation: 'W = {m} × {g} × {h}',
            boxes: { m: 'mass', g: 'field', h: 'height' },
            chips: [
              { id: 'mass', label: `${STAIRS.m}${NB}kg` },
              { id: 'field', label: `9.81${NB}N${NB}kg⁻¹` },
              { id: 'height', label: `${fixed(STAIRS.up, 1)}${NB}m` },
              { id: 'across', label: `${fixed(STAIRS.across, 1)}${NB}m`, hint: 'That is the distance across. Her weight is vertical: use the height.' },
              { id: 'along', label: `${fixed(stairsAlong, 1)}${NB}m`, hint: 'That is the length of the flight. Only the height counts.' },
              { id: 'weightKg', label: `${fixed(weight(STAIRS.m), 0)}${NB}kg`, hint: 'That is her weight, in newtons. Put in her mass.' },
            ],
            result: { symbol: 'W', value: X.stairs.right, unit: 'J' },
          },
          why: `Her weight, ${N(weight(STAIRS.m))}, acts straight down, so only the height counts: ${sig(weight(STAIRS.m))} × ${fixed(STAIRS.up, 1)} = ${J(X.stairs.right)}. One mark for the weight, one for the answer.`,
        },
        {
          id: 'b',
          command: 'Explain',
          text: 'why the 4.8 m across does not change the work.',
          marks: 2,
          kind: 'order',
          steps: [
            { id: 'down', text: 'Her weight acts straight down.' },
            { id: 'along', text: 'Only movement along the force counts: the height she climbs.' },
            { id: 'across', text: 'The 4.8 m across is at 90° to her weight: cos 90° = 0.' },
            { id: 'same', text: `So the work is mgh = ${J(X.stairs.right)}, however far she goes across.` },
          ],
          why: 'Work = force × distance moved along the force. Across the stairs the weight does no work, so only the height matters.',
        },
      ],
    },
  ],
  youCanNow: [
    'Calculate work as force × distance in the direction of the force',
    'Use ΔW = FΔs cos θ for a force at an angle',
    'Use the sign of each force’s work to find the net transfer',
    'Explain how a longer ramp can cut the force without saving energy',
  ],
  recap: {
    fig: platform({ forces: true, work: 'shown' }),
    text: `Nadia moves the case 0 m upwards. Omar supplies 20 N along 30 m of floor. Only his hand transfers energy to the case.`,
  },
  card: {
    formula: 'ΔW = FΔs cos θ',
    idea: 'Work = force × distance moved along the force: energy transferred. A force at 90° to the motion does none.',
  },
};
