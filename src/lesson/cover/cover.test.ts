import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../../content/lessons.ts';
import { readyRefs } from '../../session/progress.ts';
import { coverButtonLabel, itemsOf } from '../../session/logic.ts';
import { coverFor } from './cover.ts';

test('each shared lesson poses a different question about its own opening apparatus', () => {
  const covers = readyRefs.filter(({levelId}) => levelId !== 'motion').map(({r}) => {
    const lesson = lessons[r.id];
    const intro = lesson.story[0];
    assert.equal(intro.kind, 'intro');
    const before = structuredClone(intro);
    const cover = coverFor(lesson, 0);
    assert.ok(cover.scene, r.id);
    assert.equal(cover.scene, intro.fig.kind === 'crate' && intro.fig.angle ? 'inclinedRope' : intro.fig.kind);
    assert.match(cover.caption, /\?$/);
    assert.ok(cover.caption.length <= 78 && cover.alt.length >= 35 && cover.alt.length <= 170, r.id);
    assert.notEqual(cover.caption, cover.alt);
    assert.notEqual(cover.caption, r.about);
    assert.equal(cover.time, 'About ' + lesson.minutes + ' min');
    assert.equal(cover.action, 'Start');
    assert.deepEqual(intro, before);
    return cover;
  });
  assert.equal(new Set(covers.map(c => c.scene)).size, covers.length);
  assert.equal(new Set(covers.map(c => c.caption)).size, covers.length);
});

test('a shared link resumes the actual checkpoint, including the skill check and optional challenge', () => {
  for (const {r} of readyRefs) {
    const lesson = lessons[r.id];
    const steps = itemsOf(lesson);
    const initial = coverFor(lesson, 0);
    for (let index = 1; index < steps.length; ++index) {
      const current = coverFor(lesson, index);
      assert.equal(current.scene, initial.scene);
      assert.equal(current.action, coverButtonLabel(lesson, index));
      assert.match(current.time, /^About [1-9]\d* min left$/);
      assert.ok(current.caption.includes('Step ' + (index + 1) + ' of ' + steps.length));
      assert.notEqual(current.caption, initial.caption);
      if (index >= lesson.story.length) assert.ok(!current.caption.includes('Chapter'));
    }
  }
});

test('the quantities encoded in the plates still match the opening experiments', () => {
  const opening = (id: string) => {
    const first = lessons[id].story[0];
    assert.equal(first.kind, 'intro');
    return first.fig;
  };
  const pulls = opening('f-ma');
  assert.equal(pulls.kind, 'crate');
  assert.deepEqual([pulls.force, pulls.friction], [150, 100]);
  const rope = opening('free-body');
  assert.equal(rope.kind, 'crate');
  assert.equal(rope.angle, 30);
  const pair = opening('collisions');
  assert.equal(pair.kind, 'collide');
  assert.deepEqual(pair.bodies.map(b => b.u), [1.5, -1]);
  const tool = opening('moments');
  assert.equal(tool.kind, 'spanner');
  assert.deepEqual(tool.pulls.map(p => [p.r, p.angle]), [[0.3, 30], [0.2, 90]]);
  const cliff = opening('conservation');
  assert.equal(cliff.kind, 'cliff');
  assert.deepEqual(cliff.stones.map(s => s.angle), [45, 0, -45]);
  const specimen = opening('young');
  assert.equal(specimen.kind, 'wire');
  const [a,b] = specimen.wires;
  assert.deepEqual([b.d / a.d, b.L / a.L], [2,2]);
  const launcher = opening('strain-energy');
  assert.equal(launcher.kind, 'launcher');
  assert.equal(launcher.x * launcher.k, 12);
});
