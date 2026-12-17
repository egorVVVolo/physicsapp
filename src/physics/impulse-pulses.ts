// Idealised, constant net pushes on the same trolley along a smooth track.
export type PushPulse = { label: 'A' | 'B'; force: number; duration: number };

export const comparisonPulses = [
  { label: 'A', force: 8, duration: 0.10 },
  { label: 'B', force: 4, duration: 0.20 },
] as const satisfies readonly [PushPulse, PushPulse];

export const pulseImpulse = ({ force, duration }: PushPulse): number => force * duration;
