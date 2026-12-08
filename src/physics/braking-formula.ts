import { speedAfter } from './kinematics.ts';

export const exitGate = { initial: 8, deceleration: 2, length: 4, decimals: 1, tolerance: 0.051 };
export type Quantity = 'u' | 'a' | 's' | 't';
export type GateEquation = 'distance' | 'acceleration' | 'mean';
export type FormulaValues = Partial<Record<Quantity, string>>;

export const gateEquations: readonly { id: GateEquation; needs: readonly Quantity[] }[] = [
  { id: 'acceleration', needs: ['u', 'a', 't'] },
  { id: 'distance', needs: ['u', 'a', 's'] },
  { id: 'mean', needs: ['u', 's', 't'] },
];

function numberFrom(input: string | undefined) {
  const clean = input?.trim().replace('−', '-').replace(',', '.') ?? '';
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

export function evaluateGateFormula(id: GateEquation, values: FormulaValues) {
  const equation = gateEquations.find(e => e.id === id)!;
  const chosen = equation.needs.map(key => numberFrom(values[key]));
  if (chosen.some(n => n === null)) return { kind: 'incomplete' } as const;
  const [u, second, third] = chosen as number[];
  if (id === 'mean' && third === 0) return { kind: 'zero-denominator' } as const;
  const value = id === 'distance' ? Math.sqrt(u ** 2 + 2 * second * third)
    : id === 'acceleration' ? u + second * third : 2 * second / third - u;
  return Number.isFinite(value)
    ? { kind: 'result', value, rounded: value.toFixed(exitGate.decimals) } as const
    : { kind: 'non-real' } as const;
}

export function gateResponseHint(entry: string) {
  const value = numberFrom(entry.replace(/\s*m\s*(?:\/\s*s|s[⁻-][¹1])\s*$/i, ''));
  if (value === null) return undefined;
  const { initial, deceleration, length, tolerance } = exitGate;
  const close = (n: number) => Math.abs(value - n) <= tolerance;
  if (close(speedAfter(initial, deceleration, length)!)) {
    return 'The cart slows down. Look at the positive direction of travel: should the acceleration point with it or against it?';
  }
  if (close(initial ** 2 - 2 * deceleration * length)) return 'Check what your expression gives: a velocity or a velocity squared?';
  if (close(initial - deceleration * length)) return 'The gates are separated by a distance, not a time. Check how you used that number.';
  if (close(-speedAfter(initial, -deceleration, length)!)) return 'This asks for speed, which is a magnitude. Check the sign of the value you entered.';
  return 'Check that your equation uses the quantities given between the gates, with signs along one axis.';
}
