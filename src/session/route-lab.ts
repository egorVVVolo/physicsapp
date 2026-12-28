import { alternate, blocks, type Block } from '../content/route-lab.ts';

export const week = 7 * 86400000;
export const modes = ['Full', 'Support', 'Challenge'] as const;
export type Mode = (typeof modes)[number];
export const tasks = ['practice', 'retry', 'final', 'alternate', 'later'] as const;
type Task = (typeof tasks)[number];
type Page = 'predict' | 'preview' | 'observe' | Task | 'done';
type Attempt = { task: Task; value: number; at: number; helped: boolean; correct: boolean };
export type Run = {
  page: Page;
  mode: Mode;
  draft: string;
  attempts: Attempt[];
  prediction?: { choice: number; at: number };
  help?: string;
  feedback?: boolean;
  extension?: number;
};
export const initial = (): Run => ({ page: 'predict', mode: 'Full', draft: '', attempts: [] });
export function recommendation(b: Block, r: Run, now: number) {
  const p = r.prediction;
  if (!p || now < p.at || now - p.at >= week) return 'No recent prediction. Start with the full explanation.';
  return p.choice === b.correct
    ? 'Your prediction fits. Try the new problem directly if you like.'
    : 'Compare the two cases with extra guidance.';
}
export function parseNumber(text: string) {
  const s = text.trim().replace('−', '-').replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s) || !Number.isFinite(Number(s))) return;
  return Number(s);
}
export function ready(r: Run, now: number) {
  const last = r.attempts.at(-1);
  return (
    r.page === 'done' &&
    !!last &&
    (last.task === 'final' || last.task === 'alternate') &&
    last.at > 0 &&
    now - last.at >= week &&
    !r.attempts.some((a) => a.task === 'later')
  );
}
export function current(r: Run) {
  return tasks.find((t) => t === r.page);
}
export function history(r: Run) {
  return r.attempts.filter((a) => a.task === r.page);
}
export function problem(b: Block, task: Task) {
  if (task === 'alternate' && b.id !== 'momentum') throw Error('Unknown example');
  return task === 'alternate' ? alternate : b[task];
}
export function another(b: Block, r: Run) {
  return (
    r.page === 'done' &&
    b.id === 'momentum' &&
    r.attempts.some((a) => a.task === 'final' && (!a.correct || a.helped)) &&
    !r.attempts.some((a) => a.task === 'alternate' || a.task === 'later')
  );
}
export function submit(b: Block, r: Run, now: number): Run {
  const task = current(r),
    value = parseNumber(r.draft);
  if (!task || value === undefined || r.feedback) return r;
  const helped = !!r.help || history(r).length > 0;
  const correct = value === Number(problem(b, task)[2].toPrecision(12));
  return { ...r, feedback: true, attempts: [...r.attempts, { task, value, at: now, correct, helped }] };
}
export function move(r: Run, page: Page): Run {
  return { ...r, page, draft: '', feedback: false, help: undefined };
}
export function advance(r: Run, now: number): Run {
  switch (r.page) {
    case 'observe':
      return move(r, r.mode === 'Challenge' ? 'final' : 'practice');
    case 'done':
      return ready(r, now) ? move(r, 'later') : r;
    case 'practice':
    case 'retry':
    case 'alternate':
    case 'final':
    case 'later': {
      if (!r.feedback) return r;
      const tries = history(r);
      if (!tries.at(-1)?.correct && tries.length < 2) return r;
      if (r.page === 'practice' && tries.some((a) => !a.correct)) return move(r, 'retry');
      return move(r, r.page === 'practice' || r.page === 'retry' ? 'final' : 'done');
    }
    default:
      return r;
  }
}
export const probes = [
  ['Final momentum', 'That describes the end only. Compare the end with the start.'],
  ['Initial minus final', 'Read the timeline forward. Take the starting value away from the ending value.'],
  ['Size of the change', 'Magnitude loses direction. Which way does the velocity move on the number line?'],
  ['Mass in grams', 'Convert grams to kilograms before multiplying.'],
  [
    'Final minus initial',
    'Keep brackets around signed velocities. Check the subtraction before multiplying by mass.',
  ],
  ['Something else', 'Draw each velocity on the same axis. Compare their positions before calculating.'],
] as const;
export type Book = { revision: 1; runs: Record<string, Run>; goal?: string; budget?: string; active?: string };
const validTime = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n > 0;
export function restore(raw: string | null): Book {
  if (raw === null) return { revision: 1, runs: {} };
  const data: Book = JSON.parse(raw);
  if (
    data?.revision !== 1 ||
    !data.runs ||
    typeof data.runs !== 'object' ||
    Array.isArray(data.runs) ||
    [data.goal, data.budget, data.active].some((x) => x !== undefined && typeof x !== 'string')
  )
    throw Error('Unknown save');
  for (const [id, r] of Object.entries(data.runs)) {
    const b = blocks.find((b) => b.id === id);
    if (
      !b ||
      (id !== 'momentum' &&
        (r?.page === 'alternate' ||
          (Array.isArray(r?.attempts) && r.attempts.some((a) => a?.task === 'alternate')))) ||
      !r ||
      (r.extension !== undefined && ![0, 1].includes(r.extension)) ||
      !modes.includes(r.mode) ||
      typeof r.draft !== 'string' ||
      !['predict', 'preview', 'observe', 'done', ...tasks].includes(r.page) ||
      (r.help !== undefined && typeof r.help !== 'string') ||
      (r.feedback !== undefined && typeof r.feedback !== 'boolean') ||
      (r.prediction !== undefined &&
        (!r.prediction || ![0, 1].includes(r.prediction.choice) || !validTime(r.prediction.at))) ||
      !Array.isArray(r.attempts) ||
      !r.attempts.every(
        (a) =>
          a &&
          tasks.includes(a.task) &&
          validTime(a.at) &&
          Number.isFinite(a.value) &&
          typeof a.helped === 'boolean' &&
          typeof a.correct === 'boolean',
      ) ||
      (r.feedback && !history(r).length)
    )
      throw Error('Unreadable practice');
  }
  return data;
}
