import { observerTransfer as rig } from '../physics/relative-motion.ts';
import { checkMeasurement } from './measurement.ts';

/** Accept either a signed number beside the printed unit, or an explicitly qualified velocity.
 * Only classify after Check. A matching distractor suggests a useful comparison, not a diagnosis. */
export function courierPrediction(raw: string) {
  const input = raw.trim().replace(/−/g, '-').replace(',', '.');
  const match = input.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(.*)$/i);
  if (!match || !Number.isFinite(Number(match[1]))) return 'format';
  const qualified = match[2] ? input : input + ' m/s';
  const matches = (value: number) => checkMeasurement(qualified, { value, unit:'m/s', tolerance:0.001 });
  if (!matches(Number(match[1]))) return 'unit';
  if (matches(rig.bodyPlatformVelocity)) return 'correct';
  if (matches(rig.bodyRelativeVelocity)) return 'cart-reading';
  if (matches(-rig.bodyPlatformVelocity)) return 'sign';
  const sum = Math.abs(rig.bodyRelativeVelocity) + Math.abs(rig.observerVelocity);
  if (matches(sum) || matches(-sum)) return 'sum-speeds';
  return 'other';
}
