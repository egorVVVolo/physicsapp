// Energy retakes use the exact authored question bank. Check the learner's presentation
// separately from the input to tab-checkpoint, including the feedback after a miss.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lessons } from './lessons.ts';
import { questionIds, type Screen } from './types.ts';
import { figNumbers, itemsOf, shownFigOf } from '../session/logic.ts';

const clean = (text: string) => text.replaceAll('\u00a0', ' ');

function get<K extends Screen['kind']>(id: string, key: string, kind: K): Extract<Screen, { kind: K }> {
  const lesson = lessons[id];
  const s = [...lesson.story, ...lesson.skillCheck].find(item => item.id === key);
  assert.ok(s && s.kind === kind, id + '/' + key);
  return s as Extract<Screen, { kind: K }>;
}

test('the first mistake in the push is the distance, not rounding a weight', () => {
  const explore = get('work', 'ramp', 'explore');
  const error = get('work', 'ramp-error', 'spotError');
  for (const prompt of [explore.instruction, error.prompt]) {
    assert.match(prompt, /frictionless|no friction/i);
    assert.match(prompt, /stead/i);
    assert.match(prompt, /along|parallel/i);
  }
  assert.match(error.prompt, /first/i);
  assert.ok(error.fig?.kind === 'ramp' && error.fig.push === 'afterCheck' && error.fig.work);
  assert.deepEqual(error.lines.filter(l => l.wrong).map(l => l.id), ['ds']);
  const submitted = clean(error.lines.map(l => l.text).join(' '));
  assert.match(submitted, /470\.88 J/);
  assert.match(submitted, /470\.88 ÷ 1\.2 ≈ 392 N/);
  assert.doesNotMatch(submitted, /156\.96|157 N|÷ 3\.0/);
  assert.match(clean(error.why), /470\.88 ÷ 3\.0 = 156\.96 N ≈ 157 N/);
  assert.match(clean(get('work', 'energy', 'text').body.join(' ')), /600 J.*(ground|surroundings)/);
});

test('each change of subject has its own explanatory scene, without the next answer', () => {
  const fig = (lessonId: string, id: string) => {
    const lesson = lessons[lessonId];
    const s = get(lessonId, id, 'text');
    assert.ok(s.fig, lessonId + '/' + id);
    assert.equal(shownFigOf(lesson, lesson.story.indexOf(s)), s.fig);
    assert.ok(figNumbers(lesson).of[id] > 0);
    return s.fig;
  };
  const angle = fig('work', 'angle');
  assert.ok(angle.kind === 'platform' && angle.forces && !angle.work);
  assert.deepEqual(angle.lanes.map(lane => [lane.name, lane.angle]), [['NADIA', 90]]);
  const gpe = fig('ke-gpe', 'gpe');
  assert.ok(gpe.kind === 'height' && gpe.m === 1200 && gpe.h > 0 && gpe.h !== 9 && !gpe.match);
  const losses = fig('conservation', 'losses');
  const slide = get('conservation', 'slide', 'build').fig;
  assert.ok(losses.kind === 'slide' && losses.friction === 'shown' && slide?.kind === 'slide');
  assert.notEqual(losses.F, slide.F);
  assert.notEqual(losses.F * losses.L, slide.F * slide.L);
  assert.ok(losses.m * 9.81 * losses.h > losses.F * losses.L);
  const cliff = fig('conservation', 'start-speed');
  assert.ok(cliff.kind === 'cliff' && !cliff.play && !cliff.follow && !cliff.landing);
  assert.deepEqual(cliff.stones.map(s => s.angle), [45, 0, -45]);
  const winch = fig('power', 'efficiency');
  assert.ok(winch.kind === 'winch' && winch.useful !== 'shown' && !winch.efficiency);
});

test('speed squared: doubling, tripling and quadrupling are distinct predictions about the total', () => {
  const square = get('ke-gpe', 'square', 'explore').question;
  assert.match(square.options.find(o => o.id === 'again')!.label, /tripl/i);
  assert.match(square.options.find(o => o.id === 'again')!.hint!, /gain|extra|added/i);
  assert.match(square.options.find(o => o.correct)!.label, /quadrupl|four times/i);
  assert.doesNotMatch(JSON.stringify(square), /180\s*kJ/);
  assert.match(get('ke-gpe', 'gpe', 'text').body.join(' '), /final.*initial|up.*positive/i);
});

test('different flight times do not answer the speed question; drop has its own positive symbol', () => {
  const hook = get('conservation', 'hook', 'predict');
  assert.match(hook.prompt, /greatest speed/i);
  assert.doesNotMatch(hook.prompt, /fastest/i);
  assert.match(hook.options.find(o => o.id === 'C')!.label, /45°/);
  const launch = get('conservation', 'start-speed', 'text').body.join(' ');
  assert.match(launch, /sea.*zero|zero.*sea/i);
  assert.match(launch, /positive.*drop/i);
  assert.match(launch, /½mu² \+ mgH/);
  assert.doesNotMatch(launch, /mgΔh|2as|23\.2/);
  assert.match(get('conservation', 'sea-speed', 'estimate').prompt, /estimate/i);
  assert.doesNotMatch(lessons.conservation.card.formula, /mgΔh/);
});

test('power compares separate steady rides; neither order prompt nor estimate gives away the answer', () => {
  assert.match(get('power', 'intro', 'intro').body, /still air/i);
  assert.match(get('power', 'faster', 'explore').instruction, /steady/i);
  const proof = get('power', 'why-cube', 'order');
  assert.doesNotMatch(proof.prompt, /eight|8|v³|4 × 2/i);
  assert.match(proof.steps[1].text, /this|that|increased/i);
  assert.match(proof.steps[2].text, /force|drag/i);
  const est = get('power', 'at-12', 'estimate');
  assert.match(est.prompt, /estimate/i);
  assert.doesNotMatch(est.prompt, /432/);
  assert.doesNotMatch(lessons.power.youCanNow.join(' '), /find an input/i);
});

test('only the final optional screen adds the independent energy ratio; no new graded key', () => {
  const lesson = lessons.power;
  const items = itemsOf(lesson);
  assert.equal(items.length, 20);
  assert.equal(lesson.minutes, 11);
  const item = items.at(-1)!;
  assert.ok(item.kind === 'screen' && item.screen.kind === 'challenge');
  assert.equal(item.screen, lesson.challenge);
  assert.equal(item.screen.id, 'energy-ledger');
  assert.deepEqual(questionIds(item.screen), []);
  const { prompt, hint, solution } = item.screen;
  assert.match(clean(prompt), /2\.40 kJ/);
  assert.match(clean(prompt), /tray.*360 J/i);
  assert.match(clean(prompt), /240 J/);
  assert.match(prompt, /rest/i);
  assert.match(prompt, /only.*crate.*useful/i);
  assert.match(prompt, /%/);
  assert.doesNotMatch(prompt + hint, /75%|0\.75|1800|2400|÷/);
  assert.match(clean(solution), /2400.*360.*240.*1800.*75%/);
});
