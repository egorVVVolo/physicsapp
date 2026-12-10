import { challengeTurn, turnChallenge } from './displacement.ts';

/** Stop at the recorded odometer reading, even if the proposed buoy was not reached. */
export function buoyTrial(turn: number) {
  if (!Number.isFinite(turn) || turn <= 0) throw new RangeError('Choose a finite position east of the dock.');
  const out = Math.min(turn, turnChallenge.distance);
  const back = turnChallenge.distance - out;
  const stage = turn > turnChallenge.distance ? 'outbound' : back === 0 ? 'at-buoy' : 'returned';
  return { turn, out, back, end: out - back, stage, match: Math.abs(turn - challengeTurn) <= 0.001 + 1e-9 };
}
