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
  min: -u, max: 0, step: 0.1, tick: 0.5, start: 0, dp: 1,
  prompt: `Set the final velocity for Δp = ${signed(target, 2)} kg m s⁻¹.`,
  caption: 'Final velocity', unit: 'm/s',
});
const gates = (a: number, b: number, u: number, w: number, v: number): Trial => ({
  kind: 'gates', a, b, u, w, v,
  min: -1, max: 1, step: 0.1, tick: 0.5, start: 0, dp: 1,
  prompt: 'Find Δp for the pair. Take right as positive.',
  caption: 'Change for the pair', unit: 'kg m s⁻¹',
});
// The target here is the extra clockwise moment required of the right pull.
// The signed physics reading uses the opposite convention (anticlockwise +).
const turn = (left: number, d1: number, d2: number, target: number): Trial => ({
  kind: 'turn', left, d1, d2, target,
  min: 0, max: 30, step: 1, tick: 5, start: 10, dp: 0,
  prompt: `Make the bar turn ${target < 0 ? 'anticlockwise' : 'clockwise'} with a net moment of ${fixed(Math.abs(target), 1)} N m.`,
  caption: 'Right pull', unit: 'N',
});
const bridge = (length: number, plank: number, box: number, limit: number, support: 'left' | 'right'): Trial => ({
  kind: 'bridge', length, plank, box, limit, support,
  min: 0.5, max: length - 0.5, step: 0.1, tick: 0.5, start: 1, dp: 1,
  prompt: `Move the crate as far ${support} as possible. Keep the ${support} scale at or below ${limit} N.`,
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
/** If the proposed change really occurred, how fast would the joined pair move? */
export function predictedGateSpeed(t: Trial & { kind: 'gates' }, change: number) {
  return speedFromMomentum(gateTotals(t).before + change, t.a + t.b);
}
/** The alternate 0.25 m lever needs hundredths on odd newton settings. */
export function momentText(net: number) {
  const places = Math.abs(net * 10 - Math.round(net * 10)) < 1e-7 ? 1 : 2;
  return `${fixed(Math.abs(net), places)} N m`;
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
      return `Total lift: ${fixed(left, 0)} + ${fixed(right, 0)} = ${fixed(left + right, 0)} N`;
    }
  }
}

export function trialReading(t: Trial, value: number) {
  const answer = trialSetting(t);
  const matches = Math.abs(value - answer) < 1e-7;
  switch (t.kind) {
    case 'rebound': {
      const dp = momentumChange(t.mass, t.u, value);
      const cue = value === 0
        ? `Stopping gives Δp = ${signed(dp, 2)} kg m s⁻¹. What if it rolls back?`
        : `Δp = ${signed(dp, 2)} kg m s⁻¹. ${dp > t.target
          ? 'Try a faster rebound.' : 'It comes back too fast. Try a gentler rebound.'}`;
      const before = momentum(t.mass, t.u);
      const after = before + t.target;
      const reference = `Target: Δp = ${signed(t.target, 2)} kg m s⁻¹`;
      const insight = `Δp: ${signed(-before, 2)} to stop, then ${signed(after, 2)} kg m s⁻¹ to roll back.`;
      const why = `Final p = ${signed(before, 2)} − ${fixed(-t.target, 2)} = ${signed(after, 2)} kg m s⁻¹. ` +
        `Divide by the mass: ${signed(after, 2)} ÷ ${fixed(t.mass, 2)} = ${formatSetting(t, answer)}. The minus sign means the trolley returns.`;
      return { matches, cue, reference, why, insight };
    }
    case 'gates': {
      const { before, after } = gateTotals(t);
      const reference = `Your Δp: ${formatSetting(t, value)}`;
      const cue = `${value === 0 ? 'No change' : 'Your Δp'} predicts ${signed(predictedGateSpeed(t, value), 2)} m/s. The gate read ${signed(t.v, 2)} m/s.`;
      const insight = `Δp = ${formatSetting(t, answer)}. ${answer < 0 ? 'A net push left, yet both roll right.' : 'The net push and motion are both to the right.'}`;
      const why = `Before: ${fixed(t.a, 1)} × ${fixed(t.u, 1)} + ${fixed(t.b, 1)} × (${signed(t.w, 1)}) = ${signed(before, 2)}. ` +
        `After: ${fixed(t.a + t.b, 1)} × ${fixed(t.v, 1)} = ${signed(after, 2)}. ` +
        `Δp = ${fixed(after, 2)} − ${fixed(before, 2)} = ${formatSetting(t, answer)}. The net external push was to the ${answer < 0 ? 'left' : 'right'}.`;
      return { matches, cue, reference, why, insight };
    }
    case 'turn': {
      const net = turnReading(t, value);
      const effect = Math.abs(net) < 1e-7 ? 'The turns cancel.' : `Net: ${momentText(net)} ${net > 0 ? 'anticlockwise' : 'clockwise'}.`;
      const cue = `${effect} Pull ${value < answer ? 'harder' : 'less'} on the right.`;
      const left = moment(t.left, t.d1);
      const balance = left / t.d2;
      const reference = `Target: ${momentText(t.target)} ${t.target < 0 ? 'anticlockwise' : 'clockwise'}`;
      const insight = `${fixed(balance, 0)} N balances it. ${fixed(Math.abs(answer - balance), 0)} N ${answer > balance ? 'more' : 'less'} gives ${momentText(t.target)} ${answer > balance ? 'clockwise' : 'anticlockwise'}.`;
      const why = `Left: ${t.left} × ${fixed(t.d1, 2)} = ${fixed(left, 1)} N m anticlockwise. ` +
        (t.target < 0 ? `Leave ${momentText(t.target)} of that turn. ` : `Cancel it and add ${momentText(t.target)} clockwise. `) +
        `Right pull = (${fixed(left, 1)} ${t.target < 0 ? '−' : '+'} ${fixed(Math.abs(t.target), 1)}) ÷ ${fixed(t.d2, 2)} = ${formatSetting(t, answer)}.`;
      return { matches, cue, reference, why, insight };
    }
    case 'bridge': {
      const [left, right] = bridgeReading(t, value);
      const limitOnLeft = t.support === 'left';
      const load = limitOnLeft ? left : right;
      const away = limitOnLeft ? 'right' : 'left';
      const toward = t.support;
      const reference = `${formatSetting(t, value)} from left. ${limitOnLeft ? 'Left' : 'Right'} limit: ${t.limit} N.`;
      const difference = fixed(Math.abs(load - t.limit), 0);
      const cue = load > t.limit ? `${difference} N over the limit. Slide the crate ${away}.`
        : `${difference} N to spare. How much farther ${toward} can you go?`;
      const next = bridgeReading(t, answer + (limitOnLeft ? -t.step : t.step))[limitOnLeft ? 0 : 1];
      const insight = `Stop at ${formatSetting(t, answer)}. Another ${fixed(t.step * 100, 0)} cm ${toward} would give ${fixed(next, 0)} N.`;
      const spare = t.limit - t.plank / 2;
      const arm = fixed(limitOnLeft ? t.length - answer : answer, t.dp);
      const why = `The beam puts ${t.plank / 2} N on each scale. That leaves ${t.limit} − ${t.plank / 2} = ${spare} N for the crate on the ${toward}. ` +
        `Take moments about the ${away}: ${spare} × ${t.length} ÷ ${t.box} = ${arm} m from the ${away}.` +
        (limitOnLeft ? ` From the left: ${t.length} − ${arm} = ${formatSetting(t, answer)}.` : '');
      return { matches, cue, reference, why, insight };
    }
  }
}
