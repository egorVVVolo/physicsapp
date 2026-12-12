import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { BeamFig } from '../content/types.ts';
import { beamRange, beamScene, beamViewBox, candidateBoxes } from './beam-scene.ts';

const trestles: BeamFig = {
  kind: 'beam', header: '', L: 5, supports: [0, 5], weight: 300, pushes: { known: [], asked: 1 }, answer: 'afterCheck',
  loads: [{ id: 'painter', name: 'PAINTER', look: 'person', W: 700, at: 1 }],
};
const painter: BeamFig = {
  ...trestles, L: 4, supports: [0, 4], weight: 200,
  loads: [{ ...trestles.loads[0], W: 600 }],
};

test('pre-check supports are identical dashed stubs, with no numerical hint or scaling by the hidden maximum', () => {
  const view = beamScene(trestles);
  assert.deepEqual(view.pushes.map((p) => p.label), ['Left = ?', 'Right = ?']);
  assert.ok(view.pushes.every((p) => p.unknown));
  assert.equal(view.pushes[0].length, view.pushes[1].length);
  assert.doesNotMatch(view.description, /710|290/);
  const displaced = beamScene({ ...trestles, loads: [{ ...trestles.loads[0], at: 0.1 }] });
  assert.equal(displaced.scale, view.scale);
  assert.deepEqual(displaced.pushes, view.pushes);
  assert.match(view.description, /not to scale/);
});

test('painter-right reveal does not solve painter-left', () => {
  const right = beamScene({ ...painter, answer: 'shown' });
  assert.deepEqual(right.pushes.map((p) => p.label), ['Left = ?', 'Right = 250 N']);
  assert.deepEqual(right.pushes.map((p) => p.unknown), [true, false]);
  assert.doesNotMatch(right.description, /550/);
  const both = beamScene({ ...painter, pushes: { known: [1], asked: 0 }, answer: 'shown' });
  assert.deepEqual(both.pushes.map((p) => p.label), ['Left = 550 N', 'Right = 250 N']);
});

test('part b carries just the right push; both known on the supplied final reveal, including a reloaded object', () => {
  const b: BeamFig = { ...trestles, pushes: { known: [1], asked: 0 } };
  const final: BeamFig = { ...b, pushes: { known: [0, 1] }, answer: 'shown' };
  const next = beamScene(b);
  assert.deepEqual(next.pushes.map((p) => p.label), ['Left = ?', 'Right = 290 N']);
  assert.doesNotMatch(next.description, /710/);
  const checked = beamScene(final);
  assert.deepEqual(checked.pushes.map((p) => p.label), ['Left = 710 N', 'Right = 290 N']);
  assert.ok(Math.abs(checked.pushes[0].length / checked.pushes[1].length - 710 / 290) < 1e-8);
  assert.deepEqual(beamScene(JSON.parse(JSON.stringify(b))), next);
  assert.deepEqual(beamScene(JSON.parse(JSON.stringify(final))), checked);
});

test('direction-only trestles never print a force value; a pivot without pushes does not invent a reaction', () => {
  const directions = beamScene({ ...painter, pushes: { known: [] }, answer: 'shown' });
  assert.equal(directions.directionsOnly, true);
  assert.deepEqual(directions.pushes.map((p) => p.label), ['Left', 'Right']);
  assert.doesNotMatch(directions.description, /\d+ N/);
  const cg = beamScene({ kind: 'beam', header: '', L: 3, supports: [1.5], loads: [], weight: 600 });
  assert.deepEqual(cg.pushes, []);
  assert.match(cg.description, /600 N.*middle/);
});

test('the three targets are concentric with their marks, at least 44pt and do not overlap at narrow widths', () => {
  const fig: BeamFig = { kind: 'beam', header: '', L: 3, supports: [1], loads: [], weight: 600, candidates: true };
  for (const width of [288, 298, 358]) {
    const boxes = candidateBoxes(fig);
    const scale = width / 340;
    assert.deepEqual(boxes.map((b) => b.id), ['pivot', 'middle', 'long']);
    boxes.forEach((b, i) => {
      assert.ok(b.w * scale >= 44 && b.h * scale >= 44);
      if (i) assert.ok(b.x >= boxes[i - 1].x + boxes[i - 1].w);
    });
  }
  assert.doesNotMatch(beamScene(fig).description, /middle/);
});

test('the CG sheet cuts empty headroom, not the target area, to fit the 320pt post-check viewport', () => {
  const fig: BeamFig = { kind: 'beam', header: '', L: 3, supports: [1], loads: [], weight: 600, candidates: true };
  const full = beamViewBox({ ...fig, candidates: undefined });
  const canvas = beamViewBox(fig);
  const { midY } = beamRange(fig);
  assert.equal(canvas.w, full.w);
  assert.ok(canvas.h * (298 / canvas.w) <= 176);
  assert.ok(midY >= 110 && midY + 78 < canvas.h);
  for (const box of candidateBoxes(fig)) {
    assert.equal(box.y + box.h / 2, midY);
    assert.ok(box.y > 0 && box.y + box.h < canvas.h);
  }
});

test('a hidden weight cannot rescale the beam, and a solved position cannot be measured from the setup', () => {
  const zoe: BeamFig = {
    kind: 'beam', header: '', L: 3, supports: [1], weight: 600, answer: 'afterCheck',
    loads: [{ id: 'zoe', look: 'person', W: 300, at: 0, asked: 'W' }],
  };
  const heavy: BeamFig = { ...zoe, loads: [{ ...zoe.loads[0], W: 900 }] };
  assert.equal(beamScene(zoe).scale, beamScene(heavy).scale);
  assert.equal(beamScene(zoe).description, beamScene(heavy).description);
  const position: BeamFig = {
    kind: 'beam', header: '', L: 4.4, supports: [2.2], answer: 'afterCheck',
    loads: [{ id: 'bruno', name: 'BRUNO', look: 'person', W: 400, at: 3.55, asked: 'at' }],
  };
  const altered = { ...position, loads: [{ ...position.loads[0], at: 4.25 }] };
  assert.deepEqual(beamScene(position), beamScene(altered));
  assert.equal(beamScene({ ...position, answer: 'shown' }).loads[0].at, 3.55);
  assert.equal(beamScene({ ...position, answer: undefined }).loads[0].at, 3.55);
});
