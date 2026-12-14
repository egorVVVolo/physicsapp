import { test } from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../course.ts';
import { unitOneCheck } from './unit-one.ts';

test('one independent checkpoint links back to a live lesson in each Unit 1 section', () => {
  assert.deepEqual(unitOneCheck.map(item => item.levelId), course.levels.map(level => level.id));
  assert.equal(new Set(unitOneCheck.map(item => item.id)).size, unitOneCheck.length);
  for (const item of unitOneCheck) {
    const level = course.levels.find(level => level.id === item.levelId);
    assert.ok(level?.lessons.some(ref => ref.id === item.lessonId && ref.ready), item.id);
    assert.match(item.id, /^[a-z][a-z0-9-]+$/);
    assert.ok(item.label.trim());
  }
});

test('each compact question has one key and each misconception gets its own short cue', () => {
  assert.ok(unitOneCheck.length);
  for (const { id, prompt, options, correctId, why } of unitOneCheck) {
    assert.ok(prompt.trim() && prompt.length <= 110, prompt);
    assert.ok(why.trim() && why.length <= 125, why);
    assert.equal(options.length, 3, id);
    assert.equal(new Set(options.map(option => option.id)).size, 3, id);
    assert.equal(new Set(options.map(option => option.label)).size, 3, id);
    assert.equal(options.filter(option => option.id === correctId).length, 1, id);
    assert.equal(new Set(options.filter(option => option.id !== correctId).map(option => option.hint)).size, 2, id);
    for (const option of options) {
      assert.ok(option.id.trim() && option.label.trim() && option.label.length <= 36, id);
      if (option.id !== correctId) assert.ok(option.hint?.trim() && option.hint.length <= 75, id);
    }
  }
});

function answer(id: string) {
  const item = unitOneCheck.find(item => item.id === id);
  assert.ok(item, id);
  const choice = item.options.find(option => option.id === item.correctId);
  assert.ok(choice, id);
  return choice.label.replaceAll('\u00a0', ' ');
}

test('the reversal counts both legs; the sticking carts share signed momentum', () => {
  // At +2 m/s², the puck reverses after 3 s. The triangular areas have opposite signs.
  const path = 6 * 3 / 2 + 2 * 1 / 2;
  assert.equal(answer('puck-turn'), `${path} m`);
  const rightward = (3 * 2 - 1 * 4) / (3 + 1);
  assert.equal(answer('carts-stick'), `${rightward} m/s right`);
});

test('a braking descent needs a net upward force; a floating load still displaces its own mass', () => {
  // With up positive, a change from -3 to -1 m/s in 1 s means T - W = +2m.
  assert.equal(answer('lowering-crate'), 'Greater than its weight');
  // A 100 kg boat displaces 100 L of fresh water but only about 98 L at 1020 kg/m³.
  assert.equal(answer('boat-load'), 'Same mass, less volume');
});

test('the skier loses the complement of the squared speed ratio; both spring readings are loaded', () => {
  const loss = 1 - (4 / 8) ** 2;
  assert.equal(answer('skier-brakes'), `${loss * 100}%`);
  const stiffness = (7 - 3) * 100 / (14 - 12);
  assert.equal(answer('spring-readings'), `${stiffness} N/m`);
});
