// Shared physical poses for the qualitative opening and the numeric checked replay.
// The renderers choose their own sizing, time transport and labels.
import { HULL, levelOf, type tankNumbers } from './fluids-layout.ts';

// Match the established qualitative tank film: lift, then lower into the water.
// This is a staged demonstration, not a model of the steel's transient drag.
export const densityDrop = { liftAt: 0.30, clearAt: 0.55, liftTime: 0.60, enterAt: 0.95, enterTime: 1.10, end: 2.05 } as const;
type Tank = ReturnType<typeof tankNumbers>;

export type DensityPose = { level: number; deck: number; blockX: number; blockY: number };

function deckAt(n: Tank, supported: number, level: number) {
  const displaced = n.boatOnly + supported * (n.withBlock - n.boatOnly);
  return HULL.h + level - displaced / HULL.foot;
}

export function densityPoseAt(n: Tank, t: number): DensityPose {
  if (t <= densityDrop.liftAt) {
    const deck = deckAt(n, 1, n.onBoard);
    return { level: n.onBoard, deck, blockX: n.boatX + 1.2, blockY: deck };
  }
  const bay = t >= densityDrop.end;
  const dryX = n.boatX + 1.2;
  if (t <= densityDrop.clearAt) {
    // During the hand-over of support the block still touches the deck.
    // Once it visibly clears the deck, the hull carries none of its load.
    const q = (t - densityDrop.liftAt) / (densityDrop.clearAt - densityDrop.liftAt);
    const supported = 1 - q * q * (3 - 2 * q);
    const level = levelOf(n, supported, Infinity);
    const deck = deckAt(n, supported, level);
    return { level, deck, blockX: dryX, blockY: deck };
  }
  const liftProgress = Math.max(0, Math.min(1, (t - densityDrop.clearAt) / (densityDrop.liftAt + densityDrop.liftTime - densityDrop.clearAt)));
  const lift = liftProgress ** 2 * (3 - 2 * liftProgress);
  const entry = Math.max(0, Math.min(1, (t - densityDrop.enterAt) / densityDrop.enterTime));
  const eased = entry ** 2 * (3 - 2 * entry);
  const emptyDeck = deckAt(n, 0, levelOf(n, 0, Infinity));
  const blockY = bay ? n.blockY : n.blockY + (emptyDeck + 3 * lift - n.blockY) * (1 - eased);
  const blockX = dryX + (n.floorX - dryX) * lift;
  const level = levelOf(n, 0, blockY);
  return { level, deck: deckAt(n, 0, level), blockX, blockY };
}
