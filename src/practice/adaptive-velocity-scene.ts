import { velocityAdaptiveEntry, velocityAdaptiveRetry, velocityAdaptiveTransfer } from '../content/motion/adaptive-velocity-cases.ts';
import { readAdaptiveVelocityResume } from './adaptive-velocity-resume.ts';

const cases = { entry: velocityAdaptiveEntry, retry: velocityAdaptiveRetry, transfer: velocityAdaptiveTransfer };

/** Revalidate the original isolated attempt. Never infer this from a lesson grade, speed or a later retry. */
export function mayOfferCompactVelocityAreas(raw: string | null): boolean {
  return readAdaptiveVelocityResume(raw, cases)?.checkpoint.checkpoint === 'ready';
}
