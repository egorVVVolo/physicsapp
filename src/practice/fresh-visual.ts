// The question and the diagram use the same physical coordinates, never screen pixels.
export type FreshPoint = readonly [timeSeconds: number, positionMetres: number];

type Cart = { kg: number; velocity: number };
type Load = { force: number | null; arm: number };
type Reading = { label: string; value: number };

export type PhysicsVisual =
  // Direction is given by the field name. All forces are **magnitudes** in N.
  | { kind: 'forces'; axis: 'horizontal' | 'vertical'; negative: number | null; positive: number | null; kg?: number; shape?: 'ring'; result?: string }
  // Right is positive for work (N, m) and for the cart velocities (m/s).
  | { kind: 'work'; force: number; distance: number }
  | { kind: 'carts'; left: Cart; right: Cart; target?: 'zero' }
  // Downward forces in N at distances in m from the pivot.
  | { kind: 'balance'; left: Load; right: Load; balanced?: boolean; leftAfter?: number }
  | { kind: 'bars'; unit: string; entries: readonly [Reading, Reading] | readonly [Reading, Reading, Reading]; result?: string }
  | { kind: 'extension'; unit: 'mm' | 'cm' | 'm'; points: readonly (readonly [extension: number, forceN: number])[]; shade?: boolean; result?: string }
  | { kind: 'cylinder'; before: number; after: number } // cm³
  | { kind: 'fall'; gap: number; times: readonly [number, number, number] }; // cm and s

export type FreshVisual =
  | PhysicsVisual
  | {
    kind: 'route';
    positions: readonly number[];
    positive: 'left' | 'right';
    /** Relabel the same physical marks from the turn only in the worked view. */
    originAtTurn?: boolean;
  }
  | {
    kind: 'position';
    points: readonly FreshPoint[];
    /** Two readable points on the supplied line, not two samples of the journey. */
    tangent?: readonly [FreshPoint, FreshPoint];
    /** Time (s) to inspect on the position graph. */
    focus?: number;
  };
