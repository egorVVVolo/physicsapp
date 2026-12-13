import { dayKey, dayNumber } from '../session/streak.ts';

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number) => String(n).padStart(2, '0');

/** Separate attempts at the same skill without exposing the internal session ID. */
export function resultDate(at: number, now: Date): string | undefined {
  const date = new Date(at);
  if (!Number.isFinite(date.getTime())) return undefined;
  const daysAgo = dayNumber(dayKey(now)) - dayNumber(dayKey(date));
  const year = date.getFullYear() === now.getFullYear() ? '' : ' ' + date.getFullYear();
  const day = daysAgo === 0 ? 'Today' : daysAgo === 1 ? 'Yesterday' : date.getDate() + ' ' + months[date.getMonth()] + year;
  return day + ', ' + two(date.getHours()) + ':' + two(date.getMinutes());
}
