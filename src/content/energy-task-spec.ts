/** Measured inputs and conceptual diagrams only. Nothing here carries a sealed answer. */
export type EnergyEvidence = { kind: 'energyTask' } & (
  | { scene: 'orbit' | 'ramps' | 'lift' }
  | { scene: 'mower'; angle: number; force: number; distance: number }
  | { scene: 'motor-boost'; mass: number; speed: number; work: number }
  | { scene: 'return-tug'; angle: number; force: number; distance: number; drag: number }
  | { scene: 'buffer-strip'; mass: number; speed: number; rise: number; distance: number; drag: number }
  | { scene: 'pump-audit'; input: number; heating: number; sound: number }
  | { scene: 'parking'; rise: number; route: number }
  | { scene: 'vehicles'; massRatio: number; speedRatio: number }
  | { scene: 'bowl'; mass: number; speed: number }
  | { scene: 'serve'; mass: number; kinetic: number }
  | { scene: 'coasting'; mass: number; path: number; drop: number; start: number; end: number }
  | { scene: 'skater'; speed: number }
  | { scene: 'engine'; input: number; output: number; speed: number }
);
