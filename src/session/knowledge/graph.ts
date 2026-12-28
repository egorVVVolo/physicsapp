// Edges are suggestions for a follow-up check. Never transfer marks along them.
export const graph = {
  direction: ['Velocity direction', [], 'Which way is positive?'],
  speed: ['Average speed', [], 'Divide the whole distance by the whole time.'],
  stop: ['Waiting time', ['speed'], 'Does the journey clock stop when the wheels stop?'],
  slope: ['Acceleration from a graph', ['direction'], 'Compare the change in velocity with the elapsed time.'],
  area: ['Signed area', ['direction'], 'Which part lies below the time axis?'],
  distance: ['Distance from a graph', ['area'], 'Add the lengths of both legs.'],
  momentum: ['Momentum', ['direction'], 'Use kilograms and a signed velocity.'],
  change: ['Change in momentum', ['momentum'], 'Subtract the initial momentum from the final momentum.'],
  total: ['Total momentum', ['momentum'], 'Give both velocities signs on the same axis.'],
} as const;
export type Skill = keyof typeof graph;
export const skills = Object.keys(graph) as Skill[];
export const pilots = ['average-speed', 'velocity-graph', 'momentum'] as const;
export type Pilot = typeof pilots[number];
export type Format = 'recognise' | 'guided' | 'apply';
export type Binding = readonly [Skill, string, Format, number];

// A question in a pre-filled equation can demonstrate substitution, not method selection.
// Rebound and tennis are the same physical family, even with different input controls.
export const checks: Record<Pilot, Record<string, Binding>> = {
  'average-speed': {
    'photo-speed-si': ['speed', 'photo-gaps', 'apply', 1],
    // inspection-window is self-marked.
  },
  'velocity-graph': {
    'hoist-velocity-trace': ['direction', 'hoist', 'recognise', 1],
    'carriage-acceleration': ['slope', 'carriage', 'recognise', 1],
    'greenhouse-cart.gradient': ['slope', 'greenhouse', 'recognise', 1],
    'greenhouse-cart.displacement': ['area', 'greenhouse', 'guided', 2],
    'greenhouse-cart.distance': ['distance', 'greenhouse', 'recognise', 1],
  },
  momentum: {
    skaters: ['total', 'two-skaters', 'guided', 1],
    'drop-error': ['momentum', 'falling-ball', 'recognise', 1],
    tennis: ['change', 'bounce', 'recognise', 1],
    'rebound.a': ['change', 'bounce', 'guided', 2],
    // rebound.b explains the same result after the linked part.
  },
};
export const practice = new Map<string, Skill>([
  ['pace-wait', 'stop'], ['pace-turn', 'speed'], ['pace-laps', 'speed'],
  ['area-belt', 'area'], ['area-duration', 'area'], ['area-return', 'area'],
  ['area-odometer', 'distance'], ['mv-meter', 'momentum'],
  ['mv-cancel', 'total'], ['mv-rewind', 'change'],
]);
