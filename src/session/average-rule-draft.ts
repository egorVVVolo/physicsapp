import { cartWait } from '../physics/cart-wait.ts';

// A bookmark, not an answer receipt. Students can freely change their prediction.
export type GatePick = 'higher' | 'same' | 'lower';
export type GateDraft = { phase: 'predict'; picked?: GatePick }
  | { phase: 'paused'; picked: GatePick; at: number }
  | { phase: 'result'; picked: GatePick; original: boolean };
export type AverageRuleDraft = { phase: 'data' } | GateDraft;
export const isGatePick = (v: unknown): v is GatePick => v === 'higher' || v === 'same' || v === 'lower';

export function readAverageRuleDraft(value: unknown): AverageRuleDraft | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const { phase, picked, at, original } = value as Record<string, unknown>;
  if (phase === 'data') return { phase };
  if (phase === 'predict' && picked === undefined) return { phase };
  if (!isGatePick(picked)) return;
  if (phase === 'predict') return { phase, picked };
  if (phase === 'paused' && typeof at === 'number' && Number.isFinite(at) && at >= 0 && at <= cartWait.finish)
    return { phase, picked, at };
  if (phase === 'result' && typeof original === 'boolean') return { phase, picked, original };
}
