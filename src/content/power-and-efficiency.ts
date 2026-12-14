// Lesson "Power and efficiency" — power as the rate of doing work, P = ΔW ÷ Δt = Fv, and efficiency (WPH11 points 21, 22).
// The puzzle: Kira cycles at a steady 6.0 m s⁻¹ against 9.0 N of air resistance. Air resistance grows as v², so at
// 12 m s⁻¹ it is 36.0 N, and each second she pushes it twice as far: eight times the power, 54.0 W → 432 W.
// Then a winch: 120 kg up 8.0 m in 12 s is 785 W of useful power from 1.20 kW, 65.4 % efficient; the same power lifts
// twice the load at half the speed (P = Tv). Every number below comes from src/physics; wrong options are named
// mistakes, recomputed by the test.
// Format v3 (V2 task D10): build, order, estimate, graphPick; the Skill check ends on an exam-style card.
import { studioRoute, gatePair, pumpAudit } from './energy-studios.ts';
import { liftSlot } from '../physics/energy-trials.ts';
import { dragForce } from '../physics/drag.ts';
import { potentialChange } from '../physics/energy.ts';
import { weight } from '../physics/dynamics.ts';
import { G } from '../physics/kinematics.ts';
import { efficiency, liftSpeed, power, powerFromForce } from '../physics/power.ts';
import { workDone } from '../physics/work.ts';
import { fixed, sig } from '../physics/format.ts';
import type { Lesson, PlotFig, RideFig, WinchFig } from './types.ts';

const NB = ' '; // a no-break space: a number never parts from its unit
const J = (x: number): string => `${sig(x)}${NB}J`;
const W = (x: number): string => `${sig(x)}${NB}W`;
const KW = (x: number): string => `${sig(x / 1000)}${NB}kW`;
const N = (x: number): string => `${sig(x)}${NB}N`;
const KN = (x: number): string => `${sig(x / 1000)}${NB}kN`;
const PC = (x: number): string => `${sig(x * 100)}%`;

const G9 = `9.81${NB}N${NB}kg⁻¹`;

// The puzzle: Kira on a level road, against air resistance D = kv² only.
export const RIDE = { k: 0.25, v: 6.0, fast: 12 }; // N s² m⁻², m s⁻¹, m s⁻¹
export const SPEEDS = { min: 2, max: 14 }; // m s⁻¹, the explore's slider and the P–v graphs
// The winch on the scaffold.
export const WINCH = { m: 120, h: 8.0, t: 12, input: 1200 }; // kg, m, s, W
export const LOAD = { min: 40, max: 240 }; // kg, the explore's slider
// Skill check.
export const CAR = { P: 30000, v: 25, input: 75000 }; // W useful, m s⁻¹, W taken in
export const CRANE = { m: 400, h: 6.0, t: 8.0, input: 5000 }; // kg, m, s, W

const D1 = dragForce(RIDE.k, RIDE.v);
const D2 = dragForce(RIDE.k, RIDE.fast);
const liftWork = potentialChange(WINCH.m, WINCH.h);
const useful = power(liftWork, WINCH.t);
const craneUseful = power(potentialChange(CRANE.m, CRANE.h), CRANE.t);
/** Kira's power at speed v: P = Dv. */
const kiraPower = (v: number): number => powerFromForce(dragForce(RIDE.k, v), v);

/** Answers and named mistakes, used by the screens and re-checked by power-and-efficiency.test.ts. */
export const ANSWERS = {
  perSecond: { right: workDone(D1, RIDE.v * 1), force: D1, fOverV: D1 / RIDE.v, power: powerFromForce(D1, RIDE.v) },
  faster: { d1: D1, d2: D2 },
  /** The puzzle: four times the force at twice the speed. */
  puzzle: { right: powerFromForce(D2, RIDE.fast), speedOnly: powerFromForce(D1, RIDE.fast), forceOnly: powerFromForce(D2, RIDE.v), same: powerFromForce(D1, RIDE.v), times: powerFromForce(D2, RIDE.fast) / powerFromForce(D1, RIDE.v) },
  winch: { right: useful, energy: liftWork, weight: weight(WINCH.m), heat: WINCH.input - useful },
  efficient: { right: efficiency(useful, WINCH.input), heat: WINCH.input - useful },
  heavier: { v: liftSpeed(useful, WINCH.m), double: liftSpeed(useful, 2 * WINCH.m) },
  car: { right: CAR.P / CAR.v, timesV: CAR.P * CAR.v },
  crane: { power: craneUseful, eff: efficiency(craneUseful, CRANE.input), heat: CRANE.input - craneUseful, weight: weight(CRANE.m) },
};
const X = ANSWERS;

const ride = (over: Partial<RideFig>): RideFig => ({ kind: 'ride', k: RIDE.k, v: RIDE.v, ...over });
const winch = (over: Partial<WinchFig>): WinchFig => ({ kind: 'winch', ...WINCH, ...over });

/** One P–v curve for "which graph?": the model (P = Dv, so v³) or a named mistake. All three end at the same point. */
const pGraph = (shape: 'cube' | 'line' | 'square'): PlotFig => {
  const end = kiraPower(SPEEDS.max);
  return {
    kind: 'plot',
    header: 'Kira, power against speed',
    x: { label: 'v / m s⁻¹', max: SPEEDS.max, tick: 2 },
    y: { label: 'P / W', max: 700, tick: 100 },
    points: Array.from({ length: SPEEDS.max + 1 }, (_, v) => {
      const share = v / SPEEDS.max;
      return { x: v, y: shape === 'cube' ? kiraPower(v) : shape === 'line' ? end * share : end * share * share };
    }),
  };
};

export const powerAndEfficiency: Lesson = {
  id: 'power',
  title: 'Power and efficiency',
  spec: [21, 22],
  ...studioRoute(14, true),
  minutes: 13,
  chapters: [
    { title: 'A faster ride', from: 'intro' },
    { title: 'One second at a time', from: 'gate-pair' },
    { title: 'Doubling the speed', from: 'why-cube' },
  ],
  cast: ['Kira'],
  story: [
    {
      id: 'intro',
      kind: 'intro',
      title: 'Power and efficiency',
      body: 'Kira rides at a steady 6.0 m s⁻¹ on level ground. In still air, 9.0 N of drag is her only resistance.',
      fig: ride({}),
    },
    {
      id: 'hook',
      kind: 'predict',
      prompt: 'Drag grows as v². Kira doubles her steady speed to 12 m s⁻¹. How does the power against drag change?',
      fig: ride({}),
      options: [
        { id: 'twice', label: 'Twice as much' },
        { id: 'four', label: 'Four times as much' },
        { id: 'eight', label: 'Eight times as much', correct: true },
        { id: 'unsure', label: "I'm not sure" },
      ],
      after: 'Test my prediction',
    },
    gatePair,
    {
      id: 'per-second',
      kind: 'choice',
      prompt: `The posts are ${fixed(RIDE.v, 1)} m apart, so Kira passes one each second. How much work does she do against the air each second?`,
      fig: ride({ perSecond: true, power: 'afterCheck' }),
      options: [
        { id: 'force', label: J(X.perSecond.force), hint: `That is the force. Work is force × distance: she moves ${fixed(RIDE.v, 1)} m each second.` },
        { id: 'zero', label: '0 J: her speed is steady', hint: `Her push and the air balance, but her push still moves her ${fixed(RIDE.v, 1)} m each second.` },
        { id: 'right', label: J(X.perSecond.right), correct: true },
        { id: 'fOverV', label: J(X.perSecond.fOverV), hint: 'Work is force × distance, not force ÷ speed.' },
      ],
      why: `Each second she pushes ${fixed(D1, 1)} N through ${fixed(RIDE.v, 1)} m: ΔW = FΔs = ${J(X.perSecond.right)}. So her power is ${W(X.perSecond.power)}.`,
    },
    {
      id: 'power',
      kind: 'text',
      body: [
        'Kira transfers **54 J** in one second. In three seconds at the same speed she transfers 162 J. Which reading changed?',
        'The energy triples. The **power** stays at 54 watts: 162 J ÷ 3 s. A watt means one joule transferred each second.',
      ],
      card: { term: 'Power', text: 'Average power = energy transferred ÷ time taken. 1 W = 1 J s⁻¹.' },
    },
    {
      id: 'fv',
      kind: 'text',
      body: [
        'At steady speed, divide the work done against drag by the time: P = D × distance ÷ time.',
        'Distance ÷ time is speed, so **P = Dv**. More generally, a force F acting along the motion delivers power Fv.',
      ],
    },
    {
      id: 'faster',
      kind: 'explore',
      instruction: 'Compare steady rides at 6 and 12 m/s. Note the drag and how much road passes in one second.',
      fig: ride({ perSecond: true }),
      slider: { min: SPEEDS.min, max: SPEEDS.max, step: 0.5, tick: 2, label: 'Her speed', unit: 'm s⁻¹', symbol: 'v', dp: 1, start: RIDE.v },
      question: {
        prompt: 'Kira takes the same 24 m stretch at 12 m/s instead of 6 m/s. How does her total work against drag change?',
        options: [
          { id: 'double', label: 'It doubles', hint: 'The drag rises from 9.0 N to 36.0 N. Multiply by the same 24 m in each run.' },
          { id: 'right', label: 'It is four times as big', correct: true },
          { id: 'same', label: 'It is eight times as big', hint: 'The rate also depends on the seconds taken. Work is drag times the distance, which stays 24 m.' },
        ],
        right: 'On the same distance, 36 N does four times the work of 9 N. Kira makes the trip in half the time, so she works at eight times the rate.',
      },
    },
    {
      id: 'efficiency',
      kind: 'text',
      fig: winch({ useful: 'afterCheck' }),
      body: [
        'The winch draws power from the mains. Some raises bricks. Some heats the motor. Which transfer helps lift the load?',
        'The useful share is the **efficiency**. Divide both energy readings by the same time and you get the same ratio using powers.',
      ],
      card: { term: 'Efficiency', text: 'Useful energy out ÷ total energy in. Use the same interval for both. Multiply by 100 for a percentage.' },
    },
    {
      id: 'winch',
      kind: 'build',
      prompt: `A winch lifts ${WINCH.m} kg of bricks ${fixed(WINCH.h, 1)} m in ${WINCH.t} s at a steady speed. Build the useful power it gives.`,
      fig: winch({ play: true, useful: 'afterCheck' }),
      equation: 'P = {m} × 9.81 × {h} ÷ {t}',
      boxes: { m: 'mass', h: 'height', t: 'time' },
      chips: [
        { id: 'mass', label: `${WINCH.m}${NB}kg` },
        { id: 'height', label: `${fixed(WINCH.h, 1)}${NB}m` },
        { id: 'time', label: `${WINCH.t}${NB}s` },
        { id: 'input', label: KW(WINCH.input), hint: 'That is the power the motor takes in. The useful power is what lifts the bricks.' },
        { id: 'weightKg', label: `${fixed(X.winch.weight, 0)}${NB}kg`, hint: 'That is the weight, in newtons. Put in the mass.' },
        { id: 'perSecond', label: `${fixed(WINCH.h / WINCH.t, 2)}${NB}m`, hint: 'That is how far it rises each second. Put in the whole height.' },
        { id: 'perMetre', label: `${fixed(WINCH.t / WINCH.h, 1)}${NB}s`, hint: 'That is the time for each metre. Put in the whole time.' },
      ],
      result: { symbol: 'P', value: X.winch.right, unit: 'W' },
      why: `Useful work = mgΔh = ${WINCH.m} × ${G} × ${fixed(WINCH.h, 1)} = ${J(liftWork)} in ${WINCH.t} s: P = ${W(X.winch.right)}.`,
    },
    {
      id: 'efficient',
      kind: 'build',
      prompt: `The winch’s motor takes ${WINCH.input}${NB}W from the mains. Build its efficiency.`,
      fig: winch({ play: true, useful: 'shown', efficiency: 'afterCheck' }),
      equation: 'efficiency = {useful} ÷ {input}',
      boxes: { useful: 'useful', input: 'input' },
      chips: [
        { id: 'useful', label: W(useful) },
        { id: 'input', label: `${WINCH.input}${NB}W` },
        { id: 'heat', label: W(X.efficient.heat), hint: 'That is the power that heats the motor. Efficiency uses the useful power.' },
      ],
      result: { symbol: 'efficiency', value: X.efficient.right * 100, unit: '%' },
      why: `Efficiency = useful ÷ total = ${sig(useful)} ÷ ${WINCH.input} = ${fixed(X.efficient.right, 3)}, or ${PC(X.efficient.right)}. The other ${W(X.efficient.heat)} heats the motor.`,
    },
    {
      id: 'heavier',
      kind: 'explore',
      instruction: `At fixed useful power, find the heaviest load that reaches the top in the ${liftSlot.seconds} s slot.`,
      fig: winch({ useful: 'shown' }),
      slider: { min: LOAD.min, max: LOAD.max, step: 10, tick: 40, label: 'Load on the pallet', unit: 'kg', symbol: 'm', dp: 0, start: WINCH.m },
      question: {
        prompt: `You can lift 180 kg in ${liftSlot.seconds} s. If useful power falls to half, which load can still rise 8 m in that time?`,
        options: [
          { id: 'same', label: '180 kg', hint: 'Keeping the same mass and height needs the same work. A slower motor needs twice as long.' },
          { id: 'right', label: '90 kg', correct: true },
          { id: 'quarter', label: '45 kg', hint: 'With the same slot and lift height only the mass has to halve. There is no second factor of two.' },
        ],
        right: 'In 18 s, half the power supplies half the useful energy. For the same height, mgh is proportional to mass. The 90 kg load fits.',
      },
    },
    {
      id: 'why-cube',
      kind: 'order',
      prompt: 'Kira doubles her steady speed. Build the argument for how her power against drag changes.',
      fig: ride({ v: RIDE.fast }),
      steps: [
        { id: 'drag', text: 'Doubling v makes the drag D = kv² four times as large.' },
        { id: 'steady', text: 'To balance this drag, the driving force also quadruples.' },
        { id: 'far', text: 'With the forces balanced, she travels twice as far each second.' },
        { id: 'eight', text: 'So the work against drag per second rises by a factor of 4 × 2 = 8.' },
      ],
      hint: 'At steady speed, what balances drag?',
      why: 'D = kv² and F = D, so P = Fv = kv³. Doubling v multiplies the power by 2³ = 8.',
    },
    {
      id: 'p-graph',
      kind: 'graphPick',
      prompt: `Which graph shows Kira’s power against her speed, from 0 to ${SPEEDS.max} m s⁻¹?`,
      graphs: [
        { id: 'A', fig: pGraph('line'), hint: 'A straight line: twice the speed, twice the power. But the force grows too.' },
        { id: 'B', fig: pGraph('cube'), correct: true },
        { id: 'C', fig: pGraph('square'), hint: 'A parabola is v². Power is force × speed, and the force is v² already.' },
      ],
      why: `P = Dv = kv³: it stays low at first, then climbs very steeply. At ${RIDE.fast} m s⁻¹ it is ${W(X.puzzle.right)}, at ${SPEEDS.max} m s⁻¹ ${W(kiraPower(SPEEDS.max))}.`,
    },
    {
      id: 'at-12',
      kind: 'estimate',
      showEvidenceAfterCheck: true,
      prompt: 'At 6.0 m s⁻¹ Kira supplies 54 W against drag. Estimate the power needed at 12 m s⁻¹.',
      fig: ride({ v: RIDE.fast }),
      after: ride({ v: RIDE.fast, power: 'shown' }),
      scale: { min: 0, max: 600, step: 10, tick: 100, unit: 'W', symbol: 'P', dp: 0, label: 'Power at 12 m s⁻¹' },
      answer: X.puzzle.right,
      tolerance: 30,
      why: `The force is four times as big and the distance each second twice as far: 4 × 2 = 8, and 8 × ${sig(X.puzzle.same)} = ${W(X.puzzle.right)}.`,
    },
    {
      id: 'hook-again',
      kind: 'build',
      revisitOf: 'hook',
      prompt: `Back to Kira. Build the power she must give to ride at a steady ${RIDE.fast} m s⁻¹.`,
      fig: ride({ v: RIDE.fast, power: 'afterCheck' }),
      choose: {
        prompt: 'At a steady speed her push equals the air resistance. Which equation gives her power?',
        options: [
          { id: 'right', label: 'P = F × v', correct: true },
          { id: 'divide', label: 'P = F ÷ v', hint: 'Power is force × distance each second, and each second she moves v metres.' },
          { id: 'work', label: 'P = F × s', hint: 'That is work, not power. Per second she moves v metres: P = Fv.' },
        ],
      },
      equation: 'P = {F} × {v}',
      boxes: { F: 'drag', v: 'fast' },
      chips: [
        { id: 'drag', label: `${fixed(D2, 1)}${NB}N` },
        { id: 'fast', label: `${RIDE.fast}${NB}m s⁻¹` },
        { id: 'oldF', label: `${fixed(D1, 1)}${NB}N`, hint: `That is the air’s push at ${fixed(RIDE.v, 1)} m s⁻¹. At ${RIDE.fast} m s⁻¹ it is ${fixed(D2, 1)} N.` },
        { id: 'oldV', label: `${fixed(RIDE.v, 1)}${NB}m s⁻¹`, hint: 'That is her old speed. P = Fv uses the speed she rides at now.' },
      ],
      result: { symbol: 'P', value: X.puzzle.right, unit: 'W' },
      why: `P = Dv = ${fixed(D2, 1)} × ${RIDE.fast} = ${W(X.puzzle.right)}: eight times ${W(X.puzzle.same)}. Four times the force, twice the distance each second.`,
    },
    pumpAudit,
  ],
  skillCheck: [
    {
      id: 'car',
      kind: 'build',
      prompt: `A car travels at a steady ${CAR.v} m s⁻¹ (${CAR.v * 3.6} km/h) on a level road. Its engine takes in ${CAR.input / 1000} kW and gives ${CAR.P / 1000} kW of useful power. Build the resistive force.`,
      equation: 'F = {P} ÷ {v}',
      boxes: { P: 'power', v: 'speed' },
      chips: [
        { id: 'power', label: KW(CAR.P) },
        { id: 'speed', label: `${CAR.v}${NB}m s⁻¹` },
        { id: 'field', label: G9, hint: 'This is a level road: g does not come into it.' },
        { id: 'input', label: KW(CAR.input), hint: 'That is the power the engine takes in. The useful power drives the car.' },
        { id: 'kmh', label: `${CAR.v * 3.6}${NB}m s⁻¹`, hint: `That is the speed in km/h. In m s⁻¹ it is ${CAR.v}.` },
      ],
      result: { symbol: 'F', value: X.car.right / 1000, unit: 'kN' },
      why: `At a steady speed the driving force equals the resistance: F = P ÷ v = ${CAR.P} ÷ ${CAR.v} = ${KN(X.car.right)}.`,
    },
    {
      id: 'max-eff',
      kind: 'order',
      prompt: 'Why can the efficiency of a machine never be more than 100%? Put the steps in order.',
      steps: [
        { id: 'cons', text: 'Energy is conserved: it cannot be created.' },
        { id: 'sum', text: 'So useful output + wasted output = total input.' },
        { id: 'waste', text: 'Wasted output is never negative: it heats the surroundings.' },
        { id: 'less', text: 'So useful output ≤ total input: efficiency ≤ 100%.' },
      ],
      hint: 'Start with the conservation of energy, then split the input into two parts.',
      why: 'Total input = useful + wasted, and wasted ≥ 0. So useful ÷ total can reach 100% only if nothing is wasted.',
    },
    {
      id: 'lift-power',
      kind: 'choice',
      prompt: 'A lift carries a load upwards at a steady speed. What gives its useful power output?',
      options: [
        { id: 'mv', label: 'The load’s mass × its speed' },
        { id: 'right', label: 'The load’s weight × its speed', correct: true },
        { id: 'wh', label: 'The load’s weight × the height it rises' },
        { id: 'wOverV', label: 'The load’s weight ÷ its speed' },
      ],
      why: 'At a steady speed the cable pulls with a force equal to the weight, so P = Fv = weight × speed. Weight × height is the work done, an energy.',
    },
    {
      id: 'crane',
      kind: 'examCard',
      fig: { kind: 'energyTask', scene: 'crane', inputW: CRANE.input, mass: CRANE.m, rise: CRANE.h, time: CRANE.t },
      context: `The crane raises the load at a steady speed. Use the readings shown. Take g = 9.81 N kg⁻¹.`,
      parts: [
        {
          id: 'a',
          command: 'Calculate',
          text: 'the useful power output of the crane.',
          marks: 2,
          kind: 'build',
          build: {
            equation: 'P = {m} × 9.81 × {h} ÷ {t}',
            boxes: { m: 'mass', h: 'height', t: 'time' },
            chips: [
              { id: 'mass', label: `${CRANE.m}${NB}kg` },
              { id: 'weightKg', label: `${fixed(CRANE.m * G, 0)}${NB}kg`, hint: 'That is the weight, in newtons. Put in the mass.' },
              { id: 'perSecond', label: `${fixed(CRANE.h / CRANE.t, 2)}${NB}m`, hint: 'That is how far it rises each second. Put in the whole height.' },
              { id: 'perMetre', label: `${fixed(CRANE.t / CRANE.h, 2)}${NB}s`, hint: 'That is the time for each metre. Put in the whole time.' },
              { id: 'height', label: `${fixed(CRANE.h, 1)}${NB}m` },
              { id: 'time', label: `${fixed(CRANE.t, 1)}${NB}s` },
              { id: 'input', label: KW(CRANE.input), hint: 'That is the power the motor takes in. Useful power comes from the lift.' },
            ],
            result: { symbol: 'P', value: X.crane.power / 1000, unit: 'kW' },
          },
          why: `Useful work = mgΔh = ${CRANE.m} × ${G} × ${fixed(CRANE.h, 1)} = ${J(potentialChange(CRANE.m, CRANE.h))}, in ${fixed(CRANE.t, 1)} s: P = ${KW(X.crane.power)}. One mark for the work, one for the power.`,
        },
        {
          id: 'b',
          command: 'Calculate',
          text: 'the efficiency of the crane.',
          marks: 1,
          kind: 'build',
          build: {
            equation: 'efficiency = {useful} ÷ {input}',
            boxes: { useful: 'useful', input: 'input' },
            chips: [
              { id: 'useful', label: KW(X.crane.power) },
              { id: 'input', label: KW(CRANE.input) },
              { id: 'heat', label: KW(X.crane.heat), hint: 'That is the power that heats the motor. Efficiency uses the useful power.' },
            ],
            result: { symbol: 'efficiency', value: X.crane.eff * 100, unit: '%' },
          },
          why: `Efficiency = useful ÷ total = ${sig(X.crane.power / 1000)} ÷ ${CRANE.input / 1000} = ${PC(X.crane.eff)}.`,
        },
      ],
    },
  ],
  challenge: {
    kind: 'challenge',
    id: 'energy-ledger',
    prompt: 'A lift uses 2.40 kJ to raise a crate on a tray. The tray gains 360 J of GPE. The drive dissipates 240 J. Both loads start and finish at rest. No other energy changes occur. Only raising the crate is useful. Find the efficiency in %.',
    hint: 'Where did the input energy go? Which transfer did the customer want?',
    solution: 'The 2400 J input covers the tray and heating too. The crate gains 2400 − 360 − 240 = 1800 J. Its share is 1800 ÷ 2400 = 0.750, or 75%.',
  },
  youCanNow: [
    'Define power as the rate of doing work, in watts',
    'Use P = ΔW ÷ Δt and P = Fv',
    'Explain why a faster ride costs far more power',
    'Check efficiency using energies or powers for the same interval',
  ],
  recap: {
    fig: ride({ compare: RIDE.fast }),
    text: 'In one second Kira goes twice as far against four times the drag. The power rises from 54 W to 432 W.',
  },
  card: {
    formula: 'P = ΔW/Δt = Fv',
    idea: 'P = Fv for a pull along the motion. Efficiency is the useful share of the total energy supplied.',
  },
};
