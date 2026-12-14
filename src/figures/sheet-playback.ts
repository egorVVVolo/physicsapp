import type { Fig } from '../content/types.ts';

// Each of these renderers signals the last physical frame. The same target
// changes from Pause to Replay; the measurement never moves to make room.
const finiteClips = new Set<Fig['kind']>([
  'crate', 'pulley', 'lift', 'scales', 'fall',
  'wall', 'collide', 'spanner', 'bar',
  'platform', 'kinetic', 'cliff', 'slide', 'ride', 'winch',
  'tank', 'tube', 'flow', 'material', 'launcher',
]);

type Playback = {
  playing: boolean; ended: boolean; reduced: boolean; still: boolean;
  animates: boolean; once: boolean;
};

export function sheetPlayback(kind: Fig['kind'], state: Playback) {
  const { playing, ended, reduced, still, animates, once } = state;
  const finite = finiteClips.has(kind);
  const atEnd = finite && ended;
  const quiet = still || reduced;
  const action = quiet || !animates ? null : atEnd ? 'Replay' : playing ? 'Pause the animation' : 'Play the animation';
  // Static constructions replay by themselves. A settling spring and an
  // illustrative lift pair do not have a run the learner can restart.
  const separateReplay = !quiet && (once || (animates && !finite && kind !== 'spring' && kind !== 'liftPair'));
  return { finite, action, separateReplay, run: playing && !quiet && !atEnd };
}
