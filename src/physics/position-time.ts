export type PositionSample = { time: number; position: number };

export function checkPlotPoint(expected: PositionSample, point: PositionSample) {
  return { time: point.time === expected.time, position: point.position === expected.position };
}

export const risingTrace: readonly PositionSample[] = [
  { time: 0, position: 2 },
  { time: 2, position: 6 },
  { time: 4, position: 10 },
];

export const stoppingTrace: readonly PositionSample[] = [
  risingTrace[0], risingTrace[1],
  { time: 4, position: 6 },
  { time: 6, position: 2 },
];

// Readings either side of the turn, on two different straight parts of the trace.
export const inspectionTrace = [
  { time: 0, position: 2 },
  { time: 2, position: 4 },
  { time: 4, position: 6 },
  { time: 5, position: 4 },
  { time: 6, position: 2 },
] as const satisfies readonly PositionSample[];

export function positionInterval(start: PositionSample, end: PositionSample) {
  const displacement = end.position - start.position;
  const elapsed = end.time - start.time;
  return { displacement, elapsed, velocity: displacement / elapsed };
}

export function positionAt(trace: readonly PositionSample[], time: number): number {
  'worklet';
  if (time <= trace[0].time) return trace[0].position;
  for (let i = 1; i < trace.length; i++) {
    const end = trace[i];
    if (time <= end.time) {
      const start = trace[i - 1];
      const progress = (time - start.time) / (end.time - start.time);
      return start.position + (end.position - start.position) * progress;
    }
  }
  return trace[trace.length - 1].position;
}
