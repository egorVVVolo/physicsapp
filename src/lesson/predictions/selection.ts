import type { Fig, PredictScreen } from '../../content/types.ts';

export type PredictionFamily = 'force' | 'mechanics' | 'matter';

// Keep these exact three-part identities separate from archival or later screens
// that happen to draw the same apparatus. The two crate predictions differ.
const hooks: Readonly<Record<string, readonly [kind: Fig['kind'], family: PredictionFamily]>> = {
  'free-body': ['crate', 'force'],
  'f-ma': ['crate', 'force'],
  'normal-reaction': ['lift', 'force'],
  'terminal-velocity': ['fall', 'force'],
  'momentum': ['wall', 'mechanics'],
  'collisions': ['collide', 'mechanics'],
  'moments': ['spanner', 'mechanics'],
  'balance': ['broom', 'mechanics'],
  'work': ['platform', 'mechanics'],
  'ke-gpe': ['kinetic', 'mechanics'],
  'conservation': ['cliff', 'mechanics'],
  'power': ['ride', 'mechanics'],
  'density-upthrust': ['tank', 'matter'],
  'viscosity': ['tube', 'matter'],
  'hooke': ['spring', 'matter'],
  'young': ['wire', 'matter'],
  'material-graphs': ['material', 'matter'],
  'strain-energy': ['launcher', 'matter'],
};

export function predictionFamily(lessonId: string, screen: Pick<PredictScreen, 'id' | 'fig'>): PredictionFamily | undefined {
  if (screen.id !== 'hook' || !screen.fig || !Object.hasOwn(hooks, lessonId)) return;
  const [kind, family] = hooks[lessonId];
  return screen.fig.kind === kind ? family : undefined;
}

export function usesCompactPrediction(width: number, usableHeight: number, fontScale: number) {
  return width < 380 || (width <= 520 && (usableHeight < 720 || fontScale > 1.2));
}
