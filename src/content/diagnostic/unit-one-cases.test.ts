import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unitOneCheck, unitOneCases } from './unit-one.ts';
import { initialCheck, moveCase, readCheck, writeCheck, type Checkpoint } from '../../practice/readiness.ts';

test('each result offers a separate short question with two different diagnostic hints', () => {
  assert.deepEqual(Object.keys(unitOneCases).sort(), unitOneCheck.map(item => item.id).sort());
  const ids = new Set(unitOneCheck.map(item => item.id));
  for (const original of unitOneCheck) {
    const changed = unitOneCases[original.id];
    assert.ok(!ids.has(changed.id), changed.id);
    ids.add(changed.id);
    assert.notEqual(changed.prompt, original.prompt);
    assert.ok(changed.prompt.length <= 110, changed.prompt);
    assert.ok(changed.why && changed.why.length <= 135, changed.why);
    assert.ok(changed.takeaway && changed.takeaway.length <= 75, changed.takeaway);
    assert.equal(changed.options.length, 3);
    assert.equal(new Set(changed.options.map(o => o.id)).size, 3);
    assert.equal(new Set(changed.options.map(o => o.label)).size, 3);
    const mistakes = changed.options.filter(o => o.id !== changed.correctId);
    assert.equal(mistakes.length, 2);
    assert.notEqual(mistakes[0].hint, mistakes[1].hint);
    for (const m of mistakes) assert.ok(m.hint && m.hint.length <= 75, m.hint);
  }
});

test('the six follow-ups change what is asked, with independently solved answers', () => {
  const answer = (id: string) => {
    const item = unitOneCases[id];
    return item.options.find(o => o.id === item.correctId)?.label.replaceAll('\u00a0', ' ');
  };
  // Two seconds forward, one second back. This time subtract the second area.
  assert.equal(answer('puck-turn'), '+' + (4 * 2 / 2 - 2 * 1 / 2) + ' m');
  // Upward motion slowing means a downward acceleration: N - mg < 0.
  assert.equal(answer('lowering-crate'), 'Less');
  assert.equal(1 * 6 + 3 * -2, 0);
  assert.equal(answer('carts-stick'), 'Stop');
  // Same mass: kinetic energy ratio is the square of the speed ratio.
  assert.equal(answer('skier-brakes'), Math.sqrt(9) + '×');
  // Weight balance before and after the dog boards, in the same fluid.
  assert.equal(answer('boat-load'), '+8 kg');
  // 4 N accounts for 4 cm. The first 2 N added 2 cm.
  assert.equal(answer('spring-readings'), 10 - (14 - 10) / (6 - 2) * 2 + ' cm');
});

test('all practice cases allow one hint; their work cannot restore as a saved diagnostic', () => {
  for (const q of Object.values(unitOneCases)) {
    const [a, b] = q.options.filter(o => o.id !== q.correctId);
    const pick = (s: Checkpoint, choice: string) => moveCase(s, { type: 'pick', choice }, q);
    const check = (s: Checkpoint) => moveCase(s, { type: 'check' }, q);
    const finish = (s: Checkpoint) => moveCase(s, { type: 'next' }, q);
    assert.equal(check(initialCheck), initialCheck);
    const hint = check(pick(initialCheck, a.id));
    assert.equal(hint.stage, 'hint');
    assert.equal(finish(hint), hint);
    const retry = moveCase(hint, { type: 'retry' }, q);
    assert.equal(retry.stage, 'retry');
    assert.equal(pick(retry, a.id), retry);
    for (const s of [check(pick(initialCheck, q.correctId)), check(pick(retry, q.correctId)), check(pick(retry, b.id))]) {
      assert.equal(s.stage, 'settled');
      assert.equal(s.answers[0].id, q.id);
      if (s.answers[0].second) assert.equal(s.answers[0].first, a.id);
      assert.equal(check(s), s);
      assert.equal(finish(s).stage, 'complete');
      assert.throws(() => readCheck(writeCheck(s)));
    }
  }
});
