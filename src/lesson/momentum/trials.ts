// Short experimental transfers mounted inside the existing ungraded readings.
// Each second run changes the actual data, not just the names of the bodies.
import { momentum, momentumChange, speedFromMomentum, totalMomentum } from '../../physics/momentum.ts';
import { distanceForMoment, loadMoment, moment, resultantMoment, supportPushes } from '../../physics/moments.ts';
import { fixed, signed } from '../../physics/format.ts';

type Setup =
  | { kind: 'rebound'; mass: number; u: number; target: number }
  | { kind: 'gates'; a: number; b: number; u: number; w: number; v: number }
  | { kind: 'turn'; left: number; d1: number; d2: number; target: number }
  | { kind: 'bridge'; length: number; plank: number; box: number; limit: number; support: 'left' | 'right' };
export type Trial = Setup & {
  min: number; max: number; step: number; start: number; tick: number;
  prompt: string; caption: string; unit: string; dp: number;
};
export type Station = readonly [Trial, Trial];

const rebound = (mass: number, u: number, target: number): Trial => ({
  kind: 'rebound', mass, u, target,
  min: -2, max: 0, step: 0.1, tick: 0.5, start: 0, dp: 1,
  prompt: `Set the final velocity for Δp = ${signed(target, 2)} kg m s⁻¹.`,
  caption: 'Final velocity', unit: 'm/s',
});
const gates = (a: number, b: number, u: number, w: number, v: number): Trial => ({
  kind: 'gates', a, b, u, w, v,
  min: -1, max: 1, step: 0.1, tick: 0.5, start: 0, dp: 1,
  prompt: 'The trolleys stick. Use the readings to find the change in total momentum.',
  caption: 'Change for the pair', unit: 'kg m s⁻¹',
});
const turn = (left: number, d1: number, d2: number, target: number): Trial => ({
  kind: 'turn', left, d1, d2, target,
  min: 0, max: 30, step: 1, tick: 5, start: 10, dp: 0,
  prompt: `Set the right pull for ${fixed(Math.abs(target), 1)} N m ${target < 0 ? 'anticlockwise' : 'clockwise'} on this light bar.`,
  caption: 'Right pull', unit: 'N',
});
const bridge = (length: number, plank: number, box: number, limit: number, support: 'left' | 'right'): Trial => ({
  kind: 'bridge', length, plank, box, limit, support,
  min: 0.5, max: length - 0.5, step: 0.1, tick: 0.5, start: 1, dp: 1,
  prompt: `${support === 'left' ? 'Left' : 'Right'} support limit: ${limit} N. Set the crate as far ${support} as it can go.`,
  caption: 'Crate centre from left', unit: 'm',
});
const labs = new Map<string, Station>([
  ['momentum/change', [rebound(0.6, 2, -1.8), rebound(0.4, 1.5, -0.8)]],
  ['collisions/method', [gates(0.5, 1, 2, -0.4, 0.2), gates(1, 0.5, 1, -1.6, 0.4)]],
  ['moments/sense', [turn(12, 0.3, 0.2, 0.8), turn(15, 0.2, 0.25, -1)]],
  ['balance/two-rules', [bridge(5, 120, 400, 300, 'right'), bridge(4, 100, 320, 250, 'left')]],
]);

export const momentumLab = (lesson: string, id: string) => labs.get(lesson + '/' + id);
export function formatSetting(t: Trial, value: number) {
  const num = t.kind === 'gates' && value !== 0 ? signed(value, t.dp) : fixed(value, t.dp);
  return `${num} ${t.unit}`;
}
export function gateTotals(t: Trial & { kind: 'gates' }) {
  const before = totalMomentum([{ m: t.a, v: t.u }, { m: t.b, v: t.w }]);
  const after = momentum(t.a + t.b, t.v);
  return { before, after };
}
export function trialSetting(t: Trial) {
  switch (t.kind) {
    case 'rebound': return speedFromMomentum(momentum(t.mass, t.u) + t.target, t.mass);
    case 'gates': {
      const { before, after } = gateTotals(t);
      return after - before;
    }
    case 'turn': return (t.target + loadMoment(t.left, -t.d1)) / t.d2;
    case 'bridge': {
      const arm = distanceForMoment(moment(t.limit, t.length) - moment(t.plank, t.length / 2), t.box);
      return t.support === 'left' ? t.length - arm : arm;
    }
  }
}
export const turnReading = (t: Trial & { kind: 'turn' }, force: number) =>
  resultantMoment([loadMoment(t.left, -t.d1), loadMoment(force, t.d2)]);
export const bridgeReading = (t: Trial & { kind: 'bridge' }, distance: number) =>
  supportPushes([{ W: t.plank, at: t.length / 2 }, { W: t.box, at: distance }], 0, t.length);

/** The final reading shows what changed, rather than only repeating the slider value. */
export function trialEvidence(t: Trial) {
  switch (t.kind) {
    case 'rebound': {
      const initial = momentum(t.mass, t.u);
      return `p: ${signed(initial, 2)} → ${signed(initial + t.target, 2)} kg m s⁻¹`;
    }
    case 'gates': {
      const { before, after } = gateTotals(t);
      return `Σp: ${signed(before, 2)} → ${signed(after, 2)} kg m s⁻¹`;
    }
    case 'turn': {
      const left = moment(t.left, t.d1);
      const right = moment(trialSetting(t), t.d2);
      return right > left ? `${fixed(right, 1)} − ${fixed(left, 1)} = ${fixed(right - left, 1)} N m clockwise`
        : `${fixed(left, 1)} − ${fixed(right, 1)} = ${fixed(left - right, 1)} N m anticlockwise`;
    }
    case 'bridge': {
      const [left, right] = bridgeReading(t, trialSetting(t));
      return `Left: ${fixed(left, 0)} N. Right: ${fixed(right, 0)} N.`;
    }
  }
}

export function trialReading(t: Trial, value: number) {
  const answer = trialSetting(t);
  const matches = Math.abs(value - answer) < 1e-7;
  switch (t.kind) {
    case 'rebound': {
      const dp = momentumChange(t.mass, t.u, value);
      const cue = `That gives Δp = ${signed(dp, 2)} kg m s⁻¹. ${dp > t.target
        ? 'The trolley needs to carry more momentum away from the wall.' : 'The trolley comes back too fast. Move its final velocity closer to zero.'}`;
      const after = momentum(t.mass, t.u) + t.target;
      const why = `Initial p = +${fixed(momentum(t.mass, t.u), 2)}. Add the signed change to get ${signed(after, 2)} kg m s⁻¹. Divide by ${fixed(t.mass, 2)} kg. The minus sign means the trolley returns.`;
      return { matches, cue, why };
    }
    case 'gates': {
      const { before, after } = gateTotals(t);
      const cue = value === 0 ? 'Zero would fit an isolated pair. Compare the measured totals before you assume the track is smooth.'
        : Math.sign(value) !== Math.sign(answer) ? 'Use the final total minus the initial total. Keep the leftward velocity negative.'
        : 'After contact, both masses travel at the same velocity. Multiply that velocity by the combined mass.';
      const why = `Before: ${fixed(t.a, 2)} × ${fixed(t.u, 1)} + ${fixed(t.b, 2)} × (${signed(t.w, 1)}) = ${signed(before, 2)}. After: ${fixed(t.a + t.b, 2)} × ${fixed(t.v, 1)} = ${signed(after, 2)} kg m s⁻¹. The pair received a net external push ${answer < 0 ? 'left' : 'right'}.`;
      return { matches, cue, why };
    }
    case 'turn': {
      const net = turnReading(t, value);
      const effect = Math.abs(net) < 1e-7 ? 'The two turns cancel.' : `Net: ${fixed(Math.abs(net), 1)} N m ${net > 0 ? 'anticlockwise' : 'clockwise'}.`;
      const cue = `${effect} ${value < answer ? 'Increase the clockwise pull on the right.' : 'The right pull is too strong. Reduce it.'}`;
      const left = moment(t.left, t.d1);
      const why = `The left gives ${fixed(left, 1)} N m anticlockwise. ${t.target < 0
        ? `Keep ${fixed(-t.target, 1)} N m of that turn.` : `Cancel it and add ${fixed(t.target, 1)} N m clockwise.`} The right needs ${fixed(left + t.target, 1)} N m over ${fixed(t.d2, 2)} m.`;
      return { matches, cue, why };
    }
    case 'bridge': {
      const [left, right] = bridgeReading(t, value);
      const limitOnLeft = t.support === 'left';
      const load = limitOnLeft ? left : right;
      const away = limitOnLeft ? 'right' : 'left';
      const toward = t.support;
      const cue = `${limitOnLeft ? 'Left' : 'Right'} support: ${fixed(load, 0)} N. ${load > t.limit
        ? `Move the crate ${away} to reduce that support’s load.` : `There is still room to move ${toward}. Find the limit.`}`;
      const distance = limitOnLeft ? `(${t.length} − x)` : 'x';
      const why = `Take moments about the ${away} end: ${t.limit} × ${t.length} = ${t.plank} × ${fixed(t.length / 2, 1)} + ${t.box} × ${distance}. The uniform beam alone uses ${t.plank / 2} N of each support’s capacity.`;
      return { matches, cue, why };
    }
  }
}
