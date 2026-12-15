import test from 'node:test';
import assert from 'node:assert/strict';
import { learnerScreen } from './learner-screen.ts';
import { lessons } from './lessons.ts';
import { predictionDisplay } from './prediction-display.ts';

test('forecasts keep all option identities, truth values, order, apparatus and response action', () => {
  for (const id of ['momentum', 'moments', 'balance', 'conservation', 'viscosity', 'material-graphs']) {
    const raw = lessons[id].story[1];
    assert.ok(raw.kind === 'predict');
    const before = JSON.stringify(raw);
    const view = learnerScreen(id, raw);
    const meaning = (s: typeof raw) => s.options.map(({label, ...option}) => option);
    assert.deepEqual(meaning(view), meaning(raw), id);
    assert.equal(view.after, raw.after);
    assert.equal(view.fig, raw.fig);
    assert.equal(view.options.at(-1)?.label, "I'm not sure");
    assert.equal(new Set(view.options.map(opt => opt.label)).size, raw.options.length);
    assert.deepEqual(predictionDisplay(id, view), view);
    assert.equal(predictionDisplay('unknown', raw), raw);
    assert.equal(JSON.stringify(raw), before, id);
  }
});

test('the shared incoming velocity and common launch point are clear even in a still', () => {
  const wall = learnerScreen('momentum', lessons.momentum.story[1]);
  assert.ok(wall.kind === 'predict');
  assert.match(wall.prompt, /Both.*1\.5\sm\/s.*rebounds.*1\.0\sm\/s.*B stops.*magnitude/);
  const cliff = learnerScreen('conservation', lessons.conservation.story[1]);
  assert.ok(cliff.kind === 'predict');
  assert.match(cliff.options.find(o => o.id === 'A')!.label, /45° up/);
  assert.match(cliff.options.find(o => o.id === 'C')!.label, /45° down/);
  assert.equal(cliff.options.find(o => o.correct)?.id, 'same');
});

test('the lift action runs the experiment before the original at-rest check', () => {
  const id = 'normal-reaction';
  const raw = lessons[id].story[1];
  assert.ok(raw.kind === 'predict');
  const view = learnerScreen(id, raw);
  assert.equal(raw.after, 'Check at rest');
  assert.deepEqual(view, { ...raw, after: 'Run the lift' });
  assert.equal(predictionDisplay(id, view), view);
  assert.equal(predictionDisplay('unrelated', raw), raw);
  for (const other of [{ ...raw, id: 'later' }, { ...raw, after: 'Inspect' }]) {
    assert.equal(predictionDisplay(id, other), other);
  }
});
