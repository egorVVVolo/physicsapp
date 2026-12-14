import test from 'node:test';
import assert from 'node:assert/strict';
import { sheetPlayback } from './sheet-playback.ts';

const running = { playing: true, ended: false, reduced: false, still: false, animates: true, once: false };

test('each finite lab clip has one stationary Pause → Play → Replay control', () => {
  for (const kind of [
    'crate', 'pulley', 'lift', 'scales', 'fall',
    'wall', 'collide', 'bar', 'spanner',
    'platform', 'kinetic', 'cliff', 'slide', 'ride', 'winch',
    'tank', 'tube', 'flow', 'material', 'launcher',
  ] as const) {
    const run = sheetPlayback(kind, running);
    assert.deepEqual([run.action, run.run, run.separateReplay], ['Pause the animation', true, false], kind);
    const hold = sheetPlayback(kind, { ...running, playing: false });
    assert.deepEqual([hold.action, hold.run, hold.separateReplay], ['Play the animation', false, false], kind);
    const end = sheetPlayback(kind, { ...running, ended: true });
    assert.deepEqual([end.action, end.run, end.separateReplay], ['Replay', false, false], kind);
    for (const mode of [{ still: true }, { reduced: true }]) {
      const quiet = sheetPlayback(kind, { ...running, ...mode, ended: true });
      assert.deepEqual([quiet.action, quiet.run, quiet.separateReplay], [null, false, false], kind);
    }
    assert.equal(sheetPlayback(kind, { ...running, animates: false }).action, null, kind);
  }
});

test('one-off constructions and older Motion clips retain their original controls', () => {
  for (const kind of ['vectors', 'resolve', 'broom'] as const) {
    const once = sheetPlayback(kind, { ...running, animates: false, once: true });
    assert.deepEqual([once.action, once.separateReplay], [null, true]);
  }
  for (const kind of ['throw', 'road', 'chase', 'track', 'bench', 'kick'] as const) {
    const loop = sheetPlayback(kind, { ...running, ended: true });
    assert.deepEqual([loop.action, loop.run, loop.separateReplay], ['Pause the animation', true, true]);
  }
  assert.equal(sheetPlayback('spring', running).separateReplay, false);
});
