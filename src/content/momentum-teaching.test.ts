import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collisions } from './collisions.ts';
import { keepingBalance } from './keeping-balance.ts';
import { momentumLesson } from './momentum.ts';
import { turningForces } from './turning-forces.ts';
import type { Lesson, Screen } from './types.ts';
import { shownFigOf } from '../session/logic.ts';

function page<K extends Screen['kind']>(lesson: Lesson, id: string, kind: K): Extract<Screen, { kind: K }> {
  const found = [...lesson.story, ...lesson.skillCheck].find(s => s.id === id);
  assert.equal(found?.kind, kind, lesson.id + '/' + id);
  return found as Extract<Screen, { kind: K }>;
}

const figure = (lesson: Lesson, id: string) => shownFigOf(lesson, lesson.story.findIndex(s => s.id === id));

test('the change and total explanations show the right signed motion without giving the next result', () => {
  const change = figure(momentumLesson, 'change');
  assert.ok(change?.kind === 'wall' && change.at === 'after');
  assert.deepEqual(change.trolleys, ['A']);
  assert.equal(change.p, undefined); // display signed velocity
  assert.equal(change.ledger, undefined);
  const total = figure(momentumLesson, 'total');
  assert.ok(total?.kind === 'bodies' && total.shared);
  assert.deepEqual(total.bodies.map(b => [b.id, b.v]), [['A', 1.5], ['C', -1]]);
  assert.equal(total.total, undefined);
  assert.equal(total.p, undefined);
});

test('compare magnitudes, but ask for a signed change and a genuine velocity error', () => {
  assert.match(page(momentumLesson, 'hook', 'predict').prompt, /magnitude/);
  const returnToWall = page(momentumLesson, 'hook-again', 'estimate');
  assert.equal(returnToWall.answer, -2);
  assert.match(returnToWall.why, /(?:size|magnitude|\|Δp\|).*2\.00.*1\.20/i);
  const audit = page(momentumLesson, 'dropped-sign', 'spotError');
  assert.match(audit.prompt, /first/i);
  assert.match(audit.lines.find(l => l.wrong)!.text, /v = \+1\.0/);
  assert.doesNotMatch(audit.why, /\bB\b/); // standalone Practice only introduces A
  const [a, b] = page(momentumLesson, 'rebound', 'examCard').parts;
  assert.match(b.text, /magnitude|\|Δp\|/);
  assert.match(b.text, /before|incoming|time order/i);
  assert.doesNotMatch(a.why, /one mark/i);
});

test('free fall: use the velocity at 1.2 s, not an invented impact or an early rounding', () => {
  const drop = page(momentumLesson, 'drop-error', 'spotError');
  assert.match(drop.prompt, /air resistance/i);
  assert.match(drop.prompt, /down.*positive/i);
  assert.doesNotMatch(JSON.stringify(drop), /lands|impact/i);
  const v = (9.81 * 1.2).toFixed(3);
  const p = (Number(v) * 0.50).toFixed(2);
  assert.match(drop.lines.find(l => l.id === 'v')!.text, /11\.772/);
  assert.ok(drop.lines.find(l => l.wrong)!.fix?.includes('0.50 × ' + v + ' ≈ ' + p));
  assert.doesNotMatch(drop.why, /11\.8/);
  assert.match(page(momentumLesson, 'tennis', 'choice').why, /−3\.016/);
});

test('the pair, not either trolley alone, conserves horizontal momentum on the level track', () => {
  const law = page(collisions, 'conserved', 'text');
  const explanation = law.body.join(' ');
  assert.match(explanation, /B pushes A left/);
  assert.match(explanation, /A pushes B right/);
  assert.match(explanation, /every instant/);
  assert.match(explanation, /F = ma/);
  assert.match(explanation, /same (?:contact )?time/);
  assert.match(explanation, /external.*(?:force|push)/);
  assert.match(page(collisions, 'method', 'text').body.join(' '), /stick.*(?:separate|bounce)/i);
  assert.match(page(collisions, 'head-on', 'build').choose!.options.find(o => o.id === 'average')!.hint!, /velocities/);
  assert.match(page(collisions, 'wagons', 'build').why, /1\.875.*≈.*1\.88/);
});

test('the spring belongs to the system; part a gives a velocity without stating the next answer', () => {
  const card = page(collisions, 'release', 'examCard');
  assert.match(card.context, /(?:negligible mass|light spring|massless spring)/);
  assert.match(card.context, /(?:smooth|external)/);
  const [a, b] = card.parts;
  assert.match(a.why, /\+0\.60/);
  assert.doesNotMatch(a.why, /total|zero|= 0\b|one mark/i);
  assert.doesNotMatch(b.why, /spring is an internal force/i);
  assert.match(b.why, /zero/);
  assert.match(b.why, /−0\.72/);
  assert.match(b.why, /\+0\.72/);
});

test('the perpendicular arm x is not the distance r to the hand, even in the final build', () => {
  const line = figure(turningForces, 'line');
  assert.ok(line?.kind === 'spanner' && line.perp === 'shown');
  assert.deepEqual(line.pulls, [{ who: 'PRIYA', r: 0.3, angle: 30 }]);
  assert.equal(line.moment, undefined);
  assert.match(page(turningForces, 'tom', 'choice').prompt, /perpendicular|at right angles.*moment/i);
  assert.match(page(turningForces, 'slide', 'choice').prompt, /always/);
  const [a, b] = page(turningForces, 'bolt', 'examCard').parts;
  assert.ok(a.kind === 'build' && b.kind === 'order');
  assert.equal(a.build.result.symbol, 'r');
  assert.equal(a.build.equation, 'r = {M} ÷ ({F} × sin {θ})');
  assert.equal(a.build.result.value.toFixed(3), ((90 / 250) / Math.sin(Math.PI / 3)).toFixed(3));
  assert.match(a.why, /90 ÷ \(250 × sin 60°\) ≈ 0\.416/);
  assert.doesNotMatch(a.why, /90 ÷ 217|one mark/i);
  assert.match(b.steps.find(s => s.id === 'less')!.text, /about 217|≈ 217/);
  assert.match(b.steps.find(s => s.id === 'same')!.text, /smaller component/);
});

test('standalone applications specify the direction, point of application and moment arms', () => {
  const pole = page(turningForces, 'pole-error', 'spotError');
  assert.match(pole.prompt, /right/);
  assert.match(pole.prompt, /tip|end/);
  assert.match(pole.why, /cos 30°.*≈ 86\.6.*clockwise/);
  const pedal = page(turningForces, 'pedal', 'build');
  assert.match(pedal.prompt, /right/);
  assert.match(pedal.why, /clockwise/);
  assert.match(page(turningForces, 'wheel', 'spotError').prompt, /(?:far left.*far right|horizontal diameter|9 o’clock.*3 o’clock)/);
  const box = page(keepingBalance, 'box', 'build');
  assert.match(box.prompt, /300.*1\.60.*100.*0\.60.*400/);
  assert.match(page(keepingBalance, 'beam', 'build').prompt, /uniform.*3\.0.*600.*1\.0/i);
  const barrow = page(keepingBalance, 'barrow', 'build');
  assert.match(barrow.prompt, /horizontal/i);
  assert.match(barrow.prompt, /vertically|vertical lift/i);
  assert.match(barrow.why, /≈ 133/);
});

test('the centre-of-gravity introduction illustrates the beam’s own weight, not the next test or previous riders', () => {
  const beam = figure(keepingBalance, 'cg');
  assert.ok(beam?.kind === 'beam' && beam.weight && beam.weight > 0);
  assert.deepEqual(beam.loads, []);
  assert.deepEqual(beam.supports, [beam.L / 2]);
  assert.notEqual(beam.L, 3);
  assert.match(keepingBalance.card.idea, /total.*same point/i);
  assert.doesNotMatch(page(keepingBalance, 'trestles', 'examCard').parts[0].why, /one mark/i);
});
