type Point = readonly [seconds: number, netForce: number];
type Pulse = Readonly<{ points: readonly Point[]; label: string }>;
type Choice = Readonly<{ label: string; spoken?: string; correct?: true; reason: string }>;
type Question = Readonly<{ prompt: string; pulses: readonly Pulse[]; options: readonly Choice[] }>;
type Page = 'diagnose' | 'repair' | 'transfer';
export type ClinicState = Readonly<{ page: Page | 'done'; choice: number | null; checked: boolean }>;
export type ClinicAction = { kind: 'choose'; index: number } | { kind: 'submit' | 'next' | 'back' | 'reset' };

const triangle: Pulse = {
  points: [[0, 0], [0.25, 8], [0.50, 0]],
  label: 'The net force rises from zero to 8 newtons at 0.25 seconds, then returns to zero at 0.50 seconds.',
};

export const CLINIC: Record<Page, Question> = {
  diagnose: {
    prompt: 'First wrong line?',
    pulses: [triangle],
    options: [
      { label: 'Impulse = graph area', spoken: 'Line 1. Impulse equals the area under the net force versus time graph.',
        reason: 'Using the area is right. Check how the student finds it.' },
      { label: '8 × 0.50 = 4 N·s', spoken: 'Line 2. Area equals eight times zero point five zero, or four newton seconds.',
        correct: true, reason: 'Line 2 uses the full height for the whole pulse. The force rises and falls.' },
      { label: 'Δp = 4 kg·m/s right', spoken: 'Line 3. Momentum change is four kilogram metres per second to the right.',
        reason: 'The final value is wrong, but it copies an earlier number. Find where that number first appears.' },
    ],
  },
  repair: {
    prompt: 'What replaces line 2?',
    pulses: [triangle],
    options: [
      { label: '8 × 0.50 = 4 N·s', spoken: 'Eight times zero point five zero equals four newton seconds.',
        reason: 'That finds the whole rectangle. The graph only fills part of it.' },
      { label: '8 ÷ 0.50 = 16 N/s', spoken: 'Eight divided by zero point five zero equals sixteen newtons per second.',
        reason: 'Dividing gives N/s, a rate unit. Impulse needs force × time.' },
      { label: '½ × 8 × 0.50 = 2 N·s', spoken: 'One half times eight times zero point five zero equals two newton seconds.',
        correct: true, reason: 'The triangle is half the rectangle. The trolley gains 2 kg·m/s of momentum to the right.' },
    ],
  },
  transfer: {
    prompt: 'Which trolley gains more momentum?',
    pulses: [
      { points: [[0, 3], [0.40, 3]], label: 'A: a constant net force of 3 newtons for 0.40 seconds.' },
      { points: [[0, 0], [0.20, 6], [0.40, 0]], label: 'B: the net force rises from zero to 6 newtons, then returns to zero in 0.40 seconds.' },
    ],
    options: [
      { label: 'Trolley A', reason: 'A’s force is steady, but B reaches twice its height. Compare the two areas.' },
      { label: 'Same change', correct: true, reason: 'A: 3 × 0.40. B: ½ × 6 × 0.40. Both gain 1.2 kg·m/s to the right.' },
      { label: 'Trolley B', reason: 'B has a higher peak, but its force varies. Compare areas, not peaks.' },
    ],
  },
};

export function impulseOf(points: readonly Point[]): number {
  return points.slice(1).reduce((total, [t, f], i) => {
    const [prevT, prevF] = points[i];
    return total + (t - prevT) * (f + prevF) / 2;
  }, 0);
}

const ORDER = ['diagnose', 'repair', 'transfer', 'done'] as const;
export const INITIAL_CLINIC: ClinicState = { page: 'diagnose', choice: null, checked: false };

export function clinicStep(page: ClinicState['page']): number {
  return Math.min(3, ORDER.indexOf(page) + 1);
}

export function clinicReducer(state: ClinicState, action: ClinicAction): ClinicState {
  switch (action.kind) {
    case 'reset': return INITIAL_CLINIC;
    case 'back': {
      if (state.checked) return { ...state, checked: false };
      const index = ORDER.indexOf(state.page);
      return index <= 1 ? INITIAL_CLINIC : { page: ORDER[index - 1], choice: null, checked: false };
    }
    default: {
      if (state.page === 'done') return state;
      const { options } = CLINIC[state.page];
      switch (action.kind) {
        case 'choose': return !state.checked && options[action.index] ? { ...state, choice: action.index } : state;
        case 'submit': return state.choice !== null && !state.checked ? { ...state, checked: true } : state;
        case 'next':
          if (!state.checked || state.choice === null) return state;
          return options[state.choice].correct
            ? { page: ORDER[ORDER.indexOf(state.page) + 1], choice: null, checked: false }
            : { ...state, checked: false };
      }
    }
  }
}
