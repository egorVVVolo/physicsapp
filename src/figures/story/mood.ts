// When Bo's face may show the push of the scales. Pure, so the lesson test can check every screen.
import type { LiftFig } from '../../content/types.ts';

export type Mood = 'calm' | 'heavy' | 'light';

/** Pressed into the scales while the lift accelerates upward, going light while it accelerates downward. */
export const moodOf = (a: number): Mood => (a > 0.05 ? 'heavy' : a < -0.05 ? 'light' : 'calm');

/** In a lift figure Bo feels the push only where the sheet already shows it (the reading, or a known N),
 * so the face never answers a question before the student does. */
export function liftMood(fig: LiftFig, a: number): Mood {
  const pushShown = fig.reading === 'shown' || (fig.forces.includes('N') && !fig.unknownN);
  return pushShown ? moodOf(a) : 'calm';
}
