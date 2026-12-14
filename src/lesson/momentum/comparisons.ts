// One controlled change before each independent slider challenge. These are
// rehearsal readings: a guess never writes to the graded questions or history.
import { fixed, signed } from '../../physics/format.ts';
import { moment } from '../../physics/moments.ts';
import { bridgeReading, gateTotals, predictedGateSpeed, type Trial } from './trials.ts';

export type Stage = 'predict' | 'test' | 'other';

export function comparison(next: Trial, stage: Stage) {
  const test = stage === 'test';
  switch (next.kind) {
    case 'gates': {
      const rig = { ...next, a: 1, b: 1, u: 1.5, w: -.5, v: .25 };
      const free = predictedGateSpeed(rig, 0);
      const { before, after } = gateTotals(rig);
      return {
        rig, value: 0, guided: test, observed: false,
        prompt: 'With no outside push, where would the front reach after 1 s?',
        choices: ['At the stripe', 'Past the stripe'], answer: 1,
        action: 'Remove the push', toggle: 'Show the gate run',
        confirmed: 'Past the stripe', correction: 'They go farther',
        evidence: `With no outside push, the pair keeps 1 × 1.5 − 1 × 0.5 = ${signed(before, 2)} kg m s⁻¹. Divide by ${rig.a + rig.b} kg for ${signed(free, 2)} m/s.`,
        contrast: 'A push to the left',
        rule: `They still roll right. But Δp = final − initial = ${signed(after, 2)} − (${signed(before, 2)}) = ${signed(after - before, 2)} kg m s⁻¹.`,
      };
    }
    case 'turn': {
      const rig = { ...next, left: 10, d1: .3, d2: stage === 'other' ? .3 : .2 };
      const value = 12;
      const left = fixed(moment(rig.left, rig.d1), 1);
      const right = fixed(moment(value, rig.d2), 1);
      return {
        rig, value, guided: stage !== 'predict', observed: false,
        prompt: 'Which pull tips its end down first?',
        choices: ['10 N', '12 N'], answer: 0,
        action: 'Release the bar', toggle: 'Slide 12 N to 0.30 m',
        confirmed: 'The left end drops', correction: 'The smaller pull wins',
        evidence: `Compare force × perpendicular distance. Left: 10 × 0.30 = ${left} N m. Right: 12 × 0.20 = ${right} N m.`,
        contrast: 'Same pulls, opposite turn',
        rule: `Moving the 12 N pull out gives 12 × 0.30 = ${right} N m. It now beats the left’s ${left} N m.`,
      };
    }
    case 'bridge': {
      const rig = { ...next, length: 4, plank: 200, box: 400 };
      const value = test ? 3 : 2;
      const [left, right] = bridgeReading(rig, value);
      return {
        rig, value, observed: true, guided: true,
        prompt: 'Slide the crate 1 m right. Which scale reading falls?',
        choices: ['Left', 'Right'], answer: 0,
        action: 'Move the crate', toggle: 'Centre the crate',
        confirmed: 'The left scale loses 100 N', correction: 'The right scale takes more',
        evidence: `Take moments about the left end. Right push = (200 × 2 + 400 × 3) ÷ 4 = ${right} N.`,
        contrast: 'Same load, shared equally',
        rule: `Both weights now act at the centre. The pushes still add to the total weight: ${left} + ${right} = ${rig.plank + rig.box} N.`,
      };
    }
    case 'rebound': throw new Error('The spring has its own two-shot experiment.');
  }
}
