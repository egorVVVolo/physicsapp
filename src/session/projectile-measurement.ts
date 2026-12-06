import { trayTransfer } from '../physics/projectile-lesson.ts';

export type ProjectileDraft = { time: string; range: string };

export function projectileReading(value: string, unit: 's' | 'm'): number | undefined {
  const match = /^(\+?(?:\d+(?:[.,]\d*)?|[.,]\d+))\s*([sm])?$/.exec(value.trim());
  if (!match) return undefined;
  const [, number, suffix] = match;
  if (suffix !== undefined && suffix !== unit) return undefined;
  const parsed = Number(number.replace(',', '.'));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export function gradeProjectileReadings(draft: ProjectileDraft) {
  const time = projectileReading(draft.time, 's');
  const range = projectileReading(draft.range, 'm');
  const timeMark = time !== undefined && Math.abs(time - trayTransfer.landingTime) <= 0.002 + 1e-12;
  const rangeMark = range !== undefined && Math.abs(range - trayTransfer.range) <= 0.01 + 1e-12;
  return { time: timeMark, range: rangeMark, marks: Number(timeMark) + Number(rangeMark) };
}

export function readProjectileDraft(saved?: string): ProjectileDraft {
  if (saved !== undefined) {
    try {
      const parsed: unknown = JSON.parse(saved);
      if (parsed !== null && typeof parsed === 'object'
        && 'time' in parsed && typeof parsed.time === 'string'
        && 'range' in parsed && typeof parsed.range === 'string') {
        return { time: parsed.time, range: parsed.range };
      }
    } catch {
      // Invalid draft JSON starts with empty inputs.
    }
  }
  return { time: '', range: '' };
}
