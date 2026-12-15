import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from './lessons.ts';
import { questionIds, type Screen } from './types.ts';
import { momentumDisplay } from './momentum-display.ts';

const lessonsToCheck = ['momentum', 'collisions', 'moments', 'balance'];
const copyKeys = new Set(['prompt', 'hint', 'why', 'context', 'fix', 'instruction', 'text']);
const sameGrading = (s: Screen) => JSON.stringify(s, (key, val) => copyKeys.has(key) ? undefined : val);

for (const lesson of lessonsToCheck) {
  test(lesson + ': distinct diagnostic copy for every checkpoint, with the original grading and option order', () => {
    const { story, skillCheck } = lessons[lesson];
    for (const raw of [...story, ...skillCheck]) {
      const before = JSON.stringify(raw);
      const visible = momentumDisplay(lesson, raw);
      const key = lesson + '/' + raw.id;
      assert.deepEqual(questionIds(visible), questionIds(raw), key);
      assert.equal(sameGrading(visible), sameGrading(raw), key);
      assert.equal(momentumDisplay('motion', raw), raw, key);
      assert.deepEqual(momentumDisplay(lesson, visible), visible, key);
      assert.equal(JSON.stringify(raw), before, key);
      if ('why' in raw && 'why' in visible) {
        assert.notEqual(visible.why, raw.why, key);
        assert.notEqual(visible.prompt, raw.prompt, key);
      }
      if (visible.kind === 'examCard' && raw.kind === 'examCard') {
        visible.parts.forEach((part, i) => assert.notEqual(part.why, raw.parts[i].why, key + '/' + part.id));
      }
    }
  });
}

test('standalone data, signs and force assumptions survive the shorter versions', () => {
  const page = (lesson: string, id: string) => {
    const l = lessons[lesson];
    const raw = [...l.story, ...l.skillCheck].find(s => s.id === id)!;
    return JSON.stringify(momentumDisplay(lesson, raw)).replaceAll('\u00a0', ' ');
  };
  assert.match(page('momentum', 'tennis'), /−3\.016/);
  assert.match(page('momentum', 'hook-again'), /0\.80 kg.*1\.5.*1\.0/);
  assert.match(page('collisions', 'hook-again'), /smooth.*level/);
  assert.match(page('collisions', 'wagons'), /1\.875.*1\.88/);
  assert.match(page('moments', 'pole-error'), /cos 30°.*86\.6.*clockwise/);
  assert.match(page('moments', 'bolt'), /90 ÷ \(250 × sin 60°\).*0\.416/);
  assert.match(page('balance', 'barrow'), /vertical.*horizontal|horizontal.*vertical/);
  assert.match(page('balance', 'trestles'), /290 N.*710 N/);
});

test('the tennis check can be estimated mentally without changing the exact data or the sign test', () => {
  const raw = lessons.momentum.skillCheck.find(s => s.id === 'tennis')!;
  const screen = momentumDisplay('momentum', raw);
  assert.ok(screen.kind === 'choice');
  assert.match(screen.prompt.replaceAll('\u00a0', ' '), /0\.058 kg.*30 m s⁻¹.*22 m s⁻¹.*0\.06 kg/);
  assert.match(screen.why.replaceAll('\u00a0', ' '), /0\.06 × .*−3\.1.*−3\.016.*away from the wall/);
});

test('a wagon mass stays together on a narrow phone and cancels to a small fraction in Why', () => {
  const raw = lessons.collisions.skillCheck.find(s => s.id === 'wagons')!;
  const screen = momentumDisplay('collisions', raw);
  assert.ok(screen.kind === 'build');
  assert.match(screen.prompt, /25\u00a0000\u00a0kg.*15\u00a0000\u00a0kg/);
  assert.match(screen.why, /5\/8.*1\.875.*1\.88/);
});
