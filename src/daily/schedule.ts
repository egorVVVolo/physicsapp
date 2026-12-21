import { DAILY_LABS, type DailyLab } from './catalog.ts';

const DAY_MS = 86_400_000;
const PILOT_START = Date.UTC(2026, 11, 21) / DAY_MS;

export type DailyLabDay = Readonly<{ dayKey: string; lab: DailyLab; tomorrow: Date }>;

/** Read local calendar parts first. Map those parts to a UTC ordinal so DST never
 * causes repeated/skipped catalog slots just because a day is 23 or 25 hours. */
export function dailyLabFor(date: Date): DailyLabDay {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  const dayKey = `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  // setUTCFullYear is deliberate: Date.UTC treats years 0–99 as 1900–1999.
  const ordinal = new Date(0).setUTCFullYear(year, month, day) / DAY_MS;
  const index = ((ordinal - PILOT_START) % DAILY_LABS.length + DAILY_LABS.length) % DAILY_LABS.length;
  const tomorrow = new Date(date.getTime());
  tomorrow.setDate(day + 1);
  tomorrow.setHours(0, 0, 0, 0);
  return { dayKey, lab: DAILY_LABS[index], tomorrow };
}
