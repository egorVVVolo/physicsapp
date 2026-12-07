import { routeTransfer } from '../physics/vector-lesson.ts';

export type VectorDraft = { magnitude: string; heading: string };

export function vectorReading(entry: string, unit: 'm' | '°'): number | undefined {
  const match = /^([+]?(?:\d+(?:[.,]\d*)?|[.,]\d+))\s*(m|°|deg)?$/.exec(entry.trim());
  if (!match) return undefined;
  const [, number, suffix] = match;
  if (suffix && (unit === 'm' ? suffix !== 'm' : suffix !== '°' && suffix !== 'deg')) return undefined;
  const value = Number(number.replace(',', '.'));
  if (!Number.isFinite(value) || value < 0 || (unit === '°' && value > 360)) return undefined;
  return value;
}

export function gradeVectorReadings({ magnitude, heading }: VectorDraft) {
  const length = vectorReading(magnitude, 'm');
  const angle = vectorReading(heading, '°');
  const lengthMark = length !== undefined && Math.abs(length - routeTransfer.magnitude) <= 0.3 + 1e-12;
  const targetHeading = routeTransfer.headingDegrees;
  const angleMark = angle !== undefined && targetHeading !== null && Math.abs(angle - targetHeading) <= 4 + 1e-12;
  return { magnitude: lengthMark, heading: angleMark, marks: Number(lengthMark) + Number(angleMark) };
}

/** The common acute answer is valid from west, but the question asks for the east reference. */
export function usedWestReference(entry: string): boolean {
  const reading = vectorReading(entry, '°');
  const target = routeTransfer.headingDegrees;
  return reading !== undefined && target !== null && target > 90 && target < 180
    && Math.abs(reading - (180 - target)) <= 4 && Math.abs(reading - target) > 4;
}

export function readVectorDraft(saved: string | undefined): VectorDraft {
  if (saved !== undefined) {
    try {
      const parsed: unknown = JSON.parse(saved);
      if (parsed !== null && typeof parsed === 'object'
        && 'magnitude' in parsed && typeof parsed.magnitude === 'string'
        && 'heading' in parsed && typeof parsed.heading === 'string') {
        return { magnitude: parsed.magnitude, heading: parsed.heading };
      }
    } catch {
      // Invalid draft JSON starts with empty inputs.
    }
  }
  return { magnitude: '', heading: '' };
}
