import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../../content/lessons.ts';
import { itemsOf, parseProgress, runOf, startState } from '../../session/logic.ts';
import { beamScene, beamViewBox } from '../../figures/beam-scene.ts';
import { questionIds } from '../../content/types.ts';

test('Bruno follows each estimate in metres from the pivot without revealing the balance point', () => {
  const see = lessons.balance.story.find(screen => screen.id === 'seesaw');
  assert.ok(see?.kind === 'estimate' && see.fig.kind === 'beam' && see.after.kind === 'beam');
  // One phone viewport must hold both the live placement and its ruler.
  assert.ok(beamViewBox(see.fig).h < 180);
  assert.equal(beamViewBox(see.after).h, 252);
  for (const x of [0, 0.1, 0.9, 1.2, 1.6, 2]) {
    const trial = beamScene(see.fig, x);
    assert.equal(trial.loads[1].at, 2.2 + x);
    assert.match(trial.description, new RegExp(x.toFixed(1) + ' m right of pivot'));
    assert.equal(trial.reveal, false);
    assert.equal(see.fig.moments, undefined);
  }
  assert.equal(beamScene(see.after, 1.9).loads[1].at, 2.2 + see.answer);
});

// These are the original on-device v2 indices including the separator and the
// optional gate run. An old score must never become evidence of a new trial.
const original = {
  momentum: 'intro hook first-p p heavy-fast change stop-build total head-on bounce hook-again dropped-sign checkIntro skaters drop-error tennis rebound',
  collisions: 'intro hook stick conserved stick-graph heavier method apart recoil bounce outside ramp head-on hook-again checkIntro wagons gliders falling release missing-gate',
  moments: 'intro hook tom moment line angle pole-x pole-error sense bar hook-again transfer checkIntro pedal wheel slide bolt',
  balance: 'intro hook sense equilibrium seesaw box cg beam-cg beam two-rules painter painter-left hook-again checkIntro barrow moment-about any trestles',
};

for (const [id, ids] of Object.entries(original)) {
  test(id + ': every earlier checkpoint retains the same question, marks, mistakes and honest outcome', () => {
    const lesson = lessons[id];
    const screens = itemsOf(lesson);
    assert.deepEqual(screens.map(it => it.kind === 'screen' ? it.screen.id : it.kind), ids.split(' '));
    const first = lesson.story.flatMap(questionIds)[0];
    const card = lesson.skillCheck.at(-1)!;
    const a = questionIds(card)[0];
    for (let index = 0; index <= screens.length; index++) {
      const state = {
        ...startState, index, finished: index === screens.length, picks: { hook: 'unsure' },
        wrong: { [first]: ['miss'] }, marks: { [a]: [1, 2] as [number, number] },
        outcomes: { [first]: 'assisted' as const, [a]: 'revealed' as const }, activeMs: 9250,
      };
      const restored = parseProgress(JSON.stringify({ v: 2, lessonId: id, updatedAt: 20, state }), lesson);
      assert.deepEqual(restored?.state, state);
      assert.deepEqual(runOf(lesson, restored!.state, 50), runOf(lesson, state, 50));
    }
  });
}
