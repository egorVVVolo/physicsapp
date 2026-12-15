import { unitOneCheck as bank, type CheckQuestion } from '../content/diagnostic/unit-one.ts';

// Separate from graded lessons and fresh practice. Settings' "Reset progress"
// clears this key too. No scores, profile or answer text are saved.
export const READINESS_KEY = 'progress/readiness/unit-one/v1';
type Answer = { readonly id: string; readonly first: string; readonly second?: string };
export type Checkpoint = {
  readonly stage: 'pick' | 'hint' | 'retry' | 'settled' | 'complete';
  readonly answers: readonly Answer[];
  readonly choice: string | null;
};
export type CheckAction = { type: 'pick'; choice: string } | { type: 'check' | 'retry' | 'next' };
export const initialCheck: Checkpoint = { stage: 'pick', answers: [], choice: null };

export function checkIndex(s: Checkpoint) {
  return s.stage === 'pick' || s.stage === 'complete' ? s.answers.length : s.answers.length - 1;
}

export function moveCheck(s: Checkpoint, action: CheckAction): Checkpoint {
  return move(s, action, bank);
}

// An extra case gets its own, in-memory attempt. The original receipt
// still has six questions, in its original order.
export function moveCase(s: Checkpoint, action: CheckAction, item: CheckQuestion): Checkpoint {
  return move(s, action, [item]);
}

function move(s: Checkpoint, action: CheckAction, questions: readonly CheckQuestion[]): Checkpoint {
  const index = checkIndex(s);
  const item = questions[index];
  if (!item) return s;
  if (action.type === 'next') {
    if (s.stage !== 'settled') return s;
    return { ...s, stage: s.answers.length === questions.length ? 'complete' : 'pick' };
  }
  if (action.type === 'retry') return s.stage === 'hint' ? { ...s, stage: 'retry' } : s;
  if (s.stage !== 'pick' && s.stage !== 'retry') return s;
  const previous = s.answers[index];
  if (action.type === 'pick') {
    if (action.choice === s.choice || action.choice === previous?.first ||
      !item.options.some(o => o.id === action.choice)) return s;
    return { ...s, choice: action.choice };
  }
  if (!s.choice) return s;
  return {
    stage: !previous && s.choice !== item.correctId ? 'hint' : 'settled',
    answers: previous
      ? [...s.answers.slice(0, index), { ...previous, second: s.choice }]
      : [...s.answers, { id: item.id, first: s.choice }],
    choice: null,
  };
}

const priority = { review: 0, helped: 1, independent: 2 };
export function checkResult(s: Checkpoint) {
  if (s.stage !== 'complete') return null;
  const rows = s.answers.map((answer, i) => {
    const item = bank[i];
    const status: keyof typeof priority = answer.first === item.correctId ? 'independent'
      : answer.second === item.correctId ? 'helped' : 'review';
    return { item, answer, status };
  });
  rows.sort((a, b) => priority[a.status] - priority[b.status]);
  return { rows, independent: rows.filter(row => row.status === 'independent').length };
}

export function writeCheck(state: Checkpoint) {
  return JSON.stringify({ order: bank.map(item => item.id), state });
}

// Replaying at most two picks per item validates eligibility, first attempts,
// the current question and even a draft made just after opening a hint.
export function readCheck(raw: string | null): Checkpoint {
  if (raw === null) return initialCheck;
  if (raw.length > 8192) throw Error('Oversized check');
  const saved = JSON.parse(raw)?.state as Checkpoint;
  if (!Array.isArray(saved?.answers) || saved.answers.length > bank.length) throw Error('Invalid check');
  let s = initialCheck;
  const submit = (choice: string) => moveCheck(moveCheck(s, { type: 'pick', choice }), { type: 'check' });
  for (const [i, answer] of saved.answers.entries()) {
    s = submit(answer.first);
    if (answer.second !== undefined || (i === saved.answers.length - 1 && saved.stage === 'retry')) {
      s = moveCheck(s, { type: 'retry' });
      if (answer.second !== undefined) s = submit(answer.second);
    }
    if (i < saved.answers.length - 1 || saved.stage === 'complete' || saved.stage === 'pick') {
      s = moveCheck(s, { type: 'next' });
    }
  }
  if (saved.choice !== null) s = moveCheck(s, { type: 'pick', choice: saved.choice });
  if (writeCheck(s) !== raw) throw Error('Invalid or outdated check');
  return s;
}

type IO = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> };
export class ReadinessChanged extends Error {}

export function createReadinessStore(io: IO, serialize: <T>(task: () => Promise<T>) => Promise<T>) {
  const current = async () => readCheck(await io.getItem(READINESS_KEY));
  return {
    load: () => serialize(current),
    save: (previous: Checkpoint, next: Checkpoint) => serialize(async () => {
      const existing = writeCheck(await current());
      const value = writeCheck(next);
      if (existing === value) return; // lost write acknowledgement
      if (existing !== writeCheck(previous)) throw new ReadinessChanged();
      await io.setItem(READINESS_KEY, value);
    }),
  };
}
