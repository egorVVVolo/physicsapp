// The question and the diagram use the same physical coordinates, never screen pixels.
export type FreshPoint = readonly [timeSeconds: number, positionMetres: number];

export type FreshVisual =
  | { kind: 'route'; positions: readonly number[]; positive: 'left' | 'right' }
  | {
    kind: 'position';
    points: readonly FreshPoint[];
    /** Two readable points on the supplied line, not two samples of the journey. */
    tangent?: readonly [FreshPoint, FreshPoint];
    /** Time (s) to inspect on the position graph. */
    focus?: number;
  };
