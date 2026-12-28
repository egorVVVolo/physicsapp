import { momentumChange, speedFromMomentum } from '../../physics/momentum.ts';
import { week, type Observation } from './model.ts';
import type { Run } from '../logic.ts';

export const reboundKey = 'progress/wph11/rebound/v1';
export const reviews = {
  sign: ['Direction after impact', 'Towards the wall is positive. The trolley comes back, so its final velocity is −0.6 m/s. Its speed is still 0.6 m/s.'],
  mass: ['Mass in kilograms', 'There are 1000 g in 1 kg. Divide 500 by 1000 to get 0.50 kg before multiplying by velocity.'],
  difference: ['Subtracting momenta', 'The trolley starts at +0.70 and ends at −0.30 kg m/s. From +0.70 to zero takes −0.70, then another −0.30 gives −1.00 kg m/s.'],
} as const;
type Topic = keyof typeof reviews;

export const tasks = [
  {
    name: 'Ball at a wall', prompt: 'A 500 g ball moves right at 6 m/s and rebounds left at 2 m/s. Right is positive. Find Δp in kg m/s.',
    answers: [-2, momentumChange(.5, 6, -2), -4000, 4],
    hint: 'Use kilograms. Which velocity points against the positive axis?',
    feedback: ['Using +2 m/s would keep the ball moving right.', '', '500 g is half a kilogram.', 'The wall pushes left, so the change points left.'],
    why: 'From +3 to −1 kg m/s, the change is −1 − 3 = −4 kg m/s.',
  },
  {
    name: 'Puck on ice', prompt: 'A 250 g puck slides left at 8 m/s. A stick sends it right at 4 m/s. Right is positive. Find Δp in kg m/s.',
    answers: [momentumChange(.25, -8, 4), -1, 3000, -3],
    hint: 'The initial velocity is negative. Subtract the initial momentum.',
    feedback: ['', 'The puck starts with negative momentum.', '250 g is a quarter of a kilogram.', 'The stick pushes right. The change is positive.'],
    why: 'From −2 to +1 kg m/s, the change is 1 − (−2) = +3 kg m/s.',
  },
  {
    name: 'A vertical catch', prompt: 'A 2 kg parcel falls at 4 m/s. During a catch its momentum changes by +6 kg m/s. Up is positive. Find its velocity at that instant in m/s.',
    answers: [0, 3, speedFromMomentum(-8 + 6, 2), 1],
    hint: 'Add the change to the starting momentum. Then divide by mass.',
    feedback: ['Stopping would take +8 kg m/s.', 'That is the velocity change.', '', 'The upward impulse has not stopped the fall yet.'],
    why: 'The momentum is −8 + 6 = −2 kg m/s. Divide by 2 kg to get −1 m/s, still downwards.',
  },
] as const;
const correct = [1, 0, 2];
type Event = { at: number; action: 'start' | 'hint' | Topic | number };
type Log = { source: number; topic?: Topic; events: Event[] };
type Phase = 'offer' | 'answer' | 'retry' | 'wait' | 'done';
export function replay(log: Log, now: number) {
  let phase: Phase = 'offer', index = 0, hinted = false, topic = log.topic;
  let last = log.source, due = 0, explanation = '';
  const rows: (Observation & { task: number })[] = [];
  if (!Number.isSafeInteger(now) || !Number.isSafeInteger(last) || last < 0 || last > now || (topic !== undefined && !Object.hasOwn(reviews, topic))
    || !Array.isArray(log.events) || log.events.length > 12) throw Error('Invalid rebound record');
  for (const { at, action } of log.events) {
    if (!Number.isSafeInteger(at) || at < last || at > now) throw Error('Invalid practice date');
    last = at;
    if (action === 'start' && (phase === 'offer' || phase === 'retry' || (phase === 'wait' && at >= due))) {
      index = phase === 'wait' ? 2 : rows.length;
      phase = 'answer';
      hinted = false;
      explanation = '';
    } else if (phase === 'offer' && typeof action === 'string' && Object.hasOwn(reviews, action) && (!topic || topic === action) && !explanation) {
      topic = action as Topic;
      explanation = reviews[topic][1];
    } else if (phase === 'answer' && action === 'hint' && !hinted) {
      hinted = true;
    } else if (phase === 'answer' && typeof action === 'number' && Number.isInteger(action) && action >= 0 && action < 4) {
      const ok = action === correct[index];
      const task = tasks[index];
      explanation = [task.feedback[action], task.why].filter(Boolean).join(' ');
      rows.push({ task: index, id: 'rebound/v1/' + index, skill: 'change', family: index === 2 ? 'recover-velocity' : 'bounce',
        format: 'recognise', at, first: hinted ? 'unknown' : ok ? 'right' : 'wrong',
        result: ok ? hinted ? 'assisted' : 'solo' : 'miss' });
      phase = index === 2 ? 'done' : index === 0 && (!ok || hinted) ? 'retry' : 'wait';
      due = at + week;
    } else throw Error('Stale rebound action');
  }
  return { phase, topic, explanation, index, hinted, due, rows };
}

export function createReboundStore(device: {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}, write: <T>(task: () => Promise<T>) => Promise<T>, latest: (started: boolean) => Promise<Run | undefined>) {
  async function load(now: number) {
    const raw = await device.getItem(reboundKey);
    const run = await latest(raw !== null);
    if (!run || !Number.isSafeInteger(run.at) || run.at > now || run.at < 0) return null;
    let log: Log;
    if (raw !== null) {
      log = JSON.parse(raw);
      if (log.source > run.at) throw Error('Practice belongs to a later run');
    } else {
      const id = 'rebound.a';
      const score = run.marks?.[id];
      const wrong = run.wrong?.[id] ?? [];
      if (!Array.isArray(score) || score.length !== 2 || score[1] !== 2 || !Array.isArray(wrong)
        || !wrong.every(chip => typeof chip === 'string') || !run.outcomes
        || !((score[0] === 1 && run.outcomes[id] === 'assisted') ||
             (score[0] === 0 && run.outcomes[id] === 'revealed'))) return null;
      const topic = wrong.includes('grams') ? 'mass' : wrong.includes('plus') ? 'sign' : undefined;
      log = { source: run.at, topic, events: [] };
    }
    return { log, ...replay(log, now) };
  }
  return {
    load: (now: number) => write(() => load(now)),
    act: (previous: Log, event: Event) => write(async () => {
      const current = await load(event.at);
      if (!current || JSON.stringify(current.log) !== JSON.stringify(previous)) throw Error('Practice changed');
      const log = { ...current.log, events: [...current.log.events, event] };
      const view = replay(log, event.at);
      await device.setItem(reboundKey, JSON.stringify(log));
      return { log, ...view };
    }),
  };
}
