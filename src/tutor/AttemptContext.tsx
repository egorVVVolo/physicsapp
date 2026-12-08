import { createContext, useContext, useState, type ReactNode } from 'react';
import type { GateEquation, FormulaValues } from '@/physics/braking-formula';

// In-memory navigation only. Neither lesson values nor homework become route params.
export type TutorAttempt = {
  status: 'correct' | 'incorrect';
  equation?: GateEquation;
  values: FormulaValues;
  answer: string;
};

const AttemptContext = createContext<{
  attempt: TutorAttempt | null;
  setAttempt: (attempt: TutorAttempt | null) => void;
} | null>(null);

export function TutorAttemptProvider({ children }: { children: ReactNode }) {
  const [attempt, setAttempt] = useState<TutorAttempt | null>(null);
  return <AttemptContext.Provider value={{ attempt, setAttempt }}>{children}</AttemptContext.Provider>;
}

export function useTutorAttempt() {
  return useContext(AttemptContext);
}
