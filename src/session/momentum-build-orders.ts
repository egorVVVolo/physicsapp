// Only the two *complete* addends are interchangeable on these boards. Keep this
// rubric off authored screens: their JSON identifies a saved Practice queue.
import type { BuildScreen } from '../content/types.ts';
import type { Filled } from './build.ts';

type Board = Pick<BuildScreen, 'equation' | 'boxes' | 'chips'>;
type Rule = {
  equation: string;
  boxes: BuildScreen['boxes'];
  swaps: readonly (readonly [string, string])[];
};

const sum = 'Σp = {m₁} × {u₁} + {m₂} × {u₂}';
const momenta = [['m₁', 'm₂'], ['u₁', 'u₂']] as const;
const moments = [['W₁', 'W₂'], ['d₁', 'd₂']] as const;
const rightSupport: Rule = {
  equation: 'R = ({W₁} × {d₁} + {W₂} × {d₂}) ÷ {L}',
  boxes: { 'W₁': 'painter', 'd₁': 'dPainter', 'W₂': 'plank', 'd₂': 'dPlank', L: 'length' },
  swaps: moments,
};
const rules = new Map<string, Rule>([
  ['momentum/head-on', { equation: sum, boxes: { 'm₁': 'mA', 'u₁': 'uA', 'm₂': 'mC', 'u₂': 'uC' }, swaps: momenta }],
  ['momentum/skaters', { equation: sum, boxes: { 'm₁': 'mA', 'u₁': 'uA', 'm₂': 'mB', 'u₂': 'uB' }, swaps: momenta }],
  ['collisions/head-on', {
    equation: 'v = ({m₁} × {u₁} + {m₂} × {u₂}) ÷ {M}',
    boxes: { 'm₁': 'mA', 'u₁': 'uA', 'm₂': 'mD', 'u₂': 'uD', M: 'total' },
    swaps: momenta,
  }],
  ['balance/box', {
    equation: 'x = ({W₁} × {d₁} + {W₂} × {d₂}) ÷ {W₃}',
    boxes: { 'W₁': 'sana', 'd₁': 'dSana', 'W₂': 'box', 'd₂': 'dBox', 'W₃': 'bruno' },
    swaps: moments,
  }],
  ['balance/painter', rightSupport],
  ['balance/trestles.a', rightSupport],
  ['balance/trestles.b', {
    equation: 'L = {W₁} + {W₂} − {R}',
    boxes: { 'W₁': 'painter', 'W₂': 'plank', R: 'right' },
    swaps: [['W₁', 'W₂']],
  }],
]);

/** Use the unsalted lesson/question or lesson/card.part key, never the shuffled screen.id. */
export function alternateMomentumBoxes(buildKey: string | undefined, screen: Board): BuildScreen['boxes'] | undefined {
  const rule = buildKey && rules.get(buildKey);
  if (!rule || screen.equation !== rule.equation) return;
  const boxes = { ...screen.boxes };
  if (Object.keys(boxes).length !== Object.keys(rule.boxes).length
    || !Object.entries(rule.boxes).every(([slot, id]) => boxes[slot] === id)) return;
  const ids = new Set(screen.chips.map(c => c.id));
  if (ids.size !== screen.chips.length || !Object.values(boxes).every(id => ids.has(id))) return;
  for (const [a, b] of rule.swaps) [boxes[a], boxes[b]] = [boxes[b], boxes[a]];
  return boxes;
}

/** Give Check, hints and the correction one consistent target. Ties keep the authored order. */
export function matchingMomentumBuild(buildKey: string | undefined, screen: BuildScreen, filled: Filled): BuildScreen {
  const alternate = alternateMomentumBoxes(buildKey, screen);
  if (!alternate) return screen;
  const slots = Object.keys(alternate);
  if (Object.keys(filled).length !== slots.length || !slots.every(b => Object.hasOwn(filled, b))) return screen;
  const misses = (boxes: BuildScreen['boxes']) => slots.filter(b => filled[b] !== boxes[b]).length;
  return misses(alternate) < misses(screen.boxes) ? { ...screen, boxes: alternate } : screen;
}
