import { passingFrame, trainPass } from './relative-motion.ts';

export const overtakeWindow = {
  first: 0, last: 2 * trainPass.duration,
  left: -trainPass.length, right: 2 * trainPass.length,
} as const;

/** A single position axis in the riding cyclist's frame. East stays positive. */
export function overtakeSnapshot(elapsed: number) {
  if (!Number.isFinite(elapsed) || elapsed < overtakeWindow.first || elapsed > overtakeWindow.last) return undefined;
  const ground = passingFrame(elapsed);
  const rear = ground.rear - ground.cyclist;
  const front = ground.front - ground.cyclist;
  const position = rear < 0 ? 'behind' : rear > 0 ? 'ahead' : 'level';
  return { elapsed, rear, front, cyclist: 0, position } as const;
}

/** Limit only the label's precision; do not round the physical positions. */
export function overtakeReading(value: number, precision: number, signed = false) {
  const reading = Number(value.toFixed(precision));
  const approximate = Math.abs(reading - value) > 1e-10;
  const sign = reading < 0 ? '−' : reading > 0 && signed ? '+' : '';
  return (approximate ? '≈' : '') + sign + Math.abs(reading);
}
