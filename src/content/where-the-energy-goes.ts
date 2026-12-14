// Lesson "Where the energy goes" — conservation of energy, with work done, GPE and kinetic energy (WPH11 point 20).
// The puzzle: three stones thrown at 12 m s⁻¹ from a 20 m cliff, up at 45°, level and down at 45°. All three hit the
// sea at 23.2 m s⁻¹: each starts with the same ½mu² + mgh, and energy has no direction. Then friction: a child on a
// slide arrives at 4.0 m s⁻¹, not 7.00; friction took 413 J (82.6 N over 5.0 m), and a longer slide is slower.
// Every number below comes from src/physics; wrong options are named mistakes, recomputed by the test.
// Format v3 (V2 task D9): build, sort, estimate, spotError; the Skill check ends on an exam-style card.
import { studioRoute, dropBench, bufferStrip } from './energy-studios.ts';
import { chuteWindow } from '../physics/energy-trials.ts';
import { energyToFriction, heightForSpeed, kineticEnergy, potentialChange, slideSpeed, speedAfterDrop } from '../physics/energy.ts';
import { forceFromWork, workDone } from '../physics/work.ts';
import { G } from '../physics/kinematics.ts';
import { fixed, sig } from '../physics/format.ts';
import type { CliffFig, Lesson, SlideFig } from './types.ts';

const NB = ' '; // a no-break space: a number never parts from its unit
const J = (x: number): string => `${sig(x)}${NB}J`;
const KJ = (x: number): string => `${sig(x / 1000)}${NB}kJ`;
const N = (x: number): string => `${sig(x)}${NB}N`;
const MS = (x: number): string => `${sig(x)}${NB}m s⁻¹`;
const M = (x: number): string => `${sig(x)}${NB}m`;
const G9 = `9.81${NB}N${NB}kg⁻¹`;

// The puzzle: three identical stones thrown from a sea cliff.
export const CLIFF = { h: 20, u: 12, m: 0.4 }; // m, m s⁻¹, kg
export const STONES = [
  { id: 'A', angle: 45 },
  { id: 'B', angle: 0 },
  { id: 'C', angle: -45 },
];
// The playground slide: Ella, from rest, reaches the foot at 4.0 m s⁻¹.
export const SLIDE = { m: 25, h: 2.5, L: 5.0, v: 4.0 }; // kg, m, m, m s⁻¹
export const LONGER = { min: 3.0, max: 7.0 }; // m, the explore's slide lengths
// Skill check.
export const COASTER = { drop: 32, hill: 14 }; // m
export const SKATER = { v: 6.0 };
export const CYCLIST = { m: 80, drop: 12, road: 300, u: 4.0, v: 13 }; // kg, m, m, m s⁻¹, m s⁻¹

const land = speedAfterDrop(CLIFF.u, CLIFF.h);
const dropV = speedAfterDrop(0, CLIFF.h);
const stoneEp = potentialChange(CLIFF.m, CLIFF.h);
const stoneEk = kineticEnergy(CLIFF.m, CLIFF.u);
const total = stoneEp + stoneEk;
const slideEp = potentialChange(SLIDE.m, SLIDE.h);
const slideEk = kineticEnergy(SLIDE.m, SLIDE.v);
const heat = energyToFriction(SLIDE.m, SLIDE.h, 0, SLIDE.v);
const friction = forceFromWork(heat, SLIDE.L);
const cycEp = potentialChange(CYCLIST.m, CYCLIST.drop);
const cycHeat = energyToFriction(CYCLIST.m, CYCLIST.drop, CYCLIST.u, CYCLIST.v);

/** Answers and named mistakes, used by the screens and re-checked by where-the-energy-goes.test.ts. */
export const ANSWERS = {
  drop: { right: dropV, noHalf: Math.sqrt(G * CLIFF.h), noRoot: 2 * G * CLIFF.h, gh: G * CLIFF.h },
  flight: { total, ep0: stoneEp, ek0: stoneEk },
  /** The puzzle: the same speed at the sea for every throw. */
  puzzle: { right: land, noStart: dropV },
  /** The spotError's slip: the starting Ek left out, so a thrown stone looks like a dropped one. */
  forgot: { ep: stoneEp, ek0: stoneEk, wrongSpeed: Math.sqrt((2 * stoneEp) / CLIFF.m) },
  slide: { right: heat, ek: slideEk, ep: slideEp, friction, still: speedAfterDrop(0, SLIDE.h), L: SLIDE.L },
  longer: {
    short: slideSpeed(SLIDE.m, SLIDE.h, LONGER.min, friction),
    long: slideSpeed(SLIDE.m, SLIDE.h, LONGER.max, friction),
    heatLong: workDone(friction, LONGER.max),
    ekLong: slideEp - workDone(friction, LONGER.max),
  },
  coaster: { right: speedAfterDrop(0, COASTER.drop - COASTER.hill), below: COASTER.drop - COASTER.hill },
  skater: { right: heightForSpeed(SKATER.v), noHalf: (SKATER.v * SKATER.v) / G },
  cyclist: { heat: cycHeat, ep: cycEp, force: forceFromWork(cycHeat, CYCLIST.road), wholeGpe: forceFromWork(cycEp, CYCLIST.road), overHeight: forceFromWork(cycHeat, CYCLIST.drop) },
};
const X = ANSWERS;

const cliff = (over: Partial<CliffFig>): CliffFig => ({ kind: 'cliff', ...CLIFF, stones: STONES, ...over });
const slide = (over: Partial<SlideFig>): SlideFig => ({ kind: 'slide', m: SLIDE.m, h: SLIDE.h, L: SLIDE.L, F: friction, ...over });
const exampleFriction = 50; // N, a different surface from Ella’s later task

export const whereTheEnergyGoes: Lesson = {
  id: 'conservation',
  title: 'Where the energy goes',
  spec: [20],
  ...studioRoute(13),
  minutes: 13,
  chapters: [
    { title: 'Three throws', from: 'intro' },
    { title: 'Follow the energy', from: 'drop-bench' },
    { title: 'Same speed at sea level?', from: 'start-speed' },
  ],
  cast: ['Ella', 'Chen', 'Marco', 'Petra'],
  story: [
    {
      id: 'intro',
      kind: 'intro',
      title: 'Where the energy goes',
      body: 'Three stones leave a 20 m cliff together at 12 m s⁻¹. A goes 45° up, B goes straight ahead and C goes 45° down.',
      fig: cliff({ play: true }),
    },
    {
      id: 'hook',
      kind: 'predict',
      prompt: 'Ignore drag. Which stone has the greatest speed just before impact?',
      fig: cliff({ play: true }),
      options: [
        { id: 'A', label: 'A, from the highest point' },
        { id: 'C', label: 'C, aimed 45° down' },
        { id: 'same', label: 'All three tie', correct: true },
        { id: 'unsure', label: "I'm not sure" },
      ],
      after: 'Test my prediction',
    },
    dropBench,
    {
      id: 'drop',
      kind: 'choice',
      prompt: `A stone is simply dropped from the top of the ${CLIFF.h}${NB}m cliff. How fast is it moving when it hits the sea?`,
      fig: cliff({ u: 0, stones: [{ id: '', angle: -90 }], landing: 'afterCheck' }),
      options: [
        { id: 'noHalf', label: MS(X.drop.noHalf), hint: 'mgΔh = ½mv²: keep the ½, so v = √(2gΔh).' },
        { id: 'right', label: MS(X.drop.right), correct: true },
        { id: 'noRoot', label: MS(X.drop.noRoot), hint: 'That is v². Take the square root.' },
        { id: 'gh', label: MS(X.drop.gh), hint: 'That is gΔh. Set mgΔh = ½mv² and solve for v.' },
      ],
      why: `mgΔh = ½mv², and the mass cancels: v = √(2gΔh) = √(2 × ${G} × ${CLIFF.h}) = ${MS(X.drop.right)}.`,
    },
    {
      id: 'conserve',
      kind: 'text',
      body: [
        'At release the dropped stone has no kinetic energy. With no drag, every joule it loses in height becomes a joule of motion.',
        'Use **H** for the positive drop. The GPE change is −mgH. The kinetic energy change is +mgH. The signs cancel in the total.',
      ],
      card: { term: 'Conservation of energy', text: 'With gravity alone, Ek + Ep stays constant. Heating and sound also count when other forces act.' },
    },
    {
      id: 'flight',
      kind: 'explore',
      instruction: 'Stop near A’s highest point (0.85 s). Does its motion energy vanish when the arrow is sideways?',
      fig: cliff({ follow: 'A' }),
      slider: { min: 0, max: 3.05, step: 0.05, tick: 0.5, label: 'Time since the throw', unit: 's', symbol: 't', dp: 2, start: 0 },
      question: {
        prompt: 'What change would make the stone actually stop for a moment at its highest point?',
        options: [
          { id: 'top', label: 'Use a heavier stone', hint: 'Weight does not turn the sideways velocity. Without drag, sideways motion continues.' },
          { id: 'right', label: 'Throw it straight up', correct: true },
          { id: 'slows', label: 'Throw more slowly at 45°', hint: 'At the top the vertical velocity is zero. Does a slower angled throw still start with some sideways speed?' },
        ],
        right: 'A still moves sideways and has 14.4 J of kinetic energy. A straight-up throw starts with no sideways motion, so at the top all its energy is GPE.',
      },
    },
    {
      id: 'losses',
      kind: 'text',
      fig: slide({ F: exampleFriction, heat: 'shown', friction: 'shown' }),
      body: [
        'Ella sets off from rest. On this rough slide she gives up **613 J** of GPE. Only part of that reaches the bottom as motion.',
        'Here friction takes 50 J per metre. Across the 5.0 m slide that heats Ella and the chute by 250 J in total. About 363 J remains as kinetic energy.',
      ],
      card: { term: 'Work against friction', text: 'Work against constant friction F is FΔs. Friction does −FΔs of work on Ella.' },
    },
    {
      id: 'stores',
      kind: 'sort',
      prompt: 'Ella slides down a playground slide. Which store does each of these belong to?',
      bins: [
        { id: 'ke', label: 'Kinetic' },
        { id: 'gpe', label: 'Potential' },
        { id: 'heat', label: 'Thermal' },
      ],
      items: [
        { id: 'fall', label: 'The store that shrinks as she drops', bin: 'gpe', hint: 'She loses height, so her gravitational store shrinks.' },
        { id: 'speed', label: 'The store that grows as she speeds up', bin: 'ke', hint: 'Speed is kinetic energy: ½mv².' },
        { id: 'warm', label: 'The store that grows as the slide warms up', bin: 'heat', hint: 'Friction heats things: thermal energy.' },
        { id: 'half', label: '½mv²', bin: 'ke', hint: 'That is the kinetic energy formula.' },
        { id: 'mgh', label: 'mgΔh', bin: 'gpe', hint: 'That is the change in gravitational potential energy.' },
        { id: 'fs', label: 'Work done against friction, FΔs', bin: 'heat', hint: 'Work against friction ends up as thermal energy.' },
      ],
      why: 'Going down, the gravitational store shrinks. It is shared out between the kinetic store (her speed) and the thermal store (friction).',
    },
    {
      id: 'slide',
      kind: 'build',
      prompt: `Ella, ${SLIDE.m}${NB}kg, slides from rest down a slide ${fixed(SLIDE.h, 1)}${NB}m high and reaches the foot at ${fixed(SLIDE.v, 1)}${NB}m s⁻¹. Build the energy that friction transferred.`,
      fig: slide({ play: true, heat: 'afterCheck' }),
      equation: 'E = {m} × ({g} × {h} − ½ × {v}²)',
      boxes: { m: 'mass', g: 'field', h: 'height', v: 'speed' },
      chips: [
        { id: 'mass', label: `${SLIDE.m}${NB}kg` },
        { id: 'field', label: G9 },
        { id: 'height', label: `${fixed(SLIDE.h, 1)}${NB}m` },
        { id: 'speed', label: `${fixed(SLIDE.v, 1)}${NB}m s⁻¹` },
        { id: 'length', label: `${fixed(SLIDE.L, 1)}${NB}m`, hint: `GPE uses the height she falls, ${fixed(SLIDE.h, 1)}${NB}m, not the length of the slide.` },
        { id: 'still', label: `${fixed(X.slide.still, 2)}${NB}m s⁻¹`, hint: 'That is her speed with no friction. Use the speed she really reached.' },
        { id: 'weightKg', label: `${fixed(SLIDE.m * G, 0)}${NB}kg`, hint: 'That is her weight, in newtons. Put in her mass.' },
      ],
      result: { symbol: 'E', value: X.slide.right, unit: 'J' },
      why: `GPE lost = ${SLIDE.m} × ${G} × ${fixed(SLIDE.h, 1)} = ${J(slideEp)}, Ek = ½ × ${SLIDE.m} × ${fixed(SLIDE.v, 1)}² = ${J(slideEk)}. Friction took ${J(X.slide.right)}: over the ${fixed(SLIDE.L, 1)}${NB}m of slide, ${N(X.slide.friction)}.`,
    },
    {
      id: 'longer',
      kind: 'explore',
      instruction: `The test target is ${chuteWindow.min}–${chuteWindow.max} m/s at exit. Change the slide length until the exit meter is in range.`,
      fig: slide({ heat: 'shown', friction: 'shown' }),
      slider: { min: LONGER.min, max: LONGER.max, step: 0.1, tick: 1, label: 'Length of the slide', unit: 'm', symbol: 'L', dp: 1, start: SLIDE.L },
      question: {
        prompt: `A slicker surface drops the friction to ${chuteWindow.slickFriction} N. Even with the longest slide, 7.0 m, can you keep the exit speed at or below 3 m/s?`,
        options: [
          { id: 'faster', label: 'Yes, extra length always fixes it', hint: 'The length is capped. What is the most 70 N can take out over 7.0 m?' },
          { id: 'same', label: 'Yes, the same drop gives the same speed', hint: 'The drop fixes the GPE lost, not the share left after heating.' },
          { id: 'right', label: 'No, even 7.0 m is still too fast', correct: true },
        ],
        right: 'The 70 N force removes at most 490 J. From 613 J that leaves 123 J, but at 3 m/s the 25 kg rider should have only 112.5 J. Even the longest slide misses the target.',
      },
    },
    {
      id: 'start-speed',
      kind: 'text',
      fig: cliff({}),
      body: [
        'Now return to the cliff. Set GPE to zero at sea level. For a positive drop H with no drag, **½mv² = ½mu² + mgH**.',
        'All three stones start with the same speed u. Cancel m to get **v² = u² + 2gH**. Which part could change if we only changed the angle?',
      ],
    },
    {
      id: 'sea-speed',
      kind: 'estimate',
      showEvidenceAfterCheck: true,
      prompt: 'B starts horizontally at 12 m s⁻¹. With a 20 m drop and no drag, estimate its speed just above the sea.',
      fig: cliff({ stones: [{ id: 'B', angle: 0 }] }),
      after: cliff({ stones: [{ id: 'B', angle: 0 }], play: true, landing: 'shown' }),
      scale: { min: 0, max: 40, step: 1, tick: 10, unit: 'm s⁻¹', symbol: 'v', dp: 0, label: 'Speed at the sea' },
      answer: X.puzzle.right,
      tolerance: 2,
      why: `Gravity adds mgH to the launch energy. v² = ${CLIFF.u}² + 2 × ${G} × ${CLIFF.h}, so v ≈ ${MS(X.puzzle.right)}.`,
    },
    {
      id: 'hook-again',
      kind: 'build',
      prompt: 'Back to the cliff. Build the speed at which a stone hits the sea, whichever way it was thrown.',
      fig: cliff({ landing: 'afterCheck' }),
      choose: {
        prompt: 'At the sea, all of its energy is kinetic. Which equation gives the speed?',
        options: [
          { id: 'right', label: 'v = √(u² + 2gh)', correct: true },
          { id: 'drop', label: 'v = √(2gh)', hint: 'That is a stone dropped from rest. These start moving: add u².' },
          { id: 'add', label: 'v = u + √(2gh)', hint: 'Speeds do not add. Energies do: v² = u² + 2gh.' },
        ],
      },
      equation: 'v = √({u}² + 2 × {g} × {h})',
      boxes: { u: 'start', g: 'field', h: 'drop' },
      chips: [
        { id: 'start', label: MS(CLIFF.u) },
        { id: 'field', label: G9 },
        { id: 'drop', label: `${CLIFF.h}${NB}m` },
        { id: 'angle', label: '45°', hint: 'There is no angle in the equation: energy has no direction.' },
        { id: 'mass', label: `${fixed(CLIFF.m, 2)}${NB}kg`, hint: 'The mass cancels from both sides, so it is not in the equation.' },
        { id: 'dropped', label: MS(X.drop.right), hint: 'That is how fast a dropped stone hits the sea. u is the throw.' },
        { id: 'double', label: `${2 * CLIFF.h}${NB}m`, hint: 'That is 2h. The 2 is already in the equation.' },
      ],
      result: { symbol: 'v', value: X.puzzle.right, unit: 'm s⁻¹' },
      why: `½mv² = ½mu² + mgΔh, so v² = ${CLIFF.u}² + 2 × ${G} × ${CLIFF.h} and v = ${MS(X.puzzle.right)} for A, B and C. A stone simply dropped would reach only ${MS(X.puzzle.noStart)}.`,
    },
    {
      id: 'forgot',
      kind: 'spotError',
      prompt: 'Chen works out how fast stone A hits the sea. One line is wrong. Which?',
      fig: cliff({ stones: [{ id: 'A', angle: 45 }], landing: 'afterCheck' }),
      lines: [
        { id: 'gpe', text: `GPE lost = mgΔh = ${fixed(CLIFF.m, 2)} × ${G} × ${CLIFF.h} = ${J(X.forgot.ep)}`, hint: 'That line is right: the stone drops 20 m.' },
        { id: 'all', text: `All of it becomes kinetic energy: ½mv² = ${J(X.forgot.ep)}`, wrong: true, fix: `It starts with ½mu² = ${J(X.forgot.ek0)} too: ½mv² = ${sig(X.forgot.ep)} + ${sig(X.forgot.ek0)} = ${J(total)}` },
        { id: 'v', text: `v = √(2 × ${sig(X.forgot.ep)} ÷ ${fixed(CLIFF.m, 2)}) = ${MS(X.forgot.wrongSpeed)}`, hint: 'This follows from the line above. Check what went into it.' },
        { id: 'same', text: 'So A hits the sea no faster than a stone simply dropped', hint: 'This is what the lines above say. But does A start from rest?' },
      ],
      why: `A starts with kinetic energy: ½mu² = ${J(X.forgot.ek0)}. The total at the sea is ${J(total)}, so v = ${MS(X.puzzle.right)}. ${MS(X.forgot.wrongSpeed)} is the speed of a stone dropped from rest.`,
    },
    bufferStrip,
  ],
  skillCheck: [
    {
      id: 'coaster',
      kind: 'build',
      fig: { kind: 'energyTask', scene: 'coaster', start: COASTER.drop, crest: COASTER.hill },
      prompt: 'The car starts from rest at A. Ignore friction. Build its speed at B.',
      equation: 'v = √(2 × {g} × {h})',
      boxes: { g: 'field', h: 'below' },
      chips: [
        { id: 'field', label: G9 },
        { id: 'below', label: `${X.coaster.below}${NB}m` },
        { id: 'whole', label: `${COASTER.drop}${NB}m`, hint: `That is the whole drop. The hill takes back ${COASTER.hill}${NB}m of height.` },
        { id: 'hill', label: `${COASTER.hill}${NB}m`, hint: 'That is the height of the hill. Use how far the car is below its start.' },
      ],
      result: { symbol: 'v', value: X.coaster.right, unit: 'm s⁻¹' },
      why: `At the top of the hill the car is ${COASTER.drop} − ${COASTER.hill} = ${X.coaster.below}${NB}m below its start: v = √(2 × ${G} × ${X.coaster.below}) = ${MS(X.coaster.right)}, whatever the track's shape.`,
    },
    {
      id: 'skater',
      kind: 'spotError',
      prompt: `Marco works out how high a skateboarder rises on a ramp when she rolls onto it at ${fixed(SKATER.v, 1)}${NB}m s⁻¹. One line is wrong. Which?`,
      lines: [
        { id: 'cancel', text: 'At the top Ek has become GPE, and m cancels: gh = v²', wrong: true, fix: 'mgh = ½mv², so m cancels to leave gh = ½v²' },
        { id: 'h', text: `h = v² ÷ g = ${fixed(SKATER.v, 1)}² ÷ ${G} = ${M(X.skater.noHalf)}`, hint: 'This follows from the line above. Check what went into it.' },
        { id: 'check', text: `Check: ${G} × ${fixed(X.skater.noHalf, 2)} = ${fixed(SKATER.v ** 2, 1)} = ${fixed(SKATER.v, 1)}²`, hint: 'This only checks the line above against gh = v². Is that rule right?' },
      ],
      why: `½mv² = mgh leaves ½v² = gh, so h = v² ÷ 2g = ${fixed(SKATER.v, 1)}² ÷ (2 × ${G}) = ${M(X.skater.right)}. Without the ½ the answer doubles to ${M(X.skater.noHalf)}.`,
    },
    {
      id: 'ramps',
      kind: 'choice',
      prompt: 'Two identical blocks slide from rest down straight, frictionless ramps of equal height. One ramp is steeper. Compare arrival times and speeds at the bottom.',
      options: [
        { id: 'steep', label: 'Steep arrives first; steep finishes faster' },
        { id: 'gentle', label: 'Steep arrives first; gentle finishes faster' },
        { id: 'right', label: 'Steep arrives first; final speeds are equal', correct: true },
        { id: 'force', label: 'They arrive together; final speeds are equal' },
      ],
      why: 'Both lose the same mgΔh, so both finish with the same kinetic energy and speed. On the steeper ramp the force along the slope is larger and the path is shorter: that block arrives first.',
    },
    {
      id: 'freewheel',
      kind: 'examCard',
      context: `Petra and her bike, ${CYCLIST.m}${NB}kg together, freewheel down a ${CYCLIST.road}${NB}m road that drops ${CYCLIST.drop}${NB}m. She speeds up from ${fixed(CYCLIST.u, 1)} to ${MS(CYCLIST.v)}. Take g = 9.81 N kg⁻¹.`,
      parts: [
        {
          id: 'a',
          command: 'Calculate',
          text: 'the energy transferred to the surroundings.',
          marks: 2,
          kind: 'build',
          build: {
            equation: 'E = {m} × (9.81 × {h} − ½ × ({v}² − {u}²))',
            boxes: { m: 'mass', h: 'drop', v: 'fast', u: 'slow' },
            chips: [
              { id: 'mass', label: `${CYCLIST.m}${NB}kg` },
              { id: 'weightKg', label: `${fixed(CYCLIST.m * G, 0)}${NB}kg`, hint: 'That is the weight, in newtons. Put in the mass.' },
              { id: 'gain', label: MS(CYCLIST.v - CYCLIST.u), hint: 'That is the gain in speed. Square each speed first, then subtract.' },
              { id: 'drop', label: `${CYCLIST.drop}${NB}m` },
              { id: 'fast', label: MS(CYCLIST.v) },
              { id: 'slow', label: `${fixed(CYCLIST.u, 1)}${NB}m s⁻¹` },
              { id: 'road', label: `${CYCLIST.road}${NB}m`, hint: 'GPE uses the vertical drop, not the length of the road.' },
            ],
            result: { symbol: 'E', value: X.cyclist.heat / 1000, unit: 'kJ' },
          },
          why: `GPE lost ${KJ(cycEp)}, Ek gained ½ × ${CYCLIST.m} × (${CYCLIST.v}² − ${fixed(CYCLIST.u, 1)}²) = ${KJ(cycEp - cycHeat)}. The rest, ${KJ(X.cyclist.heat)}, went to the surroundings. One mark for each energy.`,
        },
        {
          id: 'b',
          command: 'Calculate',
          text: 'the average resistive force along the road.',
          marks: 2,
          kind: 'build',
          build: {
            equation: 'F = {E} ÷ {s}',
            boxes: { E: 'energy', s: 'road' },
            chips: [
              { id: 'energy', label: KJ(X.cyclist.heat) },
              { id: 'road', label: `${CYCLIST.road}${NB}m` },
              { id: 'height', label: `${CYCLIST.drop}${NB}m`, hint: `The resistive force acts along the road: divide by ${CYCLIST.road}${NB}m, not the drop.` },
              { id: 'gpe', label: KJ(X.cyclist.ep), hint: 'That is all the GPE she lost. Some of it became kinetic energy.' },
            ],
            result: { symbol: 'F', value: X.cyclist.force, unit: 'N' },
          },
          why: `Work against resistance = F × Δs, so F = ${KJ(X.cyclist.heat)} ÷ ${CYCLIST.road}${NB}m = ${N(X.cyclist.force)}.`,
        },
      ],
    },
  ],
  youCanNow: [
    'Track energy through a change in direction and height',
    'Link GPE lost to kinetic energy gained when only gravity does work',
    'Find the energy transferred by friction or air resistance',
    'Find an average resistive force from the energy it takes',
  ],
  recap: {
    fig: cliff({ landing: 'shown' }),
    text: 'C arrives first, but all three hit the water at 23.2 m s⁻¹. Same launch speed, same drop, same final speed.',
  },
  card: {
    formula: 'mgH = ΔEk + FΔs',
    idea: 'For a vertical drop H, count the change in kinetic energy and any work against constant friction F.',
  },
};
