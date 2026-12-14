import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { course } from '../content/course.ts';
import { COPPER, loadingStress } from '../physics/materials.ts';
import { observation } from './opening.ts';

const ids = course.levels.filter(l => l.id !== 'motion').flatMap(l => l.lessons.filter(t => t.ready).map(t => t.id));

test('every lab can change one observation without editing the saved diagram or opening the prediction', () => {
  const labels = new Set<string>();
  for (const id of ids) {
    const intro = lessons[id].story[0];
    assert.equal(intro.kind, 'intro', id);
    const original = structuredClone(intro);
    const changed = observation(intro.fig);
    assert.ok(changed, id);
    assert.deepEqual(intro, original, id);
    assert.equal(changed.fig.kind, intro.fig.kind, id);
    assert.notDeepEqual(changed.fig, intro.fig, id);
    assert.ok(changed.label.length <= 21 && changed.note.length <= 124, id);
    labels.add(changed.label);
    assert.equal(lessons[id].story[1].kind, 'predict', id);
  }
  assert.equal(labels.size, ids.length);
});

test('pre-prediction comparisons stop before the result the learner needs to work out', () => {
  const view = (id: string) => {
    const intro = lessons[id].story[0];
    assert.equal(intro.kind, 'intro');
    return observation(intro.fig)!.fig;
  };
  const collision = view('collisions');
  assert.equal(collision.kind, 'collide');
  assert.equal(collision.at, undefined);
  assert.notEqual(collision.ledger, 'shown');
  assert.notEqual(collision.play, true);
  const tank = view('density-upthrust');
  assert.equal(tank.kind, 'tank');
  assert.equal(tank.at, 'boat');
  assert(!tank.drop && !tank.compare && !tank.levels);
  const instrument = view('material-graphs');
  assert.equal(instrument.kind, 'material');
  assert(!instrument.unload);
  const wires = view('young');
  assert.equal(wires.kind, 'wire');
  assert.equal(wires.stretch, 'hidden');
  const ball = view('viscosity');
  assert.equal(ball.kind, 'tube');
  assert.deepEqual(ball.balls, [0.001]);
  const spring = view('strain-energy');
  assert.equal(spring.kind, 'launcher');
  assert(!spring.rows?.includes('E') && !spring.speed);
});

test('the first straight copper segment reaches the same bend as the full trace', () => {
  const intro = lessons['material-graphs'].story[0];
  assert.equal(intro.kind, 'intro');
  const view = observation(intro.fig)!;
  assert.equal(view.fig.kind, 'material');
  assert.equal(view.fig.reach, 1.5);
  const strain = view.fig.reach / 1000;
  assert.equal(strain, COPPER.yieldStrain);
  assert.equal(loadingStress(strain, view.fig.E), 180e6);
  assert.equal(180e6 / strain, 120e9);
  for (const alt of [view.before, view.after]) assert.match(alt, /0\.0015.*180 MPa/);
});

test('the diagrams describe measurements and directions instead of repeating their captions', () => {
  for (const id of ids) {
    const intro = lessons[id].story[0];
    assert.equal(intro.kind, 'intro');
    const changed = observation(intro.fig)!;
    for (const alt of [changed.before, changed.after]) {
      assert(alt && alt.length >= 24 && alt.length <= 180, id + ' alternative text');
      assert.notEqual(alt, intro.body, id);
      assert.notEqual(alt, changed.note, id);
    }
    assert.notEqual(changed.before, changed.after, id);
  }
  const crate = lessons['free-body'].story[0];
  assert.equal(crate.kind, 'intro');
  assert.match(observation(crate.fig)!.before, /120 N.*30°/);
});
