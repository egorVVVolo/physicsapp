// Lesson "Falling through air" — drag and terminal velocity, WPH11 point 9 (with ΣF = ma from "Force and acceleration").
// The puzzle: one paper cake case falls at a steady 1.20 m s⁻¹. Four stacked cases (four times the weight, same shape)?
// Twice as fast, 2.40 m s⁻¹: four times the weight needs four times the drag, and drag grows as the square of the speed.
// Every number below comes from src/physics; wrong options are named mistakes, recomputed by the test.
import { dragLoad } from './forces-studies.ts';
import { G } from '../physics/kinematics.ts';
import { acceleration, weight } from '../physics/dynamics.ts';
import { dragForce, dragConstantFor, fallFromRest, peakDragRatio, skydive, skydiveSamples, terminalVelocity, type Skydive } from '../physics/drag.ts';
import { fixed } from '../physics/format.ts';
import type { FallFig, FallVtFig, Lesson, PlotFig } from './types.ts';

const NB = '\u00A0';
/** "2.40 m s⁻¹". */
export const ms = (x: number, dp = 2): string => `${fixed(x, dp)}${NB}m${NB}s⁻¹`;
/** "39.2 m s⁻²". */
export const ms2 = (x: number, dp = 1): string => `${fixed(x, dp)}${NB}m${NB}s⁻²`;
/** "687 N". */
export const n = (x: number, dp = 0): string => `${fixed(x, dp)}${NB}N`;

// The story and the numbers of each question.
export const CASE_VT = 1.2; // m s⁻¹, one paper cake case
export const STACK = 4; // cases stacked inside each other
export const SKY = { m: 70, vt: 50, tEnd: 30 }; // kg, m s⁻¹ before the parachute, s on the graph
export const CHUTE = { vt: 6, open: 15, inflate: 4 }; // m s⁻¹ under the canopy, s when it starts to open, s to open fully
export const SHUTTLE = { m: 0.005, v: 3.0, drag: 0.02 }; // kg, m s⁻¹, N
export const CYCLIST = { v: 8.0, drag: 30, push: 120 }; // m s⁻¹, N, N
export const TUCK = { vt: 60, open: 15, inflate: 4 }; // m s⁻¹ after she tucks in, s when she starts to, s to finish

const sd: Skydive = { vt1: SKY.vt, vt2: CHUTE.vt, open: CHUTE.open, inflate: CHUTE.inflate };
const gainInOneSecond = (t: number) => fixed(skydive(t + 1, sd).v - skydive(t, sd).v, 1);
const photoGap = (t: number) => fixed(skydive(t + 0.5, sd).s - skydive(t, sd).s, 0);
const W = weight(SKY.m);
const kCase = dragConstantFor(1, CASE_VT); // per kilogram of one case: only the ratio of weights matters
const stackVt = terminalVelocity(STACK, kCase);
const peak = Math.round(peakDragRatio(sd) * 10) / 10; // the drag at its biggest, as a multiple of W, to 0.1 (given)
const tPeak = skydiveSamples(sd, CHUTE.open + CHUTE.inflate, 0.01).reduce((best, r) => (r.dOverW > best.dOverW ? r : best)).t;
const shuttleW = weight(SHUTTLE.m);
const kSky = dragConstantFor(SKY.m, SKY.vt); // N s² m⁻²: the drag constant of her falling shape, D = kv²
const chuteD = peak * W;

/** Answers and named mistakes, used by the screens and re-checked by falling-through-air.test.ts. */
export const ANSWERS = {
  weight: W,
  stack: { right: stackVt, linear: STACK * CASE_VT, same: CASE_VT, slower: CASE_VT / 2 },
  startA: fallFromRest(0, SKY.vt).a,
  /** The speed at 15 s, when the graph is almost flat. */
  at15: fallFromRest(CHUTE.open, SKY.vt).v,
  // ΣF = D − W = (r − 1)W, so a = (r − 1)g
  peak: { ratio: peak, t: tPeak, drag: chuteD, right: (peak - 1) * G, dragOnly: peak * G, added: (peak + 1) * G },
  shuttle: {
    right: acceleration(shuttleW - SHUTTLE.drag, SHUTTLE.m),
    dragOnly: acceleration(SHUTTLE.drag, SHUTTLE.m),
    added: acceleration(shuttleW + SHUTTLE.drag, SHUTTLE.m),
  },
  cyclist: { right: CYCLIST.v * Math.sqrt(CYCLIST.push / CYCLIST.drag), linear: CYCLIST.v * (CYCLIST.push / CYCLIST.drag), same: CYCLIST.v, inverse: CYCLIST.v / Math.sqrt(CYCLIST.push / CYCLIST.drag) },
  /** The terminal velocity built from m, g and k (D = kv² = W). */
  vt: { right: terminalVelocity(SKY.m, kSky), k: kSky, weightAsM: W },
};

const cases = (over: Partial<FallFig>): FallFig => ({ kind: 'fall', body: { cases: [1] }, vt: CASE_VT, tEnd: 1.2, at: 'end', ...over });
const both = (over: Partial<FallFig>): FallFig => cases({ body: { cases: [1, STACK] }, ...over });
const diver = (over: Partial<FallFig>): FallFig => ({ kind: 'fall', body: { skydiver: { m: SKY.m } }, vt: SKY.vt, tEnd: SKY.tEnd, graph: true, forces: true, ...over });
const chute = (over: Partial<FallFig>): FallFig => diver({ body: { skydiver: { m: SKY.m, chute: CHUTE } }, ...over });
// Both prompts use the same instant. No graph or future terminal line until the graph choice.
const opening = chute({ at: CHUTE.open + 0.5, graph: undefined, forces: undefined });
// Freeze the model when the display reads 30.00 m/s; both comparison speeds are attainable before the opening.
const compareAt = 3.533;
const comparisonSpeed = Math.round(fallFromRest(compareAt, SKY.vt).v);

/** The v–t graphs of the parachute question and of the tucking-in question: one right, two named mistakes, on the same axes. */
const chuteGraph = (curve: FallVtFig['curve']): FallVtFig => ({ kind: 'fallVt', header: `skydiver, parachute opens at ${CHUTE.open} s`, curve, vt: SKY.vt, chute: CHUTE, tEnd: SKY.tEnd });
const tuckGraph = (curve: FallVtFig['curve']): FallVtFig => ({ kind: 'fallVt', header: `skydiver tucks in at ${TUCK.open} s`, curve, vt: SKY.vt, chute: TUCK, tEnd: SKY.tEnd });

const X = ANSWERS;
const kText = `${fixed(kSky, 5)}${NB}N${NB}s²${NB}m⁻²`;

const cyclistK = CYCLIST.drag / CYCLIST.v ** 2;
// Only the calibration range is shown. Reaching the new force requires extrapolation.
const cyclistCalibration: PlotFig = {
  kind: 'plot', header: 'Air drag ∝ speed²',
  x: { label: 'Speed / m s⁻¹', max: CYCLIST.v, tick: 2 },
  y: { label: 'Drag / N', max: CYCLIST.drag, tick: 10 },
  points: Array.from({ length: 17 }, (_, i) => {
    const x = CYCLIST.v * i / 16;
    return { x, y: dragForce(cyclistK, x) };
  }),
  description: `Drag increases with the square of speed, from zero at rest to ${CYCLIST.drag} N at ${CYCLIST.v} m/s.`,
};

export const fallingThroughAir: Lesson = {
  id: 'terminal-velocity',
  title: 'Falling through air',
  spec: [9],
  minutes: 12,
  // Pre-lab v2 saves had no revision. Keep their exact next question, check and completion.
  progressRevision: 1,
  resumeFrom: { revision: undefined, indices: [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 21] },
  chapters: [
    { title: 'One case or four?', from: 'intro' },
    { title: 'Read the fall', from: 'start-a' },
    { title: 'Change the load', from: 'square' },
  ],
  cast: ['Ines'],
  story: [
    {
      id: 'intro',
      kind: 'intro',
      title: 'Falling through air',
      body: `A single paper case settles into a steady fall at ${ms(CASE_VT)}. Watch the two force arrows as it drops.`,
      fig: cases({ forces: true, speeds: 'shown', play: true }),
    },
    {
      id: 'hook',
      kind: 'predict',
      prompt: `Nest ${STACK} cases. Same shape, ${STACK} times the weight. How fast will they fall compared with one case once the speed settles?`,
      fig: both({ speeds: 'unknown' }),
      options: [
        { id: 'same', label: 'The same speed' },
        { id: 'twice', label: 'Twice as fast', correct: true },
        { id: 'four', label: `${STACK} times as fast` },
        { id: 'slower', label: 'Slower' },
        { id: 'unsure', label: "I'm not sure" },
      ],
      after: 'Follow a skydiver',
    },
    {
      id: 'start-a',
      kind: 'choice',
      prompt: `Ines (${SKY.m} kg) starts at rest relative to still air. Neglect upthrust. Find her acceleration at release.`,
      fig: diver({}),
      options: [
        { id: 'zero', label: ms2(0, 2), hint: 'Her speed is zero, but her weight already acts. v = 0 does not mean a = 0.' },
        { id: 'right', label: ms2(X.startA, 2), correct: true },
        { id: 'less', label: `Less than ${ms2(G, 2)}, because of the air`, hint: 'Drag needs motion relative to the air. At release there is none.' },
      ],
      why: `There is no drag at release. With upthrust neglected, ΣF = W and a = W ÷ m = g = ${ms2(X.startA, 2)} downwards.`,
    },
    {
      id: 'drag',
      kind: 'text',
      fig: diver({ at: 'end', tEnd: 5, play: true, graph: undefined, speeds: 'shown' }),
      body: [
        'At first the weight arrow stands alone. Ines speeds up and pushes air aside. The air pushes back: **drag**, D.',
        'Compare the arrow lengths. As D catches up to W, the net force W − D shrinks. Ines gains less speed each second.',
      ],
      card: { term: 'Drag', text: 'A force that opposes motion relative to a fluid. Drag grows with relative speed.' },
    },
    {
      id: 'speeding',
      kind: 'explore',
      instruction: 'Slide to 15 s. Watch the slope as drag grows. Down is positive.',
      fig: diver({ tEnd: CHUTE.open }),
      slider: { min: 0, max: CHUTE.open, step: 0.5, tick: 5, label: 'Time since she jumped', unit: 's', symbol: 't', dp: 1 },
      question: {
        prompt: 'When does Ines gain more speed in one second?',
        options: [
          { id: 'bigger', label: 'From 14 to 15 s', hint: 'The curve is higher here. Is it also steeper?' },
          { id: 'smaller', label: 'From 0 to 1 s', correct: true },
          { id: 'same', label: 'The gains are equal', hint: 'Weight stays fixed, but what happens to the upward drag?' },
        ],
        right: `She gains ${gainInOneSecond(0)} m/s at first, then just ${gainInOneSecond(14)} m/s from 14 to 15 s. Drag nearly balances weight.`,
      },
    },
    {
      id: 'why-steady',
      kind: 'order',
      prompt: `By ${CHUTE.open} s her speed is near ${ms(SKY.vt, 0)}. Why does the graph flatten? Put the reasoning in order.`,
      fig: diver({ at: CHUTE.open }),
      steps: [
        { id: 'faster', text: 'She speeds up, so the air pushes back harder: the drag D grows.' },
        { id: 'shrinks', text: 'Her weight stays the same, so the resultant W − D gets smaller.' },
        { id: 'a', text: 'A smaller resultant means a smaller acceleration: the graph flattens.' },
        { id: 'equal', text: `At ${ms(SKY.vt, 0)} the drag would equal her weight, ${n(W, 1)}: ΣF = 0.` },
        { id: 'steady', text: 'With no resultant, her speed stays steady.' },
      ],
      hint: 'Start with the drag growing, then follow what that does to the resultant.',
      why: `At ${CHUTE.open} s she is still speeding up slightly. At a steady ${ms(SKY.vt, 0)}, drag and weight would each be ${n(W, 1)}. Both forces act, but they balance.`,
    },
    {
      id: 'terminal',
      kind: 'text',
      fig: diver({ at: CHUTE.open }),
      body: [
        'The gap between W and D closes. At balance the acceleration is zero. The steady speed approached in this position is the magnitude of the **terminal velocity**.',
        `For Ines it is ${ms(SKY.vt, 0)} downwards, about ${fixed(SKY.vt * 3.6, 0)} km/h. A heavier body of the same size and shape needs more drag to balance its weight.`,
      ],
      card: { term: 'Terminal velocity', text: 'With upthrust neglected, a falling body’s steady speed when drag balances weight.' },
    },
    {
      id: 'chute',
      kind: 'text',
      body: [`At ${CHUTE.open} s the parachute starts to open. This frame is half a second later. More fabric meets the air. Would the velocity graph go up or down?`],
      fig: opening,
    },
    {
      id: 'chute-graph',
      kind: 'graphPick',
      prompt: `Take down as positive. The parachute starts to open at ${CHUTE.open} s, near ${ms(SKY.vt, 0)}. Which v–t graph shows the whole fall?`,
      scene: opening,
      graphs: [
        { id: 'A', fig: chuteGraph('straight'), hint: 'Can the initial slope stay constant as drag grows?' },
        { id: 'B', fig: chuteGraph('model'), correct: true },
        { id: 'C', fig: chuteGraph('stop'), hint: 'At v = 0, would Ines still be falling?' },
      ],
      why: `Ines slows but keeps falling. Growing drag flattens the graph near ${ms(SKY.vt, 0)}. As the canopy opens, drag exceeds weight. The curve falls towards ${ms(CHUTE.vt, 1)} but stays above zero.`,
    },
    {
      id: 'opening-run', kind: 'explore',
      instruction: 'Open the canopy. Look at 15, 15.5 and 16 s. Down is positive.',
      fig: chute({ at: CHUTE.open, tEnd: 20 }),
      slider: { min: CHUTE.open, max: 20, step: 0.5, tick: 1, start: CHUTE.open, label: 'Time during parachute opening', unit: 's', symbol: 't', dp: 1 },
      question: {
        prompt: 'Photos at 15, 15.5 and 16 s. What changes?',
        options: [
          { id: 'down-down', label: 'Lower, with wider gaps', hint: 'Wider gaps would mean more speed. Which way does the trace slope?' },
          { id: 'down-up', label: 'Lower, with smaller gaps', correct: true },
          { id: 'up-up', label: 'Higher, with wider gaps', hint: 'The trace slopes down. Does it ever cross zero?' },
        ],
        right: `She drops about ${photoGap(CHUTE.open)} m, then ${photoGap(CHUTE.open + 0.5)} m. The curve slopes down but stays above zero.`,
      },
    },
    {
      id: 'chute-dir',
      kind: 'choice',
      prompt: `Ines slows from nearly ${ms(SKY.vt, 0)} towards ${ms(CHUTE.vt, 1)}. Which way is the resultant while she slows, and what is it in steady fall?`,
      fig: chute({ at: 'end', forces: undefined }),
      options: [
        { id: 'down', label: 'Down while slowing; zero once steady', hint: 'Sketch two downward velocity arrows. Which arrow do you add to the first to get the shorter one?' },
        { id: 'right', label: 'Up while slowing; zero once steady', correct: true },
        { id: 'zero', label: 'Zero throughout', hint: 'Compare two instants during the slowdown. Is her velocity the same at both?' },
        { id: 'up-moving', label: 'Up throughout', hint: 'Drag still acts upwards once she falls steadily. Does it still exceed her weight?' },
      ],
      why: `While she slows, her downward velocity shrinks: drag exceeds her weight and the resultant points up. At a steady ${ms(CHUTE.vt, 1)}, drag balances weight. The resultant is zero, not the weight.`,
    },
    {
      id: 'peak',
      kind: 'build',
      prompt: `As the parachute opens, take drag as ${fixed(peak, 1)} times her weight (${n(X.peak.drag, 1)} of drag). Find her acceleration, taking up as positive.`,
      fig: chute({ at: tPeak }),
      equation: 'a = ({D} − {W}) ÷ {m}',
      boxes: { D: 'drag', W: 'weight', m: 'mass' },
      chips: [
        { id: 'drag', label: n(X.peak.drag, 1) },
        { id: 'weight', label: n(W, 1) },
        { id: 'mass', label: `${SKY.m}${NB}kg` },
        { id: 'sum', label: n(X.peak.drag + W, 1), hint: 'W points down and D up: take W away, do not add it.' },
        { id: 'free', label: `${fixed(W, 1)}${NB}kg`, hint: 'That is the weight in newtons, not a mass. The mass is 70 kg.' },
      ],
      result: { symbol: 'a', value: X.peak.right, unit: 'm s⁻²' },
      why: `ΣF = D − W = ${fixed(peak, 1)}W − W = ${fixed(peak - 1, 1)}W upward. So a = ${fixed(peak - 1, 1)}g = ${ms2(X.peak.right, 2)} ≈ ${ms2(X.peak.right)} upward.`,
    },
    {
      id: 'square',
      kind: 'text',
      body: [`Keep the same posture so k stays fixed. At ${ms(comparisonSpeed / 3, 0)} and ${ms(comparisonSpeed, 0)}, speeds differ by a factor of three. In the model **D = kv²**, that makes the drag ratio **3² = 9**.`, `What if we change the canopy instead? Doubling k doubles drag at the same speed. At terminal speed the new drag must still match the load’s weight.`],
      fig: diver({ at: compareAt, graph: undefined, speeds: 'shown' }),
    },
    {
      id: 'vt-build',
      kind: 'build',
      prompt: `Before the parachute opens, k = ${kText}. Find Ines’s terminal velocity for this posture.`,
      fig: diver({ at: CHUTE.open, graph: undefined }),
      choose: {
        prompt: 'D = kv² and W = mg. At terminal velocity D = W. Which equation gives v?',
        options: [
          { id: 'right', label: 'v = √(mg ÷ k)', correct: true },
          { id: 'square', label: 'v = mg ÷ k', hint: 'That is v². Drag goes as v², so take the square root.' },
          { id: 'flipped', label: 'v = √(k ÷ mg)', hint: 'Upside down: kv² = mg gives v² = mg ÷ k.' },
        ],
      },
      equation: 'v = √({m} × {g} ÷ {k})',
      boxes: { m: 'mass', g: 'field', k: 'k' },
      chips: [
        { id: 'mass', label: `${SKY.m}${NB}kg` },
        { id: 'field', label: `${G}${NB}N${NB}kg⁻¹` },
        { id: 'k', label: kText },
        { id: 'weight', label: n(W, 1), hint: 'That is the weight. The equation multiplies the mass by g itself.' },
        { id: 'weightKg', label: `${fixed(W, 1)}${NB}kg`, hint: `${fixed(W, 1)} is her weight, in newtons. Her mass is ${SKY.m} kg.` },
        { id: 'tenfold', label: `${fixed(kSky * 10, 4)}${NB}N${NB}s²${NB}m⁻²`, hint: `Check the decimal point: k is ${fixed(kSky, 5)}, not ${fixed(kSky * 10, 4)}.` },
      ],
      result: { symbol: 'v', value: X.vt.right, unit: 'm s⁻¹' },
      why: `At terminal velocity D = W. So v² = mg ÷ k = ${fixed(W, 1)} ÷ ${fixed(kSky, 5)} = ${fixed(X.vt.right ** 2, 0)} m² s⁻². Take the square root: v = ${ms(X.vt.right, 1)} downwards.`,
    },
    {
      id: 'hook-again',
      kind: 'estimate',
      revisitOf: 'hook',
      prompt: `One paper case settles at ${ms(CASE_VT)}. Nest ${STACK} without changing k. Set the new terminal speed.`,
      fig: both({ speeds: 'unknown' }),
      after: both({ speeds: 'shown' }),
      scale: { min: 0, max: 6, step: 0.1, tick: 1, unit: 'm s⁻¹', symbol: 'v', dp: 1, label: 'Terminal velocity of the stack' },
      answer: X.stack.right,
      tolerance: 0.2,
      why: `The stack needs ${STACK} times the drag. Drag goes as v², and 2² = ${STACK}, so twice the speed: ${ms(X.stack.right)}.`,
    },
    dragLoad,
  ],
  skillCheck: [
    {
      id: 'cyclist',
      kind: 'build',
      prompt: `A cyclist rides on the flat in still air. Only drag opposes her ${n(CYCLIST.push)} driving force. Find her top speed.`,
      fig: cyclistCalibration,
      equation: 'v = {v₀} × √({F} ÷ {D₀})',
      boxes: { 'v₀': 'v0', F: 'push', 'D₀': 'd0' },
      chips: [
        { id: 'v0', label: ms(CYCLIST.v, 1) },
        { id: 'push', label: n(CYCLIST.push) },
        { id: 'd0', label: n(CYCLIST.drag) },
        { id: 'diff', label: n(CYCLIST.push - CYCLIST.drag), hint: 'At top speed drag equals the whole push, not the difference.' },
        { id: 'linear', label: ms(X.cyclist.linear, 1), hint: 'That treats drag as growing in step with speed. It grows as v².' },
      ],
      result: { symbol: 'v', value: X.cyclist.right, unit: 'm s⁻¹' },
      why: `Drag goes as v², and ${CYCLIST.push} N is ${CYCLIST.push / CYCLIST.drag} times ${n(CYCLIST.drag)}, so v is √${CYCLIST.push / CYCLIST.drag} = ${fixed(Math.sqrt(CYCLIST.push / CYCLIST.drag), 0)} times bigger: ${ms(X.cyclist.right, 1)}.`,
    },
    {
      id: 'tuck',
      kind: 'graphPick',
      prompt: `Ines falls at nearly ${ms(SKY.vt, 0)}. At ${TUCK.open} s she tucks into a ball: same weight, less area facing the air. With down positive, which v–t graph fits?`,
      graphs: [
        { id: 'A', fig: tuckGraph('flat'), hint: 'A flat line means no resultant. But less drag leaves her weight unbalanced.' },
        { id: 'B', fig: tuckGraph('stop'), hint: 'Slowing needs drag bigger than her weight. Tucking in makes the drag smaller.' },
        { id: 'C', fig: tuckGraph('model'), correct: true },
      ],
      why: 'At the same speed, tucking in reduces drag. Weight now exceeds drag, so she accelerates downwards and approaches a higher terminal velocity.',
    },
    {
      id: 'down',
      kind: 'choice',
      prompt: 'A ball is thrown straight down from a tall tower, faster than its terminal velocity. What happens to its speed as it falls?',
      options: [
        { id: 'up', label: 'It keeps increasing' },
        { id: 'same', label: 'It stays the same' },
        { id: 'right', label: 'It decreases towards terminal speed', correct: true },
        { id: 'zero', label: 'It decreases until the ball stops' },
      ],
      why: 'Above terminal speed, drag exceeds weight. The resultant is upward, so the ball slows. Drag decreases towards the weight, so the deceleration gets smaller.',
    },
    {
      id: 'shuttle',
      kind: 'examCard',
      context: `A ${fixed(SHUTTLE.m * 1000, 1)} g shuttlecock is dropped in still air. At ${ms(SHUTTLE.v, 1)}, drag is ${n(SHUTTLE.drag, 3)}. Ignore upthrust. Take g = ${G} N kg⁻¹.`,
      parts: [
        {
          id: 'a',
          command: 'Calculate',
          text: 'its acceleration at that speed.',
          marks: 2,
          kind: 'build',
          build: {
            equation: 'a = ({W} − {D}) ÷ {m}',
            boxes: { W: 'weight', D: 'drag', m: 'mass' },
            chips: [
              { id: 'weight', label: n(shuttleW, 5) },
              { id: 'drag', label: n(SHUTTLE.drag, 3) },
              { id: 'mass', label: `${fixed(SHUTTLE.m, 4)}${NB}kg` },
              { id: 'added', label: n(shuttleW + SHUTTLE.drag, 5), hint: 'Drag points up and weight down: take it away, do not add it.' },
              { id: 'grams', label: `${fixed(SHUTTLE.m * 1000, 1)}${NB}kg`, hint: 'That is the number of grams. 5.0 g is 0.0050 kg.' },
            ],
            result: { symbol: 'a', value: X.shuttle.right, unit: 'm s⁻²' },
          },
          why: `Take down as positive. ΣF = W − D = ${n(shuttleW, 5)} − ${n(SHUTTLE.drag, 3)} = ${n(shuttleW - SHUTTLE.drag, 5)}. Divide by ${fixed(SHUTTLE.m, 4)} kg: a = ${ms2(X.shuttle.right, 2)} downwards.`,
        },
        {
          id: 'b',
          command: 'Explain',
          text: 'why the shuttlecock approaches a steady speed.',
          marks: 3,
          kind: 'order',
          steps: [
            { id: 'drag', text: 'As it speeds up, the drag on it grows.' },
            { id: 'resultant', text: 'Its weight stays the same, so the resultant W − D gets smaller.' },
            { id: 'a', text: 'As drag approaches weight, the acceleration approaches zero.' },
            { id: 'steady', text: 'With ΣF = 0 its speed stays steady: the terminal velocity.' },
          ],
          why: 'As drag approaches the weight, the resultant tends to zero. At terminal velocity the forces balance and the speed stays constant.',
        },
      ],
    },
  ],
  youCanNow: [
    'Explain why a falling body approaches terminal velocity',
    'Find the acceleration on the way with ΣF = W − D',
    'Read the v–t graph of a fall, parachute included',
    'Say how terminal velocity changes with weight',
  ],
  recap: {
    fig: both({ speeds: 'shown', play: true }),
    text: `Four times the weight needs four times the drag. Since D grows as v², twice the speed is enough: ${ms(X.stack.right)}.`,
  },
  card: {
    formula: 'D = W at terminal v',
    idea: 'For a body falling through air, neglect upthrust. At terminal speed the upward drag balances its weight, so ΣF = 0.',
  },
};
