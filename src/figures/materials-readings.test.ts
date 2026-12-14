import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hookesLaw } from '../content/hookes-law.ts';
import { stressStrainYoung } from '../content/stress-strain-young.ts';
import { readingMaterialGraphs } from '../content/reading-material-graphs.ts';
import type { Lesson, MaterialFig, SpringFig, WireFig } from '../content/types.ts';
import { bobOmega, bobStep } from '../physics/springs.ts';
import { revealed } from '../session/reveal.ts';
import { copperReading, springColumns, stand, wireColumns, workSlice } from './materials-readings.ts';

test('the spoken and visible work meters distinguish the last centimetre from the whole triangle', () => {
  assert.deepEqual(workSlice(400, 0.5), { from: 0, total: '0.005 J', part: '0.005 J', label: 'From zero' });
  assert.deepEqual(workSlice(400, 4), { from: 3, total: '0.320 J', part: '0.140 J', label: 'Last cm' });
  assert.deepEqual(workSlice(400, 5), { from: 4, total: '0.500 J', part: '0.180 J', label: 'Last cm' });
});

function example<T extends SpringFig | WireFig | MaterialFig>(lesson: Lesson, id: string, kind: T['kind'], checked = false): T {
  const s = lesson.story.find((s) => s.id === id);
  assert.ok(s && 'fig' in s && s.fig?.kind === kind);
  return (checked ? revealed(s.fig) : s.fig) as T;
}

test('matching strain takes four times the force on B, yet the end moves twice as far', () => {
  const graph = example<WireFig>(stressStrainYoung, 'graph', 'wire');
  assert.equal(graph.referenceLoad, 120);
  const [a, b] = wireColumns(graph, 30);
  assert.equal(a.epsilon, b.epsilon);
  assert.equal(a.sigma, b.sigma);
  assert.equal(b.drawnExtension, 2 * a.drawnExtension);
  assert.equal(Math.round(a.sigma / 1e6), 153);
  for (const load of [0, 10, 20, 40, 50, 60, 70]) {
    const [active, fixed] = wireColumns(graph, load);
    assert.equal(fixed.epsilon, b.epsilon);
    assert.equal(active.epsilon > fixed.epsilon, load > 30);
  }
});

test('the 3 N bench weight is not a load, a trial or a prediction of half stiffness', () => {
  const spring = (id: string, checked = false) => springColumns(example<SpringFig>(hookesLaw, id, 'spring', checked));
  const [unloaded, loaded] = spring('stiffness');
  assert.deepEqual([unloaded.values.length, loaded.values.length], ['10.0', '16.0']);
  assert.deepEqual([unloaded.values.k, loaded.values.k], ['—', '?']);
  const [waiting] = spring('half');
  assert.equal(waiting.weight, 3);
  assert.equal(waiting.load, 0);
  assert.equal(waiting.values.length, '10.0');
  const [, pending] = spring('hook-again');
  assert.deepEqual(pending.values, { load: '0.0', length: '?', ext: '?', k: '?' });
  const [, half] = spring('hook-again', true);
  assert.deepEqual(half.values, { load: '3.0', length: '8.0', ext: '3.0', k: '100' });
});

test('both the load and the graph use the resting reading, with room for a sudden full-scale step', () => {
  const fig = example<SpringFig>(hookesLaw, 'graph', 'spring');
  const y = (x: number) => stand.top + (fig.L0 + x) * 100 * stand.cm + stand.hook + stand.weightHeight;
  for (let force = 0; force <= 6; force += 0.5) {
    const [n] = springColumns(fig, force);
    assert.equal(n.load, force);
    assert.equal(n.values.ext, (force * 2).toFixed(1));
    let state = { x: 0, v: 0 };
    for (let i = 0; i < 180; i++) {
      state = bobStep(state, n.rest, bobOmega(n.k, Math.max(0.5, force)), stand.damping, 1 / 60);
      assert.ok(y(state.x) < stand.bench);
    }
    assert.ok(Math.abs(y(state.x) - y(n.rest)) < 0.01);
  }
});

test('a wire section compares full diameters with a common scale, not a pre-computed answer', () => {
  for (const id of ['hook', 'stress', 'error']) {
    const cols = wireColumns(example<WireFig>(stressStrainYoung, id, 'wire'));
    assert.equal(cols[0].diameter, '0.50');
    for (const c of cols) {
      assert.deepEqual(c.rows, []);
      assert.doesNotMatch(c.description, /π|area|strain|0\.196|0\.785|2\.183|1\.091/i);
    }
    if (id === 'hook') {
      assert.equal(cols[1].sectionWidth, 2 * cols[0].sectionWidth);
      assert.ok(cols.every((c) => c.drawnExtension === 0));
    }
  }
});

test('2.183 mm is visible before converting it to strain; the second wire stays masked until check', () => {
  const wire = (id: string, checked = false) => example<WireFig>(stressStrainYoung, id, 'wire', checked);
  const [a] = wireColumns(wire('strain'));
  assert.equal(a.length, '1.500');
  assert.equal(a.rows.find((row) => row.id === 'ext')?.value, '2.183');
  assert.equal((2.183 / 1.5).toFixed(2), '1.46');
  const [column] = wireColumns({ ...wire('young'), rows: ['stress', 'ext', 'E'] });
  assert.equal(column.length, '1.500');
  assert.deepEqual(column.rows.map((r) => r.value), ['306', '2.183', '?']);
  assert.doesNotMatch(column.description, /1\.46|210 GPa/);
  const before = wireColumns(wire('hook-again'));
  assert.deepEqual(before.map((c) => c.drawnExtension), [0, 0]);
  assert.deepEqual(before.map((c) => c.rows.at(-1)?.value), ['2.183', '?']);
  assert.doesNotMatch(before[1].description, /1\.091/);
  const after = wireColumns(wire('hook-again', true));
  assert.deepEqual(after.map((c) => c.rows.at(-1)?.value), ['2.183', '1.091']);
  assert.equal(after[0].drawnExtension, 2 * after[1].drawnExtension);
});

test('the copper plot has no return during prediction; identical, elastic and plastic endpoints stay distinct', () => {
  const plot = (id: string) => example<MaterialFig>(readingMaterialGraphs, id, 'material');
  for (const id of ['hook', 'left-strain', 'hook-again']) {
    assert.equal(copperReading(plot(id)).release, undefined);
  }
  for (let reach = 0; reach <= 5; reach += 0.5) {
    const { release, stress } = copperReading(plot('release'), reach);
    assert.ok(release);
    assert.ok(Math.abs(release.recovered + release.permanent - reach) < 1e-10);
    assert.ok(Math.abs(release.recovered * 120 - stress) < 1e-10);
    assert.equal(release.permanent === 0, reach <= 1.5);
  }
  assert.deepEqual(copperReading(plot('release'), 5).release, { permanent: 3, recovered: 2 });
});
