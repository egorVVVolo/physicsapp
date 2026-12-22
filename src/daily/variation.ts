// Fixed conditions for each instrument. Neither instrument is practice or a second answer.
import { momentumChange } from '../physics/momentum.ts';
import { springEnergy } from '../physics/elastic.ts';

export const reboundSpeeds = [0, 1.5, 3] as const;
export const extensionsCm = [5, 10, 20] as const;
export type Variation = 'rebound' | 'stretch';
export function variationFor(id?: string): Variation | undefined {
  if (id === 'sticky-or-springy') return 'rebound';
  if (id === 'double-stretch') return 'stretch';
}
export const ballMass = 0.20, incomingSpeed = 3, stiffness = 100;
export function rebound(speed: typeof reboundSpeeds[number]) {
  const finalVelocity = speed === 0 ? 0 : -speed;
  return { finalVelocity, magnitude: Math.abs(momentumChange(ballMass, incomingSpeed, finalVelocity)) };
}
export function stretch(cm: typeof extensionsCm[number]) {
  const metres = cm / 100;
  return { force: stiffness * metres, energy: springEnergy(stiffness, metres) };
}
