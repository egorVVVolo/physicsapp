import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { levelIdOf } from '../content/course.ts';
import { type GraphPickScreen } from '../content/types.ts';
import { cueFor, readingGraph } from './graph-cues.ts';

const picks = new Map<string, GraphPickScreen>();
for (const lesson of Object.values(lessons)) {
  for (const screen of [...lesson.story, ...lesson.skillCheck]) {
    if (screen.kind === 'graphPick') picks.set(lesson.id + '/' + screen.id, screen);
  }
}

test('each lab selector previews three different candidates, all on the original axes', () => {
  let total = 0;
  for (const [key, screen] of picks) {
    const cues = screen.graphs.map(({ fig }) => cueFor(key, fig));
    if (levelIdOf(key.split('/')[0]) === 'motion') {
      assert.ok(cues.every(cue => cue === undefined));
      continue;
    }
    total++;
    assert.equal(new Set(cues.map(c => JSON.stringify(c))).size, 3, key);
    for (const cue of cues) {
      assert.ok(cue?.length, key);
      for (const line of cue) {
        assert.ok(line.length >= 2, key);
        for (const { x, y } of line) {
          assert.ok(x >= -1e-8 && x <= 1 + 1e-8, key);
          assert.ok(y >= -1e-8 && y <= 1 + 1e-8, key);
        }
      }
    }
  }
  assert.equal(total, 11);
});

test('spring slopes stay distinguishable; unloading can go back along the x axis', () => {
  const traces = (key: string) => picks.get(key)!.graphs.map(g => cueFor(key, g.fig)![0]);
  assert.deepEqual(traces('hooke/lines').map(path => path.at(-1)), [
    { x: 1, y: 0.5 }, { x: 1, y: 1 }, { x: 0.5, y: 1 },
  ]);
  const [a, b, c] = traces('material-graphs/unloading');
  assert.equal(a.at(-1)!.x, 0);
  assert.equal(b.at(-1)!.x, 3.5 / 6);
  assert.ok(c.at(-1)!.x > 0 && c.at(-1)!.x < b.at(-1)!.x);
});

test('both gliders are visible; contact and landing are marked identically on all candidates', () => {
  const key = 'collisions/stick-graph';
  const screen = picks.get(key)!;
  const before = JSON.stringify(screen.graphs);
  for (const g of screen.graphs) {
    const [a, b] = cueFor(key, g.fig)!;
    assert.equal(a[0].y, 0.75);
    assert.equal(b[0].y, 0);
    assert.equal(Math.abs(a.at(-1)!.y - b.at(-1)!.y) < 1e-8, g.id === 'C');
    const chart = readingGraph(key, screen, g);
    assert.ok(chart.kind === 'graph' && chart.timeGuide);
    assert.equal(chart.timeGuide.from, 0.2);
    assert.ok(Math.abs(chart.timeGuide.to! - 0.3) < 1e-8);
  }
  assert.equal(JSON.stringify(screen.graphs), before);
  const lab = picks.get('f-ma/lab-graph')!;
  for (const g of lab.graphs) {
    const chart = readingGraph('f-ma/lab-graph', lab, g);
    assert.ok(chart.kind === 'graph' && chart.timeGuide);
    assert.ok(Math.abs(chart.timeGuide.from - Math.sqrt(1 / 1.962)) < 1e-8);
    assert.equal(chart.timeGuide.to, undefined);
  }
});
