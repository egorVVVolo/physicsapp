import { position, type Motion } from './kinematics.ts';

export type Carrier = 'A' | 'B';
export type GraphPoint = { time: number; position: number };

export const carriers = {
  A: { s0: -6, u: 2, a: 0 },
  B: { s0: 6, u: -1, a: 0 },
} satisfies Record<Carrier, Motion>;

export const endTime = 6;

const meetingTime = (carriers.B.s0 - carriers.A.s0) / (carriers.A.u - carriers.B.u);
export const meeting: GraphPoint = { time: meetingTime, position: position(meetingTime, carriers.A) };

export function isEndpoint(carrier: Carrier, value: number) {
  return value === position(endTime, carriers[carrier]);
}

export function isMeeting(point: GraphPoint) {
  return point.time === meeting.time && point.position === meeting.position;
}

export const afterMeeting = meeting.time + 1;

export function railReading(time: number): Record<Carrier, number> {
  return { A: position(time, carriers.A), B: position(time, carriers.B) };
}

/** At the learner’s own time, which trace(s) actually pass through their mark? */
export function inspectMark(point: GraphPoint): 'both' | 'height' | Carrier | 'neither' {
  const { A, B } = railReading(point.time);
  if (A === B) return A === point.position ? 'both' : 'height';
  if (A === point.position) return 'A';
  if (B === point.position) return 'B';
  return 'neither';
}
