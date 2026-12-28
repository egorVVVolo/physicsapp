import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bank } from './bank.ts';
import { feedback } from './feedback.ts';

const examples: Record<string, [number, number, RegExp]> = {
  walk: [(30+10)/(10+10), 4, /both legs/],
  ferry: [60/(60/3+10), 3, /clock/],
  bus: [40-2*5, 35, /how many times/i],
  delay: [6*5/3-6, 10, /whole trip/],
  west: [-4, 4, /west/],
  axis: [-6/2, 3, /falling/],
  cross: [(-2-6)/4, -8, /each second/],
  reverse: [(-2+8)/(5-2), 1.2, /interval/],
  triangle: [(-6+0)/2*2, -12, /triangle/],
  trapezium: [(-4-2)/2*4, 12, /time axis/],
  rectangles: [3*2+2*3, 0, /displacement/],
  split: [2*(4/2)*4/2, 0, /magnitudes/],
  boats: [8-5, 13, /west/],
  pair: [2*3-4*2, 14, /second velocity/],
  mass: [-12/-3, -4, /quotient/],
  grams: [250/1000*(-8), -2000, /kilograms/],
  brake: [3*(2-5), -3, /mass/],
  launch: [500/1000*12, 6000, /kilograms/],
};

test('worked examples agree with physics calculations for all original families', () => {
  const original = bank.filter(p => Object.hasOwn(examples,p[1]));
  assert.deepEqual(original.map(p => p[1]).sort(), Object.keys(examples).sort());
  for (const [,name,,answer,unit] of original) {
    const [expected] = examples[name];
    assert.equal(answer, expected, name);
    const {why, cue} = feedback(name, answer);
    assert.ok(why.includes(String(expected).replace('-', '−') + ' ' + unit), name);
    assert.equal(cue, undefined, name);
    assert.ok(why.length <= 145, name);
  }
});

test('targeted cues require exact matches and remain distinct from the worked explanation', () => {
  for (const [name, [answer, wrong, clue]] of Object.entries(examples)) {
    const result = feedback(name, wrong);
    assert.match(result.cue ?? '', clue);
    assert.equal(result.why, feedback(name, answer).why);
    for (const unknown of [wrong+0.001, NaN, Infinity, -Infinity, 999]) {
      assert.equal(feedback(name, unknown).cue, undefined);
    }
  }
  assert.equal(feedback('__proto__', 2).cue, undefined);
});
