// Inputs are the units printed on the instruments; use SI inside the models.
import { circleArea, stress, wireExtension, youngFromGradient } from './young.ts';
import { hookeForce, stiffnessFromPair } from './springs.ts';

const compressed = [{ length: 105, force: 6 }, { length: 90, force: 15 }];
const [a, b] = compressed;
const stop = 80;
const k = stiffnessFromPair(a.force, -a.length / 1000, b.force, -b.length / 1000);

export const stopTest = {
  compressed, stop,
  force: b.force + hookeForce(k, (b.length - stop) / 1000),
};

const diameters = [0.49, 0.51, 0.50]; // mm, three positions on this test span
const meanDiameter = diameters.reduce((s, d) => s + d, 0) / diameters.length;
const length = 2; // m
const slope = 19.6; // N/mm on fitted line
export const gaugeTest = {
  diameters, length, slope,
  modulusGPa: youngFromGradient(slope * 1000, length, circleArea(meanDiameter / 1000)) / 1e9,
};

export const press = { length: 20, load: 150, E: 1.5e9 }; // mm, N, Pa
export function compressedBlock(area: number) {
  const section = area * 1e-6; // mm² to m²
  return {
    area,
    stress: stress(press.load, section) / 1e6, // MPa
    shortening: 1000 * wireExtension(press.load, press.length / 1000, section, press.E), // mm
  };
}

// A *fresh* strip per row. Do not interpolate during a drag or treat the
// largest fully recovered test as an exact measurement of the elastic limit.
export const cycleSamples = [
  { load: 0, peak: 0, after: 0 }, // load in N; both extension readings in mm
  { load: 1, peak: 0.20, after: 0 },
  { load: 2, peak: 0.40, after: 0 },
  { load: 3, peak: 0.70, after: 0 },
  { load: 4, peak: 1.10, after: 0.20 },
  { load: 5, peak: 1.80, after: 0.70 },
];

export const failureReadings = [
  { x: 0, y: 0 }, { x: 1, y: 120 }, { x: 2, y: 150 }, // extension in mm, force in N
  { x: 4, y: 180 }, { x: 6, y: 210 }, { x: 7, y: 195 }, { x: 8, y: 150 },
];
const originalArea = .60; // mm²
export const failureMPa = stress(failureReadings.at(-1)!.y, originalArea * 1e-6) / 1e6;

export const measuredStrips = [
  { x: 0, y: 0 }, { x: 2, y: 3 }, { x: 4, y: 5 }, { x: 6, y: 6 }, // cm, N
];
export function stripWork(readings: readonly { x: number; y: number }[]) {
  return readings.slice(1).reduce((sum, next, i) => {
    const prev = readings[i];
    return sum + (next.y + prev.y) / 2 * (next.x - prev.x) / 100;
  }, 0);
}
