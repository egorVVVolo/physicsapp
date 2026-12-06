import { tripDisplacement } from '../../physics/kinematics.ts';
import { glideTrial } from '../../physics/velocity-puck.ts';

const firstTime = 1;
const lastTime = 3;
const first = tripDisplacement(0, firstTime, glideTrial.trip);
const extra = tripDisplacement(firstTime, lastTime, glideTrial.trip);
const total = tripDisplacement(0, lastTime, glideTrial.trip);

export const glideCheck = {
  first, extra, total, choices: [first, extra, total],
  interval: [firstTime, lastTime] as const,
  formula: `${lastTime - firstTime} s × ${glideTrial.trip.u} m/s = ${extra} m`,
};

/** Describe the quantity chosen, not what the learner might have been thinking. */
export function readGlideChoice(choice: string | undefined) {
  if (choice === String(extra)) return { kind: 'verified' } as const;
  if (choice === String(first)) return {
    kind: 'retry', clue: `Not quite. ${first} m covers 0–1 s. Use the marked interval.`,
  } as const;
  if (choice === String(total)) return {
    kind: 'retry', clue: `Not quite. ${total} m includes the first second. Use the marked interval.`,
  } as const;
}
