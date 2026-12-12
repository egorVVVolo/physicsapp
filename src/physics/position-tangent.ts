import { readGraphValue as readVelocity } from './graph-reading.ts';

export { readVelocity };

function positionTangent(constant: number, linear: number, quadratic: number, time: number) {
  const position = (t: number) => constant + linear * t + quadratic * t * t;
  return { position, time, height: position(time), slope: linear + 2 * quadratic * time };
}

export const practiceTangent = positionTangent(15, -7, 1, 2);
export const examTangent = positionTangent(0, 0, 0.5, 4);
export type PositionTangentModel = typeof practiceTangent;

// The same two times give different readings on the curve and on its tangent.
export const practiceTimes = [0, 3] as const;
export const practiceAverage = (practiceTangent.position(practiceTimes[1]) - practiceTangent.position(practiceTimes[0]))
  / (practiceTimes[1] - practiceTimes[0]);

export function tangentPosition(model: PositionTangentModel, time: number, slope = model.slope) {
  return model.height + (time - model.time) * slope;
}

// These are exact readings from the marked tangent, not the learner's
// approximate line. The assessed construction keeps its own tolerance.
export function tangentReading(value: number) {
  if (value === practiceTangent.slope) return 'correct';
  if (value === practiceAverage) return 'secant';
  if (value === -practiceTangent.slope) return 'sign';
  if (value === practiceTangent.height) return 'height';
  if (value === practiceTangent.slope * (practiceTimes[1] - practiceTimes[0])) return 'change';
  return 'other';
}

export function gradeTangentExam(slope: number, entry: string) {
  const estimate = readVelocity(entry);
  const line = Math.abs(slope - examTangent.slope) <= 0.5;
  const velocity = estimate !== undefined && Math.abs(estimate - examTangent.slope) <= 0.5;
  return { line, velocity, marks: Number(line) + Number(velocity) };
}
