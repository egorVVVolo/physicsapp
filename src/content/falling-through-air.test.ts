// Every number in "Falling through air" is recomputed from the model, and every wrong option is a named mistake.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fallingThroughAir as L, ANSWERS as X, CASE_VT, CHUTE, CYCLIST, SHUTTLE, SKY, STACK, TUCK } from './falling-through-air.ts';
import { skydive, terminalVelocity, dragConstantFor, fallVtCurve, fallFromRest } from '../physics/drag.ts';
import { lessons } from './lessons.ts';
import { course } from './course.ts';
import type { BuildScreen, EstimateScreen, ExamCardScreen, FallVtFig, GraphPickScreen, OptionQuestion, OrderScreen } from './types.ts';

const all = [...L.story, ...L.skillCheck];
const fallVtPoints = (f: FallVtFig) => fallVtCurve(f.curve, f.vt, f.chute, f.tEnd, 0.25);
const q = (id: string) => all.find((s) => s.id === id) as OptionQuestion;
const label = (id: string, opt: string) => q(id).options.find((o) => o.id === opt)!.label;
const right = (id: string) => q(id).options.find((o) => o.correct)!.id;
const build = (id: string) => all.find((s) => s.id === id) as BuildScreen;
const chip = (b: Pick<BuildScreen, 'chips'>, id: string) => b.chips.find((c) => c.id === id)!.label;
const NB = ' ';
const V = `${NB}m${NB}s⁻¹`;
const A = `${NB}m${NB}s⁻²`;
const g = 9.81;
const near = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`);

test('the puzzle: four times the weight, twice the terminal velocity, 2.40 m s⁻¹ (an estimate)', () => {
  // drag = kv² = weight for both: (v_stack / v_one)² = 4
  near((X.stack.right / CASE_VT) ** 2, STACK);
  const est = L.story.find((s) => s.id === 'hook-again') as EstimateScreen;
  near(est.answer, 2.4);
  assert.ok(est.scale.min < est.answer && est.scale.max > est.answer);
  assert.notEqual((est.scale.min + est.scale.max) / 2, est.answer);
  assert.ok(est.why.includes(`2.40${V}`));
  const hook = L.story.find((s) => s.id === 'hook')!;
  assert.ok(hook.kind === 'predict' && hook.options.some((o) => o.id === 'twice'));
  assert.ok(hook.kind === 'predict' && hook.options.find((o) => o.id === 'twice')!.correct);
});

test('the skydiver: a = g at the start, near 50 m s⁻¹ at 15 s, 6.0 m s⁻¹ under the canopy', () => {
  near(X.startA, g);
  assert.equal(label('start-a', 'right'), `9.81${A}`);
  assert.match(q('start-a').prompt, /at rest relative to still air.*Neglect upthrust/);
  assert.match(q('start-a').why, /no drag at release.*upthrust neglected.*downwards/);
  assert.ok(X.at15 > 49.5 && X.at15 < SKY.vt);
  near(skydive(SKY.tEnd, { vt1: SKY.vt, vt2: CHUTE.vt, open: CHUTE.open, inflate: CHUTE.inflate }).v, CHUTE.vt, 1e-2);
  assert.equal(right('chute-dir'), 'right');
});

test('only at terminal velocity do D and W both equal 686.7 N; the trace at 15 s is still climbing', () => {
  const o = L.story.find((s) => s.id === 'why-steady') as OrderScreen;
  assert.deepEqual(o.steps.map((s) => s.id), ['faster', 'shrinks', 'a', 'equal', 'steady']);
  assert.ok(o.steps[3].text.includes(`686.7${NB}N`));
  assert.match(o.prompt, /near|approach/i);
  assert.ok(X.at15 < SKY.vt);
  assert.match(q('down').options.find(o => o.correct)!.label, /towards|approaches/);
});

test('the opening frame shows a partly inflated chute, not the graph about to be assessed', () => {
  const intro = L.story.find(s => s.id === 'chute');
  assert.ok(intro?.kind === 'text' && intro.fig?.kind === 'fall');
  const fig = intro.fig;
  assert.ok('skydiver' in fig.body && fig.body.skydiver.chute);
  assert.ok(typeof fig.at === 'number' && fig.at > CHUTE.open && fig.at < CHUTE.open + CHUTE.inflate);
  assert.ok(!fig.play && !fig.graph && !fig.speeds);
  const pick = L.story.find(s => s.id === 'chute-graph');
  assert.ok(pick?.kind === 'graphPick' && pick.scene?.kind === 'fall');
  assert.equal(pick.scene.at, fig.at);
  assert.ok(!pick.scene.graph && !pick.scene.play);
  assert.match(pick.prompt, /down.*positive/i);
  // The retry directs attention to the learner's own curve, not a tour of the right one.
  assert.match(pick.graphs.find(g => g.id === 'A')!.hint ?? '', /slope.*\?/i);
  assert.match(pick.graphs.find(g => g.id === 'C')!.hint ?? '', /v = 0.*\?/);
  for (const graph of pick.graphs) assert.doesNotMatch(graph.hint ?? '', /graph B|6\.0|must curve/);
  assert.match(pick.why, /above zero.*6\.0|6\.0.*above zero/);
  const direction = q('chute-dir');
  assert.ok(direction.fig?.kind === 'fall' && direction.fig.graph && direction.fig.at === 'end');
});

test('the square-law example stays on Ines; the two case speeds appear only after the estimate', () => {
  const square = L.story.find(s => s.id === 'square');
  assert.ok(square?.kind === 'text' && square.fig?.kind === 'fall');
  const fig = square.fig;
  assert.ok('skydiver' in fig.body && !fig.body.skydiver.chute);
  assert.ok(typeof fig.at === 'number' && fig.at > 0 && fig.at < CHUTE.open && !fig.play && fig.forces);
  assert.match(square.body.join(' '), /model.*D = kv²/i);
  assert.equal(fig.speeds, 'shown');
  assert.equal(fallFromRest(fig.at, SKY.vt).v.toFixed(2), '30.00');
  assert.match(square.body.join(' ').replaceAll(NB, ' '), /10.*30.*3² = 9/);
  const estimate = L.story.find(s => s.id === 'hook-again');
  assert.ok(estimate?.kind === 'estimate' && estimate.fig?.kind === 'fall' && estimate.after?.kind === 'fall');
  for (const step of L.story.slice(0, L.story.indexOf(estimate) + 1)) {
    if (!('fig' in step) || step.fig?.kind !== 'fall' || !('cases' in step.fig.body)) continue;
    if (step.fig.body.cases.length > 1) {
      assert.equal(step.fig.speeds, 'unknown', step.id);
      assert.ok(!step.fig.play, step.id);
    }
  }
  assert.equal(estimate.after.speeds, 'shown');
  assert.equal(estimate.after.at, 'end');
  for (const entry of [L.story[0], L.recap]) {
    assert.ok(entry && 'fig' in entry && entry.fig?.kind === 'fall');
    assert.ok(entry.fig.play && entry.fig.at === 'end' && entry.fig.speeds === 'shown');
  }
});

test('terminal velocity is a steady state for the current posture, not a maximum', () => {
  const terminal = L.story.find((s) => s.id === 'terminal');
  assert.ok(terminal?.kind === 'text');
  assert.match(terminal.body[0], /steady speed approached in this position/);
  assert.doesNotMatch(terminal.body[0], /top speed|maximum/);
  assert.ok(L.skillCheck.find((s) => s.id === 'down')?.kind === 'choice');
});

test('terminal velocity built from m, g and k: v = √(mg ÷ k) = 50.0 m s⁻¹', () => {
  const b = build('vt-build');
  near(b.result.value, 50, 1e-9);
  near(X.vt.right, terminalVelocity(SKY.m, X.vt.k));
  near(X.vt.k, dragConstantFor(SKY.m, SKY.vt));
  assert.equal(chip(b, 'k'), `0.27468${NB}N${NB}s²${NB}m⁻²`);
  assert.equal(chip(b, 'weight'), `686.7${NB}N`);
  assert.deepEqual(b.boxes, { m: 'mass', g: 'field', k: 'k' });
  const read = (box: string) => parseFloat(chip(b, b.boxes[box]));
  near(Math.sqrt(read('m') * read('g') / read('k')), b.result.value);
});

test('just after the parachute opens: D = 5.0 W, a = 4.0 g = 39.2 m s⁻² upward (built)', () => {
  assert.equal(X.peak.ratio, 5);
  near(X.peak.right, (X.peak.ratio - 1) * g);
  const b = build('peak');
  near(b.result.value, (X.peak.drag - SKY.m * g) / SKY.m, 1e-9);
  near(b.result.value, 39.24, 0.01);
  const read = (box: string) => parseFloat(chip(b, b.boxes[box]));
  near((read('D') - read('W')) / read('m'), b.result.value);
  assert.equal(chip(b, 'drag'), `3433.5${NB}N`);
  assert.equal(chip(b, 'sum'), `4120.2${NB}N`);
  assert.match(b.why, /39\.24.*≈ 39\.2/);
  assert.ok(X.peak.t > CHUTE.open && X.peak.t < CHUTE.open + CHUTE.inflate);
});

test('the graph of the parachute: the model curve levels off at 50, then at 6.0; the wrong ones are named mistakes', () => {
  const s = L.story.find((x) => x.id === 'chute-graph') as GraphPickScreen;
  const curve = (id: string) => (s.graphs.find((gr) => gr.id === id)!.fig as FallVtFig).curve;
  assert.equal(s.graphs.find((gr) => gr.correct)!.id, 'B');
  assert.deepEqual([curve('A'), curve('B'), curve('C')], ['straight', 'model', 'stop']);
  for (const gr of s.graphs) assert.ok(gr.correct || gr.hint, gr.id);
  const f = s.graphs[1].fig as FallVtFig;
  const model = fallVtPoints(f);
  near(model[model.length - 1].v, CHUTE.vt, 0.02);
  assert.ok(model.find((r) => r.t === CHUTE.open)!.v > 49.5);
  const stop = fallVtPoints({ ...f, curve: 'stop' });
  assert.equal(stop[stop.length - 1].v, 0);
  const straight = fallVtPoints({ ...f, curve: 'straight' });
  near(straight.find((r) => r.t === 2)!.v, 2 * g, 1e-9); // a = g until it hits 50
  // the scene above the graphs shows no graph
  assert.ok(s.scene && s.scene.kind === 'fall' && !s.scene.graph);
});

test('the same axes for all three graphs of one question', () => {
  for (const id of ['chute-graph', 'tuck']) {
    const s = all.find((x) => x.id === id) as GraphPickScreen;
    const figs = s.graphs.map((gr) => gr.fig as FallVtFig);
    for (const f of figs) {
      assert.equal(f.vt, figs[0].vt);
      assert.equal(f.tEnd, figs[0].tEnd);
      assert.deepEqual(f.chute, figs[0].chute);
    }
  }
});

test('tucking in: the terminal velocity rises to 60 m s⁻¹ (graph C)', () => {
  const s = all.find((x) => x.id === 'tuck') as GraphPickScreen;
  assert.equal(s.graphs.find((gr) => gr.correct)!.id, 'C');
  const f = s.graphs.find((gr) => gr.correct)!.fig as FallVtFig;
  assert.equal(f.chute.vt, TUCK.vt);
  const pts = fallVtPoints(f);
  assert.ok(pts[pts.length - 1].v > 58 && pts[pts.length - 1].v < TUCK.vt);
  assert.ok(pts.find((r) => r.t === TUCK.open)!.v > 49.5); // the same line until she tucks in
});

test('Skill check: cyclist 16.0 m s⁻¹ (built), exam card shuttlecock 5.81 m s⁻²', () => {
  const b = build('cyclist');
  near(b.result.value, CYCLIST.v * Math.sqrt(CYCLIST.push / CYCLIST.drag));
  near(b.result.value, 16, 1e-9);
  assert.equal(chip(b, 'linear'), `32.0${V}`);
  assert.equal(chip(b, 'diff'), `90${NB}N`);
  const card = all.find((s) => s.id === 'shuttle') as ExamCardScreen;
  const [a, bb] = card.parts;
  assert.ok(a.kind === 'build' && bb.kind === 'order');
  if (a.kind === 'build') {
    near(a.build.result.value, (SHUTTLE.m * g - SHUTTLE.drag) / SHUTTLE.m);
    near(a.build.result.value, 5.81, 0.01);
    const read = (box: string) => parseFloat(chip(a.build, a.build.boxes[box]));
    near((read('W') - read('D')) / read('m'), a.build.result.value);
    assert.equal(chip(a.build, 'weight'), `0.04905${NB}N`);
    assert.equal(chip(a.build, 'added'), `0.06905${NB}N`);
    assert.match(a.why, /0\.04905.*0\.020.*0\.02905.*0\.0050.*5\.81.*down/);
  }
  assert.equal(a.marks + bb.marks, 5);
  assert.equal(right('down'), 'right');
});

test('every option label is different within a question', () => {
  for (const s of all) {
    if (s.kind === 'choice' || s.kind === 'tapFig') {
      const labels = s.options.map((o) => o.label);
      assert.equal(new Set(labels).size, labels.length, `${s.id}: two options read the same: ${labels.join(' | ')}`);
    }
    if (s.kind === 'build') {
      const labels = s.chips.map((c) => c.label);
      assert.equal(new Set(labels).size, labels.length, `${s.id}: two chips read the same: ${labels.join(' | ')}`);
    }
  }
});

test('the lesson is playable from the map', () => {
  assert.equal(lessons[L.id]?.id, L.id);
  assert.ok(course.levels.flatMap((lv) => lv.lessons).some((l) => l.id === L.id && l.ready));
});

test('the cyclist calibration ends at the observed point, not at the speed being assessed', () => {
  const b = L.skillCheck.find(s => s.id==='cyclist') as BuildScreen;
  const fig = b.fig;
  assert.ok(fig?.kind==='plot');
  assert.equal(fig.x.max,CYCLIST.v);
  assert.equal(fig.y.max,CYCLIST.drag);
  assert.deepEqual(fig.points.at(-1),{x:CYCLIST.v,y:CYCLIST.drag});
  assert.ok(fig.points.every(p=>Math.abs(p.y-CYCLIST.drag*(p.x/CYCLIST.v)**2)<1e-8));
  assert.ok(fig.x.max<X.cyclist.right && fig.y.max<CYCLIST.push);
  assert.match(fig.description ?? '',/30 N at 8 m\/s/);
  assert.doesNotMatch(b.prompt,/pedals push/);
});
