import { circleArea, youngFromGradient } from './young.ts';

// Two separate uniform, circular wires. Only the digital zero is wrong.
// Store readings as signed counts of 0.01 mm; never round an intermediate area.
const trials = {
  A: { counts: 62, zeroCounts: 2, gradient: 37.7 },
  B: { counts: 38, zeroCounts: -2, gradient: 5.8 },
} as const;
export type GaugeId = keyof typeof trials;

export function gaugeRun(id: GaugeId) {
  const { counts, zeroCounts, gradient } = trials[id]; // initial F vs extension slope in N/mm
  const length = 1.50; // m
  const reading = counts / 100;
  const zero = zeroCounts / 100;
  const corrected = (counts - zeroCounts) / 100;
  const offset = Math.abs(zeroCounts);
  function estimate(diameter: number) {
    const area = circleArea(diameter / 1000); // m²
    return { area: area * 1e6, gpa: youngFromGradient(gradient * 1000, length, area) / 1e9 };
  }
  return {
    reading, zero, corrected, gradient, length,
    options: [(counts - offset) / 100, reading, (counts + offset) / 100],
    raw: estimate(reading), fixed: estimate(corrected),
  };
}
