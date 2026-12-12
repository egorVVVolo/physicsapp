import { flightTime } from '../physics/projectile.ts';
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

// A pair is evidence for a different landing event only if both readings fit.
// These post-check cues never decide a mark or change an existing receipt.
export function trayFeedback(draft: ProjectileDraft): string | undefined {
  const time = projectileReading(draft.time, 's'), range = projectileReading(draft.range, 'm');
  if (time === undefined || range === undefined) return;
  const { releaseHeight, trayHeight, horizontalSpeed, g, landingTime, range: offset } = trayTransfer;
  const fits = (drop: number) => {
    const t = flightTime({ u: horizontalSpeed, angle: 0, h: drop }, g);
    return Math.abs(time - t) <= 0.002 && Math.abs(range - horizontalSpeed * t) <= 0.01;
  };
  if (fits(releaseHeight)) return 'At that time the ball would reach the floor without a tray. The rim is higher, so use a shorter fall.';
  if (fits(trayHeight)) return 'The tray’s height above the floor is not the drop. Measure from the release point down to the rim.';
  if (gradeProjectileReadings(draft).marks !== 2) return;
  const digits = (entry: string) => entry.replace(/[^0-9]/g, '').replace(/^0+/, '');
  if (digits(draft.time) !== digits(landingTime.toPrecision(3)) || digits(draft.range) !== digits(offset.toPrecision(3))) {
    return 'Both readings are within tolerance. Keep full precision until the end, then round each result to 3 significant figures.';
  }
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
