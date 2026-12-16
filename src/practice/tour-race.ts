// Fixed authored, ungraded practice. The two carts use the same moving
// speed; B's average changes only because the stopped time counts.
export const sampleRace = { metres: 24, drive: 6, wait: 2, pauseAt: 3 } as const;

export function cartDistance(at: number, cart: 'a' | 'b') {
  'worklet';
  const { metres, drive, wait, pauseAt } = sampleRace;
  const seconds = cart === 'a' ? at : at - Math.max(0, Math.min(wait, at - pauseAt));
  return Math.max(0, Math.min(metres, seconds * metres / drive));
}

export type CartChoice = 'a' | 'b' | 'equal';

export function sampleRaceAnswer(choice: CartChoice) {
  const { metres, drive, wait } = sampleRace;
  const a = metres / drive;
  const b = metres / (drive + wait);
  return choice === 'equal' ? a === b : choice === 'a' ? a > b : b > a;
}
