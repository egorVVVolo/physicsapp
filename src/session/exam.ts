// The Unit 1 exam sessions: January, May–June and October. Me counts to the first month, not an exam date.
// A session is kept as 'YYYY-MM' of its first month ('2027-01', '2027-05', '2027-10').
import { dayKey, dayNumber } from './streak.ts';

/** The first month of each session in a year (1-based), and its name. */
const SESSIONS: { month: number; start: string; end?: string }[] = [
  { month: 1, start: 'January' },
  { month: 5, start: 'May', end: 'June' },
  { month: 10, start: 'October' },
];

export type Session = { key: string; name: string };

/** The three next sessions that have not started yet, from `today` on. */
export function nextSessions(today: Date): Session[] {
  const out: Session[] = [];
  for (let y = today.getFullYear(); out.length < 3; y++) {
    for (const s of SESSIONS) {
      if (out.length === 3) break;
      const start = new Date(y, s.month - 1, 1);
      if (start <= today) continue;
      const key = `${y}-${String(s.month).padStart(2, '0')}`;
      out.push({ key, name: sessionName(key) });
    }
  }
  return out;
}

/** The session's name in words: "May–June 2027". */
export function sessionName(key: string): string {
  const [y, m] = key.split('-').map(Number);
  const session = SESSIONS.find(x => x.month === m);
  if (!session) return key;
  return `${session.start}${session.end ? '–' + session.end : ''} ${y}`;
}

/** Whole days from `today` to the 1st of the session's first month (0 once it has started). */
export function daysToExam(key: string, today: Date): number {
  return Math.max(0, dayNumber(`${key}-01`) - dayNumber(dayKey(today)));
}

export function isSessionKey(key: unknown): key is string {
  return typeof key === 'string' && /^[1-9]\d{3}-\d{2}$/.test(key)
    && SESSIONS.some(s => s.month === Number(key.slice(5)));
}

/** A target month is not an official exam date. Name the month in the countdown. */
export function examTarget(key: string | null, today: Date) {
  if (!isSessionKey(key)) return null;
  const month = SESSIONS.find(s => s.month === Number(key.slice(5)))!.start;
  const days = daysToExam(key, today);
  return {
    name: sessionName(key),
    detail: !days ? 'Change session' : `${month} starts ${days === 1 ? 'tomorrow' : 'in ' + days + ' days'}`,
  };
}
