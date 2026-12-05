function positionTangent(constant: number, linear: number, quadratic: number, time: number) {
  const position = (t: number) => constant + linear * t + quadratic * t * t;
  return { position, time, height: position(time), slope: linear + 2 * quadratic * time };
}

export const practiceTangent = positionTangent(15, -7, 1, 2);
export const examTangent = positionTangent(0, 0, 0.5, 4);
export type PositionTangentModel = typeof practiceTangent;

export function tangentPosition(model: PositionTangentModel, time: number, slope = model.slope) {
  return model.height + (time - model.time) * slope;
}

export function readVelocity(entry: string): number | undefined {
  const value = entry.trim().replace('−', '-').replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function gradeTangentExam(slope: number, entry: string) {
  const estimate = readVelocity(entry);
  const line = Math.abs(slope - examTangent.slope) <= 0.5;
  const velocity = estimate !== undefined && Math.abs(estimate - examTangent.slope) <= 0.5;
  return { line, velocity, marks: Number(line) + Number(velocity) };
}
