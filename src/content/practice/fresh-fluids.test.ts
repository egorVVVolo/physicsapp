import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeFresh } from '../../practice/fresh-player.ts';
import { responseMissCue } from '../../session/measurement.ts';
import { fluidsItems } from './fresh-fluids.ts';

test('Fluids: read the changes on both instruments, then use the requested units', () => {
  const stone = fluidsItems.find(item => item.id === 'float-stone');
  const bead = fluidsItems.find(item => item.id === 'drag-frames');
  const buoy = fluidsItems.find(item => item.id === 'float-anchor');
  assert.ok(stone?.visual?.kind === 'cylinder' && bead?.visual?.kind === 'fall' && buoy);
  const { before, after } = stone.visual;
  assert.equal(gradeFresh(stone, { value: (after - before) * 3 + ' g' }), true);
  const { gap, times } = bead.visual;
  for (const i of [1, 2]) {
    assert.equal(gradeFresh(bead, { value: gap / (times[i] - times[i - 1]) + ' cm/s' }), true);
  }
  assert.equal(gradeFresh(buoy, { value: (15 - 9) + ' N' }), true);
  for (const [item, wrong, clue] of [
    [stone, '210 g', /water/], [bead, '1.5 cm/s', /clock/], [buoy, '24 N', /opposite/],
  ] as const) {
    assert.ok(item.screen.kind === 'response');
    assert.equal(gradeFresh(item, { value: wrong }), false);
    assert.match(responseMissCue(item.screen, wrong) ?? '', clue);
    assert.equal(gradeFresh(item, { value: String(item.screen.answer.value) }), null);
  }
});

test('Fluids: volume ratio, Stokes drag product and the direction of the bias', () => {
  const answers = new Map([
    ['float-twins', 'B gets ' + (0.75 / 0.5) + ' times as much'],
    ['drag-tow', 'Equal drag'], // 2r × v/2 = rv
    ['drag-bias', 'Too high'], // W > W − U
  ]);
  assert.equal(fluidsItems.length, 6);
  for (const [id, label] of answers) {
    const item = fluidsItems.find(task => task.id === id);
    assert.ok(item?.screen.kind === 'choice', id);
    assert.deepEqual(item.screen.options.filter(o => o.correct).map(o => o.label), [label]);
    for (const option of item.screen.options) {
      assert.equal(gradeFresh(item, { choice: option.id }), option.label === label);
      if (!option.correct) assert.ok(option.hint && option.hint !== item.hint);
    }
  }
});
