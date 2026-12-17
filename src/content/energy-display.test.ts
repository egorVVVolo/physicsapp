// Energy retakes use the exact authored question bank. Check the learner's presentation
// separately from the input to tab-checkpoint, including the feedback after a miss.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lessons } from './lessons.ts';
import { questionIds, type OrderScreen, type Screen } from './types.ts';
import { energyDisplay } from './energy-display.ts';
import { bankOf, examCardsOf } from '../practice/bank.ts';
import { emptyMemory } from '../practice/memory.ts';
import { packPractice, unpackPractice } from '../practice/tab-checkpoint.ts';
import { entriesOf, ribbonOf, skillCheckScore, trippedUp } from '../session/breakdown.ts';
import { figNumbers, itemsOf, shownFigOf, startState, type LessonState } from '../session/logic.ts';
import { firstWrongRow } from '../session/order.ts';

const clean = (text: string) => text.replaceAll('\u00a0', ' ');

function get<K extends Screen['kind']>(id: string, key: string, kind: K): Extract<Screen, { kind: K }> {
  const lesson = lessons[id];
  const s = [...lesson.story, ...lesson.skillCheck].find(item => item.id === key);
  assert.ok(s && s.kind === kind, id + '/' + key);
  return s as Extract<Screen, { kind: K }>;
}

test('constraint predictions keep the original rig, answer IDs and working with short phone clues', () => {
  for (const [id, key] of [['work', 'ramp'], ['conservation', 'longer'], ['power', 'heavier']]) {
    const raw = get(id, key, 'explore');
    const before = JSON.stringify(raw);
    const visible = energyDisplay(id, raw);
    assert.ok(visible.question.prompt.length <= 74, key);
    for (const option of visible.question.options) {
      assert.ok(option.label.length <= 28);
      if (!option.correct) assert.ok(option.hint && option.hint.length <= 65);
    }
    const contract = (s: typeof raw) => ({
      ...s, question: { right: s.question.right, options: s.question.options.map(o => [o.id, o.correct]) },
    });
    assert.deepEqual(contract(visible), contract(raw));
    assert.equal(JSON.stringify(raw), before);
    assert.deepEqual(energyDisplay(id, visible), visible);
  }
});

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

test('a scored energy ratio precedes Skill check; the final ledger stays optional and unscored', () => {
  const lesson = lessons.power;
  const items = itemsOf(lesson);
  assert.equal(items.length, 22);
  assert.equal(lesson.story.at(-1)?.id, 'pump-audit');
  assert.equal(lesson.minutes, 13);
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

const energyIds = ['work', 'ke-gpe', 'conservation', 'power'];
const examCards = examCardsOf(energyIds);
const view = <K extends Screen['kind']>(id: string, key: string, kind: K) => energyDisplay(id, get(id, key, kind));

test('work names the force, not the net work or what the person feels', () => {
  const box = view('work', 'mover', 'choice');
  assert.match(box.prompt, /along|parallel/i);
  assert.match(clean(box.why), /900 J.*−900 J.*(zero|0 J)/i);
  const items = view('work', 'which', 'sort').items;
  const item = (id: string) => items.find(i => i.id === id)!;
  assert.match(item('tray').label, /fixed height|constant height|horizontal/i);
  assert.match(item('cable').label, /rising|moving up/i);
  assert.match(item('friction').hint!, /negative/i);
  assert.match(view('work', 'work-sort', 'sort').items.find(i => i.id === 'brake')!.hint!, /negative/i);
  assert.match(clean(view('work', 'hook-again', 'build').prompt), /30 m/);
});

test('each motor and height question has the data to stand alone in Practice', () => {
  const car = clean(view('ke-gpe', 'hook-again', 'build').prompt);
  assert.match(car, /1200 kg/);
  assert.match(car, /level|flat/i);
  assert.match(car, /resistance/i);
  assert.match(clean(view('ke-gpe', 'car-park', 'build').prompt), /1200 kg/);
  const fall = view('conservation', 'hook-again', 'build');
  assert.match(clean(fall.prompt), /12(\.0)? m s⁻¹/);
  assert.match(clean(fall.prompt), /20 m/);
  assert.match(fall.prompt, /air/i);
  assert.match(fall.why, /mgH/);
  assert.doesNotMatch(fall.why, /mgΔh/);
  const ride = clean(view('power', 'per-second', 'choice').prompt);
  assert.match(ride, /9(\.0)? N/);
  assert.match(ride, /6(\.0)? m s⁻¹/);
  const fast = clean(view('power', 'hook-again', 'build').prompt);
  assert.match(fast, /36(\.0)? N/);
  assert.match(fast, /12 m s⁻¹/);
  assert.doesNotMatch(fast, /432/);
});

test('the store is not speed or friction; Ella’s new slide and energy balance are explicit', () => {
  const stores = view('conservation', 'stores', 'sort');
  const speed = stores.items.find(i => i.id === 'speed')!;
  const transfer = stores.items.find(i => i.id === 'fs')!;
  assert.match(speed.hint!, /fixed mass|same mass/i);
  assert.doesNotMatch(speed.hint!, /speed is kinetic/i);
  assert.match(transfer.label, /transfer.*friction/i);
  assert.match(transfer.hint!, /thermal/i);
  assert.doesNotMatch(stores.why, /store \(her speed\)|store \(friction\)/);
  const slide = view('conservation', 'slide', 'build');
  assert.match(slide.prompt, /another|different|new/i);
  assert.doesNotMatch(slide.prompt, /413|82\.6|250/);
  assert.match(clean(slide.why), /613\.125.*200.*413\.125.*≈ 413 J/);
  for (const id of ['forgot', 'skater']) {
    const s = view('conservation', id, 'spotError');
    assert.match(s.prompt, /first/i);
    assert.doesNotMatch(s.prompt, /one line is wrong/i);
    assert.equal(s.lines.filter(l => l.wrong).length, 1);
    assert.doesNotMatch(JSON.stringify(s.lines), /mgΔh/);
  }
  assert.match(clean(view('conservation', 'forgot', 'spotError').why), /28\.8.*107\.28.*23\.2/);
  assert.match(view('conservation', 'skater', 'spotError').prompt, /rest|stop/i);
});

test('explanations keep the unrounded numerator, not a fictional mark per line', () => {
  for (const {lessonId, screen} of examCards) {
    for (const p of energyDisplay(lessonId, screen).parts) assert.doesNotMatch(p.why, /one mark/i);
  }
  const crane = view('power', 'crane', 'examCard');
  assert.match(clean(crane.parts[0].why), /23544.*2943 W.*≈ 2\.94 kW/);
  const efficiency = clean(crane.parts[1].why);
  assert.match(efficiency, /2943.*5000.*0\.5886.*≈ 58\.9%/);
  assert.match(efficiency, /2\.94.*58\.8%/);
  assert.doesNotMatch(efficiency, /2\.94 ÷ 5 = 58\.9/);
  assert.match(clean(view('power', 'winch', 'build').why), /9417\.6.*784\.8 W.*≈ 785 W/);
  assert.match(clean(view('power', 'efficient', 'build').why), /784\.8.*1200.*0\.654.*65\.4%/);
  const serve = view('ke-gpe', 'serve', 'examCard');
  assert.match(serve.context, /straight up|vertically/i);
  assert.match(serve.context, /spin/i);
  assert.match(serve.parts[1].text, /release|racket/i);
  const cyclist = view('conservation', 'freewheel', 'examCard');
  assert.match(cyclist.context, /without pedalling|no pedalling/i);
  assert.match(cyclist.context, /rotation/i);
  assert.match(clean(cyclist.parts[0].why), /9417\.6.*6120.*3297\.6/);
  assert.match(cyclist.parts[1].text, /distance|300/);
  assert.match(clean(cyclist.parts[1].why), /3297\.6.*300.*10\.992.*≈ 11\.0 N/);
});

test('all six plots describe their own axes, endpoints and midpoint without naming the law or the estimate', () => {
  for (const [lesson, id, unit] of [['ke-gpe', 'ek-graph', 'kJ'], ['power', 'p-graph', 'W']]) {
    const s = view(lesson, id, 'graphPick');
    for (const {fig} of s.graphs) {
      assert.ok(fig.kind === 'plot' && fig.description && fig.measured);
      assert.equal(fig.y.tick, lesson === 'ke-gpe' ? 60 : 175);
      assert.equal(Math.floor(fig.y.max / fig.y.tick), 4);
      const label = clean(fig.description);
      const end = fig.points.at(-1)!;
      const mid = fig.points.find(p => p.x === end.x / 2)!;
      const value = Number.isInteger(mid.y * 100) ? mid.y : Math.round(mid.y);
      assert.match(label, /speed/i);
      assert.match(label, /zero|0/i);
      assert.ok(label.includes(end.x + ' m s⁻¹') && label.includes(end.y + ' ' + unit), label);
      assert.ok(label.includes(mid.x + ' m s⁻¹') && label.includes(value + ' ' + unit), label);
      assert.match(label, 2 * mid.y === end.y ? /straight/i : 2 * mid.y > end.y ? /flatten/i : /steepen|steeper/i);
      assert.doesNotMatch(label, /correct|right graph|cubic|quadratic|kv³|½mv²|432/i);
    }
  }
  const s = view('power', 'p-graph', 'graphPick');
  assert.match(s.prompt, /steady/i);
  assert.match(s.prompt, /D = kv²/);
  assert.doesNotMatch(s.prompt + s.why + s.graphs.map(g => g.hint).join(' '), /432/);
  assert.match(s.why, /kv³/);
});

function permutations(ids: string[]): string[][] {
  return ids.length ? ids.flatMap(id => permutations(ids.filter(x => x !== id)).map(rest => [id, ...rest])) : [[]];
}

test('proofs depend on the preceding calculation but still grade all 120 row arrangements identically', () => {
  const proofs = (show: boolean): OrderScreen[] => {
    const out: OrderScreen[] = [];
    for (const id of energyIds) {
      for (const raw of [...lessons[id].story, ...lessons[id].skillCheck]) {
        const s = show ? energyDisplay(id, raw) : raw;
        if (s.kind === 'order') out.push(s);
        if (s.kind === 'examCard') {
          for (const part of s.parts) {
            if (part.kind === 'order') out.push({ ...part, id: s.id + '.' + part.id, prompt: part.text, hint: '' });
          }
        }
      }
    }
    return out;
  };
  const raw = proofs(false);
  const visible = proofs(true);
  assert.deepEqual(visible.map(s => s.id), ['stairs.b', 'why-square', 'braking', 'why-cube', 'max-eff']);
  for (const [i, s] of visible.entries()) {
    const ids = raw[i].steps.map(step => step.id);
    assert.deepEqual(s.steps.map(step => step.id), ids);
    const all = permutations(ids);
    assert.equal(all.length, 24);
    for (const p of all) assert.equal(firstWrongRow(s, p), firstWrongRow(raw[i], p));
    assert.deepEqual(all.filter(p => firstWrongRow(s, p) === -1), [ids]);
    assert.doesNotMatch(s.steps.map(step => step.text).join(' '), /\b(first|secondly|third|finally)\b/i);
  }
  const lines = visible.map(s => clean(s.steps.map(step => step.text).join(' ')));
  assert.match(lines[0], /down.*−3\.6.*4\.8.*zero.*−mg.*\+mg/i);
  assert.match(lines[1], /FΔs.*maΔs.*aΔs.*v².*½mv²/);
  assert.match(lines[2], /−Fd.*−Fd.*½mv².*2v.*four|−Fd.*−Fd.*½mv².*2v.*quadruple/i);
  assert.match(visible[4].prompt, /positive.*input/i);
  assert.match(visible[4].prompt, /stored/i);
  assert.match(lines[4], /conserv.*U.*O.*O ≥ 0.*U = I − O ≤ I.*U.*I.*≤ 1/i);
});

test('all 40 authored records restore; supplementary diagrams and prose leave grading untouched', () => {
  const bank = bankOf(energyIds);
  assert.equal(bank.length, 36);
  assert.equal(examCards.length, 4);
  const contract = (s: Screen) => JSON.parse(JSON.stringify(s, (k, v) => {
    if (['context', 'prompt', 'text', 'why', 'hint', 'fix', 'description'].includes(k)) return;
    if (s.kind === 'sort' && k === 'label') return;
    if (k === 'measured' || (k === 'fig' && v?.kind === 'energyTask')) return;
    if (s.kind === 'graphPick' && k === 'y' && typeof v === 'object' && v.tick) return { ...v, tick: undefined };
    return v;
  }));
  for (const item of [...bank, ...examCards]) {
    const lead = item === bank[0] ? bank[1] : bank[0];
    const opts = {today: '2026-12-12', now: 1000, mode: item.screen.kind === 'examCard' ? 'mock' : 'review', memory: emptyMemory()};
    const result = {outcomes: {[lead.key]: 'independent' as const}, marks: {}, wrong: {}};
    const packed = packPractice([lead, item], result, null, opts);
    assert.ok(packed);
    const before = JSON.stringify(item.screen);
    const s = energyDisplay(item.lessonId, item.screen);
    assert.deepEqual(questionIds(s), questionIds(item.screen));
    assert.deepEqual(contract(s), contract(item.screen), item.key);
    assert.equal(JSON.stringify(item.screen), before, item.key);
    assert.deepEqual(energyDisplay(item.lessonId, s), s);
    const restored = unpackPractice(packed, structuredClone([lead, item]), opts);
    assert.equal(restored?.items[restored.index].key, item.key);
    assert.deepEqual(restored?.result, result);
    const salted = { ...item.screen, id: item.screen.id + '|7' };
    assert.equal(energyDisplay(item.lessonId, salted), salted);
  }
  for (const lesson of Object.values(lessons)) {
    if (energyIds.includes(lesson.id)) continue;
    for (const s of [...lesson.story, ...lesson.skillCheck]) assert.equal(energyDisplay(lesson.id, s), s);
  }
});

test('the end-of-lesson breakdown uses the same explanation with exactly the original evidence', () => {
  const lesson = lessons.power;
  const ids = [...lesson.story, ...lesson.skillCheck].flatMap(questionIds);
  const state: LessonState = {
    ...startState, outcomes: {
      ...Object.fromEntries(ids.map(id => [id, 'independent' as const])),
      'crane.a': 'assisted', 'crane.b': 'revealed',
    },
    marks: {'crane.a': [1, 2], 'crane.b': [0, 1]}, wrong: {'crane.a': ['weightKg'], 'crane.b': ['useful']},
  };
  const before = JSON.stringify(state);
  assert.deepEqual(entriesOf(lesson).map(e => e.id), ids);
  const ribbon = ribbonOf(lesson, state);
  assert.deepEqual(ribbon.counts, {independent: ids.length - 2, assisted: 1, revealed: 1});
  assert.deepEqual(ribbon.groups.flatMap(g => g.cells), ids.map(id => ({id, outcome: state.outcomes[id]})));
  assert.deepEqual(skillCheckScore(lesson, state), {earned: 4, available: 6, partial: 1});
  assert.deepEqual(trippedUp(lesson, state).map(e => e.id), ['crane.a', 'crane.b']);
  assert.match(trippedUp(lesson, state)[1].note, /0\.5886/);
  assert.equal(JSON.stringify(state), before);
  const miss = trippedUp(lessons.conservation, {...startState, wrong: {stores: ['speed']}}).find(e => e.id === 'stores')!;
  assert.match(miss.note, /fixed mass|same mass/i);
  const other = lessons['average-speed'];
  const first = other.story.find(s => s.kind === 'choice')!;
  const entry = entriesOf(other).find(e => e.id === first.id)!;
  assert.equal(entry.prompt, first.prompt);
  assert.equal(entry.why, first.why);
});

test('Energy visual cues do not change authored handles, frames, score IDs or answers', () => {
  for (const [lessonId, key] of [['work', 'turn-pull'], ['work', 'handle'], ['power', 'faster']]) {
    const raw = get(lessonId, key, 'explore');
    const before = JSON.stringify(raw);
    const visible = energyDisplay(lessonId, raw);
    assert.ok(visible.instruction.length <= 56, visible.instruction);
    assert.notEqual(visible.instruction, raw.instruction);
    assert.deepEqual(visible.slider, raw.slider);
    assert.deepEqual(questionIds(visible), questionIds(raw));
    assert.deepEqual(visible.question.options.map(o => [o.id, o.label, o.correct]),
      raw.question.options.map(o => [o.id, o.label, o.correct]));
    assert.equal(visible.question.right, raw.question.right);
    if (lessonId === 'work') {
      assert.ok(visible.fig.kind === 'platform');
      assert.equal(visible.fig.focus, 'along-floor');
      const { focus: _, ...measurements } = visible.fig;
      assert.deepEqual(measurements, raw.fig);
    }
    assert.equal(JSON.stringify(raw), before);
  }
});
