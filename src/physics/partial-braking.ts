import { brakingDistance, speedAfter } from './kinematics.ts';

// Use d for length and u for speed. Slowing from 1u to rest in 1d fixes 2a = −1.
export const brakeRun = { s0: 0, u: 3, a: -0.5 };
export const targetSpeed = 1;
const stop = brakingDistance(brakeRun.u, brakeRun.a);
const correct = (targetSpeed ** 2 - brakeRun.u ** 2) / (2 * brakeRun.a);
const near = (a: number, b: number) => Math.abs(a - b) <= 0.001;

export function readBrakeDistance(text: string) {
  const match = text.trim().replace(/−/g,'-').replace(',','.').match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(.*)$/i);
  if (!match || !Number.isFinite(Number(match[1]))) return { error:'format' } as const;
  if (match[2] && match[2].toLowerCase() !== 'd') return { error:'unit' } as const;
  const value = Number(match[1]);
  if (value < 0) return { error:'negative' } as const;
  return {value} as const;
}

export function brakingGate(gate: number) {
  const cart = Math.min(gate, stop);
  const speed = speedAfter(brakeRun.u, brakeRun.a, cart)!;
  const time = (speed - brakeRun.u) / brakeRun.a;
  const kind = near(gate,correct) ? 'correct' : gate === stop ? 'fullStop'
    : gate > stop ? 'beyondStop' : near(gate,brakeRun.u - targetSpeed) ? 'linear'
    : near(gate,(brakeRun.u - targetSpeed) ** 2) ? 'squareDrop' : gate < correct ? 'short' : 'long';
  return { gate, cart, speed, time, kind } as const;
}
