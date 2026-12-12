import { efficiency } from '../../physics/power.ts';

export type CrateLedgerProps = {
  scene: 'lift' | 'carrier';
  inputJ: number;
  supportJ: number;
  dissipatedJ: number;
  usefulJ?: number;
};

type Lane = { usefulW: number; seconds: number };
export type DriveMoment = 'givens' | 'first-stop' | 'level' | 'finish';
export type DriveRaceProps = {
  scene: 'drives' | 'pumps';
  inputJ: number;
  a: Lane;
  b: Lane;
  moment: DriveMoment;
};

const positive = (n: number) => Number.isFinite(n) && n > 0;

/** Never solve for the sealed reading here, even implicitly as a leftover width. */
export function ledgerShares({ inputJ, usefulJ, supportJ, dissipatedJ }: CrateLedgerProps) {
  if (usefulJ === undefined || ![inputJ, usefulJ, supportJ, dissipatedJ].every(positive)) return;
  if (Math.abs(usefulJ + supportJ + dissipatedJ - inputJ) > inputJ * 1e-12) return;
  return [efficiency(usefulJ, inputJ), efficiency(supportJ, inputJ), efficiency(dissipatedJ, inputJ)] as const;
}

/** The full ruler is the input for a *complete* run. During it, the moving end
 * marks useful joules so far, not an instantaneous efficiency or a lost share. */
export function driveTimeline({ moment, inputJ, a, b }: DriveRaceProps) {
  if (moment === 'givens' || !positive(inputJ)) return;
  for (const { usefulW, seconds } of [a, b]) {
    if (!positive(usefulW) || !positive(seconds) || usefulW * seconds > inputJ) return;
  }
  const [first, last] = a.seconds < b.seconds ? [a, b] : [b, a];
  let seconds: number;
  if (moment === 'first-stop') seconds = first.seconds;
  else if (moment === 'finish') seconds = last.seconds;
  else if (moment === 'level') {
    // Exclude the t = 0 coincidence. The second machine must actually catch up.
    seconds = (first.usefulW * first.seconds) / last.usefulW;
    if (seconds <= first.seconds || seconds > last.seconds || first.usefulW <= last.usefulW) return;
  } else return;

  function laneAt(lane: Lane, t: number) {
    const joules = lane.usefulW * Math.min(t, lane.seconds);
    return { joules, share: efficiency(joules, inputJ), stopped: t >= lane.seconds };
  }
  return { seconds, at: (t: number) => ({ a: laneAt(a, t), b: laneAt(b, t) }) };
}
