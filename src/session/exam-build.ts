// Rubrics sit outside the persisted card: completed marks and the fingerprint used to
// resume a part-checked mock stay valid when we accept an equivalent calculation.
import type { BuildScreen, ExamPart } from '../content/types.ts';
import { checkBuild, type Filled } from './build.ts';
import { matchingMomentumBuild } from './momentum-build-orders.ts';

type BuildPart = Extract<ExamPart, { kind: 'build' }>;
const towMasses = { pair: ['car', 'trailer'] as const, names: { car: 'm₁', trailer: 'm₂' } };

export function examBoxRule(cardKey: string | undefined, partId: string) {
  return cardKey === 'f-ma/tow' && partId === 'a' ? towMasses : undefined;
}

/** Keep the accepted substitution closest to the learner's response, also for the worked correction. */
export function matchingExamBuild(cardKey: string | undefined, part: BuildPart, filled: Filled): BuildScreen {
  const base: BuildScreen = { ...part.build, id: part.id, kind: 'build', prompt: part.text, why: part.why };
  const rule = examBoxRule(cardKey, part.id);
  if (!rule) return matchingMomentumBuild(cardKey && cardKey + '.' + part.id, base, filled);
  const [a, b] = rule.pair;
  const swapped = { ...base, boxes: { ...base.boxes, [a]: base.boxes[b], [b]: base.boxes[a] } };
  return checkBuild(swapped, filled).wrongBoxes.length < checkBuild(base, filled).wrongBoxes.length ? swapped : base;
}
