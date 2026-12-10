export const firstLeg = 5;
export const secondLeg = 3;

export function sweepResultant(angle: number) {
  'worklet';
  const radians = (angle * Math.PI) / 180;
  const east = firstLeg + secondLeg * Math.cos(radians);
  const north = angle === 0 || angle === 180 ? 0 : secondLeg * Math.sin(radians);
  return { east, north, length: Math.hypot(east, north) };
}

export function verdictForLength(length: number) {
  if (Math.abs(length - sweepResultant(180).length) <= 0.001) return { kind: 'correct', angle: 180 } as const;
  if (Math.abs(length - sweepResultant(0).length) <= 0.001) return { kind: 'sum', angle: 0 } as const;
  if (Math.abs(length - sweepResultant(90).length) <= 0.035) return { kind: 'rightAngle', angle: 90 } as const;
  return { kind: length < sweepResultant(180).length ? 'tooShort' : 'other', angle: 90 } as const;
}
