import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../../content/lessons.ts';
import { readyRefs } from '../../session/progress.ts';
import { predictionFamily, usesCompactPrediction } from './selection.ts';

test('exactly the 18 current post-Motion predictions get their own compact evidence', () => {
  const counts = { force: 0, mechanics: 0, matter: 0 };
  for (const { r } of readyRefs) {
    const lesson = lessons[r.id];
    for (const screen of [...lesson.story, ...lesson.skillCheck]) {
      if (screen.kind !== 'predict') continue;
      const family = predictionFamily(lesson.id, screen);
      if (lesson.edition === 'motion') assert.equal(family, undefined, lesson.id);
      else {
        assert.ok(family, lesson.id);
        counts[family]++;
        assert.equal(predictionFamily(lesson.id, { ...screen, id: 'wrong-stage' }), undefined);
        assert.equal(predictionFamily(lesson.id, { ...screen, fig: undefined }), undefined);
      }
    }
  }
  assert.deepEqual(counts, { force: 4, mechanics: 8, matter: 6 });
});

test('a shared apparatus kind is not authority to adapt another forecast', () => {
  const foreign = lessons.viscosity.story.find(s => s.kind === 'predict')?.fig;
  assert.ok(foreign);
  for (const id of ['free-body', 'f-ma', 'momentum', 'young'] as const) {
    const screen = lessons[id].story.find(s => s.kind === 'predict');
    assert.ok(screen);
    assert.equal(predictionFamily('average-speed', screen), undefined);
    assert.equal(predictionFamily('retired-lesson', screen), undefined);
    assert.equal(predictionFamily('constructor', screen), undefined);
    assert.equal(predictionFamily(id, { ...screen, fig: foreign }), undefined);
  }
});

test('width, usable height, and native text size all affect whether evidence needs the compact route', () => {
  for (const width of [320, 360, 379]) assert.equal(usesCompactPrediction(width, 800, 1), true);
  assert.equal(usesCompactPrediction(390, 800, 1), false);
  assert.equal(usesCompactPrediction(390, 690, 1), true);
  assert.equal(usesCompactPrediction(390, 800, 1.3), true);
  assert.equal(usesCompactPrediction(800, 700, 1), false, 'do not replace roomy desktop art');
});
