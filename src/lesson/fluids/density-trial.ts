import type { TankFig } from '../../content/types.ts';
import { tankNumbers } from '../../figures/fluids-layout.ts';
import { densityDrop, densityPoseAt, type DensityPose } from '../../figures/tank-motion.ts';

export { densityDrop, densityPoseAt, type DensityPose } from '../../figures/tank-motion.ts';

const fps = 100;
const samples = Math.round(densityDrop.end * fps);

/** Sample the real tank once; the UI can run this measured track without React rendering each frame. */
export function densityExperiment(fig: TankFig) {
  const n = tankNumbers(fig);
  const track = Array.from({ length: samples + 1 }, (_, i) => densityPoseAt(n, i / fps));
  const first = track[0], last = track[track.length - 1];
  const relation = Math.abs(last.level - first.level) < 1e-9 ? 'on' : last.level < first.level ? 'below' : 'above';
  return { track, first, last, relation, tank: { span: n.width, boatX: n.boatX, blockW: n.bw, blockH: n.bh } };
}

export function sampleDensityReplay(track: readonly DensityPose[], seconds: number): DensityPose {
  'worklet';
  if (seconds <= 0) return track[0];
  if (seconds >= densityDrop.end) return track[track.length - 1];
  const i = Math.min(track.length - 1, seconds * fps);
  const head = Math.floor(i), f = i - head;
  const a = track[head];
  if (f <= 0) return a;
  const b = track[head + 1];
  return {
    level: a.level + (b.level - a.level) * f,
    deck: a.deck + (b.deck - a.deck) * f,
    blockX: a.blockX + (b.blockX - a.blockX) * f,
    blockY: a.blockY + (b.blockY - a.blockY) * f,
  };
}
