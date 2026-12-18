import type { CrateFig, ExploreScreen, LiftFig } from '../../content/types.ts';
import { keepUnits } from '../../content/units.ts';
import { crateForces, trolleyRun } from '../../figures/forces/rig.ts';
import { fallFromRest, skydive } from '../../physics/drag.ts';
import { normalInLift, scaleKg } from '../../physics/dynamics.ts';
import { fixed, signed } from '../../physics/format.ts';
import { position } from '../../physics/kinematics.ts';

export type Shot =
  | { kind: 'rig'; fig: CrateFig | LiftFig; live: number }
  | ({ kind: 'track'; points: number[]; limit: number; elapsed: number }
    & ({ object: 'crate' } | { object: 'trolley'; tension: number; acceleration: number }))
  | { kind: 'gain'; start: number; end: number; limit: number }
  | { kind: 'photos'; positions: number[]; times: number[]; interval: 0 | 1 };

type Comparison = { label: string; shot: Shot; reason: string };

export type ForceTrial = {
  instruction: string;
  prompt: string;
  action: string;
  title: string;
  initial?: 0 | 1;
  right?: string;
  cases: [Comparison, Comparison];
};

// Carry the learner's last reading across the phone page break. The second
// experiment tests a prediction the original control can't reach. It never
// writes back to the slider, the saved screen or the mark book.
export function forceTrial({ id, fig }: ExploreScreen, value: number): ForceTrial | undefined {
  if (id === 'steeper' && fig.kind === 'crate' && fig.floorLimit !== undefined) {
    const load = crateForces(fig, value).N;
    const at = (angle: number): Comparison => {
      const f = crateForces(fig, angle);
      return {
        label: `${angle}°`, shot: { kind: 'rig', fig, live: angle },
        reason: keepUnits(`The horizontal leg reads ${fixed(f.forward, 0)} N. The floor carries ${fixed(f.N, 0)} N.`),
      };
    };
    return {
      instruction: keepUnits('Watch the floor gauge. Tilt the 120 N rope to get below 300 N.'),
      prompt: keepUnits(`The floor carried ${fixed(load, 0)} N at ${value}°. From 45° to 60°, what happens to the forward pull?`),
      action: 'Compare angles', title: 'Watch the horizontal leg.',
      cases: [at(45), at(60)],
      right: keepUnits('The horizontal leg shrinks from 85 N to 60 N. The steeper rope holds up more of the weight.'),
    };
  }
  if (id === 'pull' && fig.kind === 'crate' && fig.slider === 'force' && fig.friction !== undefined) {
    const a = crateForces(fig, value).a;
    const balanced = crateForces(fig, fig.friction);
    const at = (u: number): Comparison => {
      const points = Array.from({ length: 6 }, (_, j) => position(j * 0.15, { s0: 0, u, a: balanced.a }));
      return {
        label: keepUnits(`${u} m/s`), shot: { kind: 'track', object: 'crate', points, limit: 3, elapsed: 0.75 },
        reason: keepUnits(`Each 0.15 s gap is ${fixed(points[1], 2)} m. Balanced forces keep the starting speed.`),
      };
    };
    return {
      instruction: keepUnits('Match the 100 N friction. Will the crate stop?'),
      prompt: keepUnits(`${value} N gave ${fixed(a, a === 0 ? 0 : 2)} m/s². Start at 4 m/s with 100 N each way. What now?`),
      initial: 1, action: keepUnits('Try 4 m/s'), title: keepUnits('100 N each way. Change the launch speed.'),
      cases: [at(2), at(4)],
    };
  }
  if (id === 'coast' && fig.kind === 'pulley') {
    // At 0.40 s both hangers are still falling. Beyond impact a comparison
    // of distances would mix acceleration with coasting at constant speed.
    const at = (mass: number): Comparison => {
      const run = trolleyRun(fig, mass);
      const points = Array.from({ length: 5 }, (_, j) => run.at(j * 0.1).s);
      return {
        label: keepUnits(`${fixed(mass, 2)} kg`),
        shot: { kind: 'track', object: 'trolley', tension: run.T, acceleration: run.a, points, limit: fig.drop, elapsed: 0.4 },
        reason: keepUnits(`${fixed(run.W, 2)} N pulls ${fixed(fig.trolley + mass, 2)} kg: a = ${fixed(run.a, 2)} m/s².`),
      };
    };
    return {
      instruction: keepUnits('Try the 0.40 kg hanger. Watch the gauge.'),
      prompt: keepUnits(`Measured: ${fixed(value, 2)} kg, ${fixed(trolleyRun(fig, value).a, 2)} m/s². Predict acceleration at 0.80 kg.`),
      initial: 1, action: keepUnits('Try 0.80 kg'), title: 'First 0.40 s, before either hanger lands.',
      right: keepUnits('0.40 to 0.80 kg: tension and acceleration rise by 50%. The extra weight pulls more mass.'),
      cases: [at(0.4), at(0.8)],
    };
  }
  if (id === 'slider' && fig.kind === 'lift' && fig.comparisonSpeed !== undefined) {
    const kg = (a: number) => fixed(scaleKg(normalInLift(fig.m, a)), 1);
    const at = (a: number): Comparison => ({
      label: keepUnits(`${signed(a, 0)} m/s²`), shot: { kind: 'rig', fig, live: a },
      reason: keepUnits(`Both accelerate ${a > 0 ? 'up' : 'down'}, so both scales read ${kg(a)} kg.`),
    });
    return {
      instruction: keepUnits('Set +2 m/s². Compare the scales in the two lifts.'),
      prompt: keepUnits(`Both read ${kg(value)} kg at ${signed(value, 0)} m/s². At 2 m/s² down, which scales read below ${kg(0)} kg?`),
      initial: 1, action: keepUnits('Try −2 m/s²'), title: 'Reverse acceleration. Watch the scales.',
      cases: [at(2), at(-2)],
      right: keepUnits(`Both read ${kg(-2)} kg. Weight stays the same, so the scale must push less for a downward acceleration.`),
    };
  }
  if (fig.kind !== 'fall' || !('skydiver' in fig.body)) return;
  const chute = fig.body.skydiver.chute;
  if (id === 'speeding' && !chute) {
    const speed = (t: number) => fallFromRest(t, fig.vt).v;
    const at = (t: number): Comparison => {
      const start = speed(t), end = speed(t + 1);
      return {
        label: keepUnits(`${t} to ${t + 1} s`), shot: { kind: 'gain', start, end, limit: fig.vt },
        reason: keepUnits(`She gains ${fixed(end - start, 1)} m/s. ${t === 0 ? 'There’s no drag at release.' : 'Drag now almost balances her weight.'}`),
      };
    };
    return {
      instruction: keepUnits('Faster fall, steeper slope? Slide to 15 s. Down is positive.'),
      prompt: keepUnits(`At ${value} s: ${fixed(speed(value), 1)} m/s. Which second adds more speed?`),
      action: 'See gains', title: 'How much speed does one second add?',
      cases: [at(0), at(14)],
    };
  }
  if (id === 'opening-run' && chute) {
    const fall = (t: number) => skydive(t, { vt1: fig.vt, vt2: chute.vt, open: chute.open, inflate: chute.inflate });
    const times = [chute.open, chute.open + 0.5, chute.open + 1];
    const start = fall(times[0]).s;
    const positions = times.map(t => fall(t).s - start);
    const at = (i: 0 | 1): Comparison => ({
      label: i ? 'Second gap' : 'First gap', shot: { kind: 'photos', positions, times, interval: i },
      reason: keepUnits(`In 0.5 s she drops ${fixed(positions[i + 1] - positions[i], 0)} m. ${i ? 'She’s slower but still moving down.' : 'Measure from one harness to the next.'}`),
    });
    return {
      instruction: keepUnits('Open the canopy. Does Ines ever go up? Down is positive.'),
      prompt: keepUnits(`At ${value} s: ${signed(fall(value).v, 1)} m/s. Photos at 15, 15.5 and 16 s. What changes?`),
      action: 'See photos', title: keepUnits('One photo every 0.5 s'),
      cases: [at(0), at(1)],
    };
  }
}
