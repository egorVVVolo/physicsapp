import assert from 'node:assert/strict';
import test from 'node:test';
import { bankOf } from '../practice/bank.ts';
import { emptyMemory } from '../practice/memory.ts';
import { unpackPractice } from '../practice/tab-checkpoint.ts';
import { estimateOutcome } from '../session/logic.ts';
import { checkMeasurement } from '../session/measurement.ts';
import { learnerScreen } from './learner-screen.ts';
import { lessons } from './lessons.ts';

const raw = (lesson: string, id: string) => lessons[lesson].story.find(s => s.id === id)!;

test('the tank ruler supplies both displaced volumes on resume, not the subtraction or fall', () => {
  const item = raw('density-upthrust', 'level');
  assert.ok(item.kind === 'estimate');
  const shown = learnerScreen('density-upthrust', item);
  assert.match(shown.prompt, /780 cm³/);
  assert.match(shown.prompt, /100 cm³/);
  assert.match(shown.prompt, /500 cm²/);
  assert.doesNotMatch(shown.prompt, /680|1\.36|1\.4|÷/);
  assert.deepEqual({ ...shown, prompt: item.prompt }, item);
  const fall = (780 - 100) / 500;
  assert.ok(Math.abs(shown.answer - fall) < 1e-10);
  assert.equal(shown.scale.step, 0.1);
  assert.equal(shown.scale.unit, 'cm');
  assert.equal(estimateOutcome(1.4, shown.answer, shown.tolerance, 'story'), 'independent');
  assert.equal(estimateOutcome(1.7, shown.answer, shown.tolerance, 'story'), 'assisted');
  assert.equal(estimateOutcome(2, shown.answer, shown.tolerance, 'story'), 'revealed');
  assert.ok(!bankOf(['density-upthrust']).some(x => x.key === 'density-upthrust/level'));
});

test('rope references give both factors and leave component, net work and sign to the learner', () => {
  const friction = raw('free-body', 'friction');
  const tug = raw('work', 'return-tug');
  assert.ok(friction.kind === 'choice' && tug.kind === 'response' && 'unit' in tug.answer);
  const crate = learnerScreen('free-body', friction);
  const sled = learnerScreen('work', tug);
  assert.match(crate.prompt, /sin 30° = 0\.5\s+cos 30° ≈ 0\.866/);
  assert.match(sled.prompt, /sin 60° ≈ 0\.866\s+cos 60° = 0\.5/);
  assert.doesNotMatch(crate.prompt, /104|120\s*[×·]?\s*cos/);
  assert.doesNotMatch(sled.prompt, /25 N|[−-]60|50\s*[×·]?\s*cos|negative/i);
  assert.deepEqual(crate.options.map(o => [o.id, o.correct, o.mistake]), friction.options.map(o => [o.id, o.correct, o.mistake]));
  assert.equal(crate.options.find(o => o.correct)?.label, Math.round(120 * 0.866) + ' N');
  assert.deepEqual(sled.answer, tug.answer);
  assert.deepEqual(sled.missCues, tug.missCues);
  assert.equal(sled.why, tug.why);
  const signedWork = (50 * 0.5 - 35) * 6;
  assert.equal(checkMeasurement(signedWork + ' J', tug.answer), true);
  assert.equal(checkMeasurement(-signedWork + ' J', tug.answer), false);
  assert.equal(checkMeasurement(signedWork + ' N', tug.answer), false);
});

test('Practice resumes the pre-reference questions using their original fingerprints', () => {
  const pool = bankOf(['work', 'free-body']);
  const context = { mode: 'review', today: '2026-12-15', now: 1, memory: emptyMemory() };
  const draft = JSON.stringify({
    v: 1, mode: 'review', day: context.today, at: 1,
    queue: [['work/return-tug', '1078:g587ue|-'], ['free-body/friction', '892:slbk1g|-']],
    checked: [{ key: 'work/return-tug', o: 'independent', mark: [1, 1] }], exposed: null,
  });
  const restored = unpackPractice(draft, pool, context);
  assert.ok(restored && restored.index === 1);
  assert.deepEqual(restored.result.outcomes, { 'work/return-tug': 'independent' });
  assert.deepEqual(restored.result.marks, { 'work/return-tug': [1, 1] });
  for (const { lessonId, screen } of restored.items) {
    const before = JSON.stringify(screen);
    const shown = learnerScreen(lessonId, screen);
    assert.ok('prompt' in shown && /sin \d+°.*cos \d+°/.test(shown.prompt));
    assert.equal(JSON.stringify(screen), before);
    assert.strictEqual(learnerScreen(lessonId, screen), shown);
  }
});
