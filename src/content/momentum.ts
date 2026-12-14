// Lesson "Momentum" — p = mv (WPH11 point 13), a vector with a sign, the change in momentum and the total momentum.
// The puzzle: two 0.80 kg trolleys hit a wall at 1.5 m s⁻¹. A bounces back at 1.0 m s⁻¹, B stops dead. Which has the
// larger |Δp|? A: its signed change is −2.00, B's −1.20 kg m s⁻¹. Towards the wall is positive.
// Every number below comes from src/physics; wrong options are named mistakes, recomputed by the test.
import { G } from '../physics/kinematics.ts';
import { momentum, momentumChange, totalMomentum } from '../physics/momentum.ts';
import { fixed, signed } from '../physics/format.ts';
import type { BodiesFig, Lesson, WallFig } from './types.ts';

const NB = '\u00A0';
const UNIT = `${NB}kg${NB}m${NB}s⁻¹`;
/** "1.20 kg m s⁻¹". */
export const kgms = (x: number, dp = 2): string => `${fixed(x, dp)}${UNIT}`;
/** "−0.80 kg m s⁻¹", "+0.80 kg m s⁻¹", and "0 kg m s⁻¹" for zero. */
export const sgn = (x: number, dp = 2): string => (Math.abs(x) < 1e-9 ? `0${UNIT}` : `${signed(x, dp)}${UNIT}`);
const ms = (x: number, dp = 1): string => `${fixed(x, dp)}${NB}m${NB}s⁻¹`;
// The story and the numbers of each question.
export const M = 0.8; // kg, each trolley (the lab trolley of "Force and acceleration")
export const U = 1.5; // m s⁻¹, towards the wall
export const BACK = 1.0; // m s⁻¹, A's speed after the bounce
export const CRICKET = { m: 0.16, v: 35 }; // kg, m s⁻¹
export const BOWLING = { m: 5.0, v: 1.2 }; // kg, m s⁻¹
export const C = { m: 1.2, v: -1.0 }; // trolley C heading at A
export const REBOUND = { m: 0.5, u: 1.4, back: 0.6 }; // kg, m s⁻¹ towards the wall, m s⁻¹ after the rebound (exam card)
/** Full context remains available when this exam card is used without its lesson sketch. */
export const REBOUND_WITH_SKETCH = 'The trolley returns along the same track. Use right as positive.';
export const TENNIS = { m: 0.058, u: 30, v: 22 }; // kg, m s⁻¹ in, m s⁻¹ out
export const DROP = { m: 0.5, t: 1.2 }; // kg, s
export const SKATERS = { a: { m: 70, v: 3.0 }, b: { m: 50, v: -4.0 } }; // east positive

const p0 = momentum(M, U);
const pBack = momentum(M, -BACK);
const dpA = momentumChange(M, U, -BACK);
const dpB = momentumChange(M, U, 0);
const vDrop = G * DROP.t;

/** Answers and named mistakes, used by the screens and re-checked by momentum.test.ts. */
export const ANSWERS = {
  first: { right: p0, mOverV: M / U, vOverM: U / M },
  back: { right: pBack, plus: -pBack, zero: 0, before: -p0 },
  stop: { right: dpB, reversed: -dpB, final: 0 },
  /** The puzzle: A's change in momentum. */
  bounce: { right: dpA, sizes: -(Math.abs(p0) - Math.abs(pBack)), reversed: -dpA, likeB: dpB },
  /** The explore slider at its ends: a dead stop and a bounce back at full speed. */
  explore: { stop: dpB, full: momentumChange(M, U, -U) },
  balls: { cricket: momentum(CRICKET.m, CRICKET.v), bowling: momentum(BOWLING.m, BOWLING.v) },
  headOn: { right: totalMomentum([{ m: M, v: U }, C]), sizes: Math.abs(p0) + Math.abs(momentum(C.m, C.v)), aOnly: p0 },
  rebound: {
    p0: momentum(REBOUND.m, REBOUND.u),
    pf: momentum(REBOUND.m, -REBOUND.back),
    right: momentumChange(REBOUND.m, REBOUND.u, -REBOUND.back),
    forgot: momentumChange(REBOUND.m, REBOUND.u, REBOUND.back),
  },
  tennis: {
    right: Math.abs(momentumChange(TENNIS.m, TENNIS.u, -TENNIS.v)),
    speeds: TENNIS.m * (TENNIS.u - TENNIS.v),
    before: momentum(TENNIS.m, TENNIS.u),
    after: momentum(TENNIS.m, TENNIS.v),
  },
  drop: { v: vDrop, right: momentum(DROP.m, vDrop), mt: DROP.m * DROP.t, weight: DROP.m * G, average: momentum(DROP.m, vDrop / 2) },
  skaters: {
    right: totalMomentum([SKATERS.a, SKATERS.b]),
    sizes: Math.abs(momentum(SKATERS.a.m, SKATERS.a.v)) + Math.abs(momentum(SKATERS.b.m, SKATERS.b.v)),
  },
};

const wall = (over: Partial<WallFig>): WallFig => ({ kind: 'wall', m: M, u: U, back: BACK, trolleys: ['A'], ...over });
const X = ANSWERS;

const balls: BodiesFig = {
  kind: 'bodies',
  header: 'right is +',
  bodies: [
    { id: 'cricket', look: 'cricket', ...CRICKET },
    { id: 'bowling', look: 'bowling', ...BOWLING },
  ],
  p: 'afterCheck',
};
const headOn: BodiesFig = {
  kind: 'bodies',
  header: 'A and C head at each other',
  shared: true,
  bodies: [
    { id: 'A', look: 'trolley', m: M, v: U },
    { id: 'C', look: 'trolley', ...C },
  ],
  p: 'afterCheck',
  total: 'afterCheck',
};


/** "+1.5 m s⁻¹", "−1.0 m s⁻¹": a velocity with its sign, as a chip. */
const vel = (x: number, dp = 1): string => (x === 0 ? `0${NB}m${NB}s⁻¹` : `${signed(x, dp)}${NB}m${NB}s⁻¹`);

export const momentumLesson: Lesson = {
  id: 'momentum',
  title: 'Momentum',
  spec: [13],
  minutes: 13,
  chapters: [
    { title: 'Spring or putty?', from: 'intro' },
    { title: 'The signed arrow', from: 'first-p' },
    { title: 'Stop or rebound?', from: 'change' },
  ],
  cast: ['Ravi'],
  story: [
    {
      id: 'intro',
      kind: 'intro',
      title: 'Momentum',
      body: `A and B each have a mass of ${fixed(M, 2)} kg. They hit the wall at ${ms(U)}. Watch the spring on A and the putty on B.`,
      fig: wall({ trolleys: ['A', 'B'], play: true }),
    },
    {
      id: 'hook',
      kind: 'predict',
      prompt: `A rebounds at ${ms(BACK)}. B stays at the wall. Which trolley has the greater change in momentum, in magnitude?`,
      fig: wall({ trolleys: ['A', 'B'], play: true }),
      options: [
        { id: 'A', label: 'A, the one that rebounds', correct: true },
        { id: 'B', label: 'B, the one that stops' },
        { id: 'same', label: 'Both the same' },
        { id: 'unsure', label: "I'm not sure" },
      ],
      after: "Let's find out",
    },
    {
      id: 'first-p',
      kind: 'choice',
      prompt: `Momentum is mass times velocity. Trolley A, ${fixed(M, 2)} kg, rolls towards the wall at ${ms(U)}. What is its momentum?`,
      fig: wall({ p: 'afterCheck' }),
      options: [
        { id: 'm-over-v', label: kgms(X.first.mOverV, 3), hint: 'That is m ÷ v. Momentum is mass times velocity.' },
        { id: 'right', label: kgms(X.first.right), correct: true },
        { id: 'newton', label: `${fixed(X.first.right, 2)}${NB}N`, hint: 'The newton is a unit of force. Momentum is in kg m s⁻¹.' },
        { id: 'v-over-m', label: kgms(X.first.vOverM), hint: 'That is v ÷ m. Multiply the mass by the velocity.' },
      ],
      why: `p = mv = ${fixed(M, 2)} kg × ${ms(U)} = ${kgms(p0)}, pointing towards the wall.`,
    },
    {
      id: 'p',
      kind: 'text',
      body: [
        'On the way in, A carries **1.20 kg m s⁻¹** towards the wall. That is its momentum: the mass of the trolley times its velocity.',
        'Turn A round without changing its speed. The mass stays positive. The arrow for p reverses because **momentum is a vector**.',
      ],
      card: { term: 'Momentum', text: 'p = mv. Give p the sign of v and use kg m s⁻¹.' },
    },
    {
      id: 'heavy-fast',
      kind: 'choice',
      prompt: `Both balls move right. Which has more momentum: a ${fixed(CRICKET.m, 2)} kg cricket ball at ${CRICKET.v} m s⁻¹ or a ${fixed(BOWLING.m, 1)} kg bowling ball at ${fixed(BOWLING.v, 1)} m s⁻¹?`,
      fig: balls,
      options: [
        { id: 'cricket', label: 'The cricket ball', hint: 'Fast, but very light. Multiply each mass by its speed.' },
        { id: 'right', label: 'The bowling ball', correct: true },
        { id: 'same', label: 'They have the same', hint: 'Close, but not equal. Multiply each mass by its speed.' },
      ],
      why: `Cricket ball: ${fixed(CRICKET.m, 2)} × ${CRICKET.v} = ${kgms(X.balls.cricket)}. Bowling ball: ${fixed(BOWLING.m, 1)} × ${fixed(BOWLING.v, 1)} = ${kgms(X.balls.bowling)}. Mass counts as much as speed.`,
    },
    {
      id: 'change',
      kind: 'text',
      fig: wall({ at: 'after' }),
      body: [
        'A is moving away in this frame. Rewind to the instant of greatest spring compression. A had stopped, so its momentum was zero.',
        'Then the spring expands. A moves away from the wall at **−1.0 m s⁻¹** if right is positive. Its momentum keeps falling, past zero.',
        'To find **Δp**, subtract the starting momentum from the final one. To work backwards, add Δp to the starting momentum.',
      ],
      card: { term: 'Change in momentum', text: 'Δp = mv − mu. Use u before the hit and v after.' },
    },
    {
      id: 'stop-build',
      kind: 'build',
      prompt: `Trolley B (${fixed(M, 2)} kg) hits the wall at ${ms(U)} and stops. Towards the wall is positive. Build its change in momentum.`,
      fig: wall({ trolleys: ['B'], at: 'after', ledger: 'afterCheck' }),
      choose: {
        prompt: 'Final momentum minus initial momentum. Which equation is that?',
        options: [
          { id: 'right', label: 'Δp = m(v − u)', correct: true },
          { id: 'flipped', label: 'Δp = m(u − v)', hint: 'That is initial minus final. A change is final minus initial.' },
          { id: 'final', label: 'Δp = mv', hint: 'That is only the final momentum. The change compares it with the start.' },
        ],
      },
      equation: 'Δp = {m} × ({v} − {u})',
      boxes: { m: 'mass', v: 'final', u: 'initial' },
      chips: [
        { id: 'mass', label: `${fixed(M, 2)}${NB}kg` },
        { id: 'final', label: vel(0) },
        { id: 'initial', label: vel(U) },
        { id: 'wrongway', label: vel(-U), hint: 'B rolled towards the wall, the positive way: u = +1.5.' },
        { id: 'p', label: kgms(p0), hint: 'That is a momentum. The equation multiplies the mass by the velocities itself.' },
        { id: 'both', label: `${fixed(2 * M, 2)}${NB}kg`, hint: 'That is both trolleys together. Only B is in this sum.' },
      ],
      result: { symbol: 'Δp', value: dpB, unit: 'kg m s⁻¹' },
      why: `B stops, so its final momentum is zero. Δp = ${fixed(M, 2)} × (0 − (+${fixed(U, 1)})) = ${sgn(dpB)}. The change points away from the wall even though B never moves backwards.`,
    },
    {
      id: 'total',
      kind: 'text',
      fig: { kind: 'bodies', header: 'right is +', shared: true, bodies: headOn.bodies },
      body: [
        'Which way would you draw one arrow for both trolleys? Choose **right as positive** for both of them.',
        'A contributes a positive momentum and C a negative one. Add these signed values. Each mass travels at its own velocity.',
      ],
      card: { term: 'Total momentum', text: 'For two bodies, Σp = m₁v₁ + m₂v₂.' },
    },
    {
      id: 'head-on',
      kind: 'build',
      prompt: `Trolley A (${fixed(M, 2)} kg) rolls right at ${ms(U)}. Trolley C (${fixed(C.m, 2)} kg) rolls left at ${ms(-C.v)}. Right is positive. Build their total momentum.`,
      fig: headOn,
      equation: 'Σp = {m₁} × {u₁} + {m₂} × {u₂}',
      boxes: { 'm₁': 'mA', 'u₁': 'uA', 'm₂': 'mC', 'u₂': 'uC' },
      chips: [
        { id: 'mA', label: `${fixed(M, 2)}${NB}kg` },
        { id: 'uA', label: vel(U) },
        { id: 'mC', label: `${fixed(C.m, 2)}${NB}kg` },
        { id: 'uC', label: vel(C.v) },
        { id: 'plusC', label: vel(-C.v), hint: 'C rolls left, the negative way: its velocity is −1.0.' },
        { id: 'total', label: `${fixed(M + C.m, 2)}${NB}kg`, hint: 'That is both trolleys together. Each momentum uses its own mass.' },
      ],
      result: { symbol: 'Σp', value: X.headOn.right, unit: 'kg m s⁻¹' },
      why: `A: +${fixed(p0, 2)}. C: ${fixed(C.m, 2)} × (${signed(C.v, 1)}) = ${signed(momentum(C.m, C.v), 2)}. They cancel: two moving trolleys, zero total. More on that next lesson.`,
    },
    {
      id: 'bounce',
      kind: 'explore',
      instruction: 'Start with a stop. Increase the rebound speed to 1.5 m s⁻¹. Compare the lengths of the Δp arrows.',
      fig: wall({ p: 'shown', ledger: 'shown', play: true }),
      slider: { min: 0, max: U, step: 0.1, tick: 0.5, label: 'Bounce speed', unit: 'm s⁻¹', symbol: 'v', dp: 1, start: 0 },
      question: {
        prompt: 'Which setting changes A’s momentum the most?',
        options: [
          { id: 'stop', label: 'Stopping dead', hint: 'Set the slider to 0, then to 1.5, and compare Δp.' },
          { id: 'right', label: 'Bouncing back as fast as it came', correct: true },
          { id: 'same', label: 'They all change it the same', hint: 'Watch the Δp arrow as you drag: its length changes.' },
        ],
        right: `A full bounce gives Δp = ${sgn(X.explore.full)}. Its magnitude is twice that of a stop (${kgms(Math.abs(X.explore.stop))}).`,
      },
    },
    {
      id: 'hook-again',
      kind: 'estimate',
      revisitOf: 'hook',
      prompt: `Back to the puzzle. A hits at ${ms(U)} and rebounds at ${ms(BACK)}. Towards the wall is positive. Set A’s signed Δp.`,
      fig: wall({ at: 'after' }),
      after: wall({ at: 'after', ledger: 'shown' }),
      scale: { min: -3, max: 1, step: 0.1, tick: 1, unit: 'kg m s⁻¹', symbol: 'Δp', dp: 1, label: "Change in A's momentum" },
      answer: dpA,
      tolerance: 0.2,
      why: `The wall stops A, then pushes it back. Δp = (${signed(pBack, 2)}) − (+${fixed(p0, 2)}) = ${sgn(dpA)}. Compare magnitudes: ${fixed(Math.abs(dpA), 2)} for A, ${fixed(Math.abs(dpB), 2)} for B.`,
    },
    {
      id: 'dropped-sign',
      kind: 'spotError',
      prompt: `A (${fixed(M, 2)} kg) hits the wall at ${ms(U)} and rebounds at ${ms(BACK)}. Where does Ravi first go wrong?`,
      lines: [
        { id: 'u', text: `Towards the wall is +, so u = ${vel(U)}.`, hint: 'A rolled towards the wall: that line is right.' },
        { id: 'v', text: `After the bounce, v = ${vel(BACK)}.`, wrong: true, fix: `A moves away from the wall: v = ${vel(-BACK)}.` },
        { id: 'calc', text: `Δp = ${fixed(M, 2)} × (${fixed(BACK, 1)} − ${fixed(U, 1)}) = ${sgn(X.bounce.sizes)}`, hint: 'This follows from the line above. Check the number put in for v.' },
        { id: 'end', text: `So A's momentum changes by ${sgn(X.bounce.sizes)}.`, hint: 'This only repeats the line above. Look further up for the slip.' },
      ],
      why: `A reverses, so the two momenta have opposite signs. Δp = (${signed(pBack, 2)}) − (+${fixed(p0, 2)}) = ${sgn(dpA)}. A change of ${sgn(X.bounce.sizes)} would leave A moving towards the wall.`,
    },
  ],
  skillCheck: [
    {
      id: 'skaters',
      kind: 'build',
      prompt: `A ${SKATERS.a.m} kg skater glides east at ${fixed(SKATERS.a.v, 1)} m s⁻¹. A ${SKATERS.b.m} kg skater glides west at ${fixed(-SKATERS.b.v, 1)} m s⁻¹. East is positive. Build their total momentum.`,
      equation: 'Σp = {m₁} × {u₁} + {m₂} × {u₂}',
      boxes: { 'm₁': 'mA', 'u₁': 'uA', 'm₂': 'mB', 'u₂': 'uB' },
      chips: [
        { id: 'mA', label: `${SKATERS.a.m}${NB}kg` },
        { id: 'uA', label: vel(SKATERS.a.v) },
        { id: 'mB', label: `${SKATERS.b.m}${NB}kg` },
        { id: 'uB', label: vel(SKATERS.b.v) },
        { id: 'plusB', label: vel(-SKATERS.b.v), hint: 'The second skater glides west, the negative way: −4.0.' },
        { id: 'total', label: `${SKATERS.a.m + SKATERS.b.m}${NB}kg`, hint: 'That is both skaters together. Each momentum uses its own mass.' },
      ],
      result: { symbol: 'Σp', value: X.skaters.right, unit: 'kg m s⁻¹' },
      why: `East +: ${SKATERS.a.m} × ${fixed(SKATERS.a.v, 1)} + ${SKATERS.b.m} × (${signed(SKATERS.b.v, 1)}) = ${momentum(SKATERS.a.m, SKATERS.a.v)} − ${-momentum(SKATERS.b.m, SKATERS.b.v)} = +${fixed(X.skaters.right, 0)} kg m s⁻¹, east.`,
    },
    {
      id: 'drop-error',
      kind: 'spotError',
      prompt: `A ${fixed(DROP.m, 2)} kg ball falls from rest for ${fixed(DROP.t, 1)} s. Ignore air resistance. Take down as positive. Which line is wrong?`,
      lines: [
        { id: 'data', text: `u = 0, a = ${G} m s⁻², t = ${fixed(DROP.t, 1)} s, m = ${fixed(DROP.m, 2)} kg`, hint: 'That line only copies the data.' },
        { id: 'v', text: `v = u + at = 0 + ${G} × ${fixed(DROP.t, 1)} = ${ms(X.drop.v, 3)}`, hint: 'This is the velocity after 1.2 s. Which quantity goes with mass to give momentum?' },
        { id: 'p', text: `p = m × t = ${fixed(DROP.m, 2)} × ${fixed(DROP.t, 1)} = ${kgms(X.drop.mt)}`, wrong: true, fix: `p = m × v = ${fixed(DROP.m, 2)} × ${fixed(X.drop.v, 3)} ≈ ${kgms(X.drop.right)}` },
      ],
      why: `Mass times time gives kg s, not kg m s⁻¹. Multiply by the unrounded velocity, ${ms(X.drop.v, 3)}, to get p ≈ ${kgms(X.drop.right)} downwards.`,
    },
    {
      id: 'tennis',
      kind: 'choice',
      prompt: `A ${fixed(TENNIS.m, 3)} kg tennis ball hits a wall at ${TENNIS.u} m s⁻¹ and rebounds at ${TENNIS.v} m s⁻¹. What is the change in its momentum?`,
      options: [
        { id: 'speeds', label: `${kgms(X.tennis.speeds, 3)} away from the wall` },
        { id: 'before', label: `${kgms(X.tennis.before)} away from the wall` },
        { id: 'right', label: `${kgms(X.tennis.right)} away from the wall`, correct: true },
        { id: 'toward', label: `${kgms(X.tennis.right)} towards the wall` },
      ],
      why: `Take towards the wall as positive. Δp = ${fixed(TENNIS.m, 3)} × (−${TENNIS.v} − ${TENNIS.u}) = ${sgn(-X.tennis.right, 3)}. That’s about ${kgms(X.tennis.right)} away from the wall.`,
    },
    {
      id: 'rebound',
      kind: 'examCard',
      context: `A ${fixed(REBOUND.m * 1000, 0)} g trolley rolls towards a wall at ${ms(REBOUND.u)} and rebounds at ${ms(REBOUND.back)}. Towards the wall is positive.`,
      parts: [
        {
          id: 'a',
          command: 'Calculate',
          text: "the change in the trolley's momentum.",
          marks: 2,
          kind: 'build',
          build: {
            equation: 'Δp = {m} × ({v} − {u})',
            boxes: { m: 'mass', v: 'final', u: 'initial' },
            chips: [
              { id: 'mass', label: `${fixed(REBOUND.m, 2)}${NB}kg` },
              { id: 'final', label: vel(-REBOUND.back) },
              { id: 'initial', label: vel(REBOUND.u) },
              { id: 'plus', label: vel(REBOUND.back), hint: 'It rebounds, so it moves the negative way: −0.6.' },
              { id: 'minus', label: vel(-REBOUND.u), hint: 'It starts towards the wall, the positive way: +1.4.' },
              { id: 'grams', label: `${fixed(REBOUND.m * 1000, 0)}${NB}kg`, hint: 'That is the number of grams. 500 g is 0.50 kg.' },
            ],
            result: { symbol: 'Δp', value: X.rebound.right, unit: 'kg m s⁻¹' },
          },
          why: `The trolley rebounds, so its final velocity is negative. Δp = ${fixed(REBOUND.m, 2)} × (−${fixed(REBOUND.back, 1)} − ${fixed(REBOUND.u, 1)}) = ${sgn(X.rebound.right)}.`,
        },
        {
          id: 'b',
          command: 'Explain',
          text: 'why |Δp| exceeds the initial momentum magnitude. Start with the incoming trolley.',
          marks: 2,
          kind: 'order',
          steps: [
            { id: 'before', text: `Before, p = +${fixed(X.rebound.p0, 2)} ${UNIT.trim()}.` },
            { id: 'after', text: `After, it moves the other way: p = ${signed(X.rebound.pf, 2)} ${UNIT.trim()}.` },
            { id: 'diff', text: `Δp = final − initial = ${signed(X.rebound.pf, 2)} − (+${fixed(X.rebound.p0, 2)}).` },
            { id: 'big', text: `The size, ${fixed(Math.abs(X.rebound.right), 2)}, is more than ${fixed(X.rebound.p0, 2)}: the momentum reversed.` },
          ],
          why: 'The wall first stops the trolley (−0.70) and then pushes it back (a further −0.30), so the change is the sum of both.',
        },
      ],
    },
  ],
  youCanNow: [
    'Draw momentum in the direction of motion',
    'Read a negative velocity after a rebound',
    'Recover a final velocity from a change in momentum',
    'Add signed momenta for bodies moving opposite ways',
  ],
  recap: {
    fig: wall({ trolleys: ['A', 'B'], at: 'after', ledger: 'shown' }),
    text: `B stops: Δp = ${sgn(dpB)}. A reverses: Δp = ${sgn(dpA)}. A has the larger change.`,
  },
  card: {
    formula: 'p = mv',
    idea: 'Reversing direction takes the momentum past zero. For the same incoming trolley, a rebound changes p by more than a stop.',
  },
};
