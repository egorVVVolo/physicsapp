import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bankOf, examCardsOf } from '../practice/bank.ts';
import { emptyMemory } from '../practice/memory.ts';
import { packPractice, unpackPractice } from '../practice/tab-checkpoint.ts';
import { checkBuild, firstHint, restoreBuild, solvedFilled, writeBuildDraft, type BuildDraft, type Filled } from '../session/build.ts';
import { outcomeOf, parseProgress, recordOutcome, recordPick, recordWrong, startState, STORY_TRIES, type Outcome } from '../session/logic.ts';
import { lessons } from './lessons.ts';
import { verdictCopy } from '../ui/verdict-copy.ts';
import type { Screen } from './types.ts';
import { ANSWERS } from './viscous-drag.ts';
import { FLUIDS_LAB_FILL_CUE, fluidsDisplay, shortFluidsChoice } from './fluids-display.ts';

const density = 'density-upthrust';
const viscosity = 'viscosity';
const scope = [density, viscosity];
const all = [...bankOf(scope), ...examCardsOf(scope)];
const plain = (s: string) => s.replaceAll('\u00a0', ' ');

function question<K extends Screen['kind']>(lessonId: string, id: string, kind: K) {
  const item = all.find(q => q.key === lessonId + '/' + id);
  assert.ok(item?.screen.kind === kind);
  const raw = item.screen as Extract<Screen, { kind: K }>;
  return { raw, shown: fluidsDisplay(lessonId, raw) };
}

function freeze(value: unknown) {
  if (!value || typeof value !== 'object') return;
  Object.freeze(value);
  Object.values(value).forEach(freeze);
}

// Reject changes anywhere except the instructional copy, including nested grade data and graph samples.
const mechanics = (screen: Screen) => JSON.stringify(screen, (key, value) =>
  ['prompt', 'hint', 'why', 'description', 'label', 'text'].includes(key) ? undefined : value);

test('Fluids display is scoped, immutable, idempotent and keeps grading, graph data and misconceptions', () => {
  assert.equal(all.length, 18);
  for (const { key, lessonId, screen } of all) {
    const source = structuredClone(screen);
    freeze(source);
    const shown = fluidsDisplay(lessonId, source);
    assert.deepEqual(source, screen);
    assert.equal(mechanics(shown), mechanics(screen), key);
    assert.deepEqual(fluidsDisplay(lessonId, shown), shown, key);
    assert.strictEqual(fluidsDisplay('momentum', source), source, key);
    assert.strictEqual(fluidsDisplay(lessonId === density ? viscosity : density, source), source, key);
  }
  const lab = question(viscosity, 'lab', 'build');
  assert.notStrictEqual(lab.shown, lab.raw);
  assert.strictEqual(lab.shown.choose, lab.raw.choose);
  assert.strictEqual(lab.shown.fig, lab.raw.fig);
  assert.strictEqual(lab.shown.chips.find(c => c.id === 'speed'), lab.raw.chips.find(c => c.id === 'speed'));
  const otherKind = { ...lab.raw, id: 'terminal' };
  assert.strictEqual(fluidsDisplay(viscosity, otherKind), otherKind);
  const intro = lessons[viscosity].story[0];
  assert.strictEqual(fluidsDisplay(viscosity, intro), intro);
  const terminal = question(viscosity, 'terminal', 'order');
  assert.strictEqual(terminal.shown.steps[0], terminal.raw.steps[0], 'do not clone an untouched step');
  const salted = { ...lab.raw, id: 'lab|archived' };
  assert.strictEqual(fluidsDisplay(viscosity, salted), salted, 'project the real screen before salting');
});

test('a one-line boat result leaves room for the tank and keeps the calculation behind Why', () => {
  const { shown } = question(density, 'pushed', 'order');
  const { summary, detail } = verdictCopy({ tone: 'ok', title: 'Correct!', why: shown.why }, 'settled');
  assert.ok(summary.length <= 30, summary);
  assert.match(plain(summary), /780 cm³/);
  assert.match(plain(detail), /0\.78 ÷ 1000/);
  assert.match(plain(detail), /weight/);
  assert.doesNotMatch(shown.hint, /780/);
});

test('the timing lab requires SI before choosing; the two wrong units get different, non-numerical coaching', () => {
  const { raw, shown } = question(viscosity, 'lab', 'build');
  const prompt = plain(shown.prompt);
  assert.equal(plain(FLUIDS_LAB_FILL_CUE), 'Use r in m and v in m s⁻¹.');
  assert.ok(prompt.includes(plain(FLUIDS_LAB_FILL_CUE)));
  for (const given of ['steady', '1.0 mm', '10.0 cm', '9.89 s']) assert.ok(prompt.includes(given), given);
  assert.doesNotMatch(prompt, /0[.]0101|1[.]01|1[.]41|0[.]0010|0[.]000269|6π/);
  const solved = solvedFilled(raw);
  assert.deepEqual(solved, { F: 'drag', r: 'radius', v: 'speed' });
  assert.equal(checkBuild(shown, solved).ok, true);
  assert.equal(firstHint(shown, solved), null);
  for (const v of ['cm', 'cmAsM']) {
    const wrong: Filled = { ...solved, v };
    assert.deepEqual(checkBuild(shown, wrong), { ok: false, wrongBoxes: ['v'] });
    const hint = plain(firstHint(shown, wrong) ?? '');
    assert.match(hint, v === 'cm' ? /same speed.*m s⁻¹/i : /convert|conversion/i);
    assert.doesNotMatch(hint, /[0-9]/);
  }
  for (const filled of [{ ...solved, F: 'weight' }, { ...solved, r: 'diameter' }]) {
    const hint = firstHint(shown, filled);
    assert.ok(hint);
    assert.doesNotMatch(hint, /[0-9]|W − U/);
  }
  const why = plain(shown.why);
  assert.match(why, /0[.]100.*9[.]89.*0[.]0101 m s⁻¹/);
  assert.match(why, /1[.]01 m s⁻¹.*100/);
  assert.match(why, /W − U/);
  assert.match(why, /1[.]41 Pa s/);
});

test('both equation misses, unit retries and settled answers restore the original lab attempt, not a new one', () => {
  const { raw, shown } = question(viscosity, 'lab', 'build');
  const key = viscosity + '/lab';
  const reset = restoreBuild(raw, STORY_TRIES);
  const right = solvedFilled(raw);
  const equationMisses = ['flipped', 'diameter'];
  function roundTrip(draft: BuildDraft, misses: string[], outcome?: Outcome) {
    let state = recordPick({ ...startState, index: 10 }, raw.id, writeBuildDraft(draft));
    for (const id of misses) state = recordWrong(state, raw.id, id);
    if (outcome) state = recordOutcome(state, raw.id, outcome);
    const packet = JSON.stringify({ v: 2, lessonId: viscosity, state, updatedAt: 123 });
    const saved = parseProgress(packet, lessons[viscosity])?.state;
    assert.deepEqual(saved, state);
    const resume = restoreBuild(shown, STORY_TRIES, saved.picks.lab, saved.wrong.lab, saved.outcomes.lab, key);
    assert.deepEqual(resume, draft);
    if (outcome) assert.equal(recordOutcome(saved, 'lab', 'independent').outcomes.lab, outcome);
  }
  roundTrip({ ...reset, equation: 'retry', equationMisses: ['flipped'] }, ['flipped']);
  for (const equation of ['reveal', 'shown'] as const) {
    roundTrip({ ...reset, equation, equationMisses }, equationMisses, 'revealed');
  }
  roundTrip({ ...reset, equation: 'shown', equationMisses, filled: right, status: 'right' }, equationMisses, 'revealed');
  const confirmed: BuildDraft = { ...reset, equation: 'confirmed' };
  roundTrip({ ...confirmed, filled: right, status: 'right' }, [], outcomeOf(0, 'story'));
  for (const v of ['cm', 'cmAsM']) {
    roundTrip({ ...confirmed, filled: { ...right, v }, boxMisses: 1, status: 'retry' }, [v]);
    roundTrip({ ...confirmed, filled: right, boxMisses: 1, status: 'right' }, [v], outcomeOf(1, 'story'));
  }
  roundTrip({ ...confirmed, filled: { ...right, v: 'cmAsM' }, boxMisses: 2, status: 'revealed' }, ['cm', 'cmAsM'], outcomeOf(2, 'story'));
});

test('the plots retain their samples and have distinct neutral spoken shapes; the limit is not reached at 4.9 ms', () => {
  const { raw, shown } = question(viscosity, 'vt-graph', 'graphPick');
  const descriptions = shown.graphs.map(({ fig, id, hint }, index) => {
    const original = raw.graphs[index].fig;
    assert.ok(fig.kind === 'plot' && original.kind === 'plot');
    assert.strictEqual(fig.points, original.points);
    const text = plain(fig.description ?? '');
    assert.match(text, /ms/);
    assert.match(text, /cm s⁻¹/);
    assert.doesNotMatch(text, /correct|realistic|right|drag|accelerat|model/i);
    if (id === 'A') {
      assert.match(text, /flattens|less steep|shallower/i);
      const last = fig.points.at(-1)!;
      assert.ok(last.y > fig.points.at(-2)!.y && last.y < 100 * ANSWERS.start.vt);
      assert.equal(Math.round(last.y / ANSWERS.start.vt), 99);
    } else if (id === 'B') {
      assert.match(text, /straight/i);
    } else {
      assert.match(text, /0[.]05 ms.*flat|0[.]05 ms.*horizontal/i);
      assert.doesNotMatch(hint ?? '', /at once|instant|jump/i);
      assert.match(hint ?? '', /free fall/i);
      const { x, y } = fig.points[1];
      const freeFall = 9.81 * (x / 1000) * 100;
      assert.ok(y > freeFall, 'the early plateau would require more acceleration than gravity alone');
      assert.ok(plain(shown.why).includes(freeFall.toPrecision(2) + ' cm s⁻¹'));
    }
    return text;
  });
  assert.equal(new Set(descriptions).size, 3);
  assert.equal(Math.round(100 * (1 - Math.exp(-0.0049 / ANSWERS.start.tau))), 98);
  const why = plain(shown.why);
  assert.match(why, /4[.]9 ms.*98%/);
  assert.match(why, /6 ms.*99%/);
  assert.match(why, /still (rising|speeding up|increasing)/i);
});

test('density transfers to a hollow object without adding a grade or disclosing the boat answer', () => {
  const { shown } = question(density, 'float-sink', 'sort');
  const why = plain(shown.why);
  assert.match(why, /mean density/i);
  assert.match(why, /suspended/i);
  assert.match(why, /150 g.*250 cm³.*0[.]60 g cm⁻³.*600 kg m⁻³/);
  assert.doesNotMatch(shown.prompt, /150|250|600/);
  assert.doesNotMatch(why, /1[.]36|680/);
  assert.match(question(density, 'volume', 'choice').shown.why, /fully (submerged|under)/i);
});

test('a volume retry tests the units of the attempted operation, not the solved equation', () => {
  const { shown, raw } = question(density, 'volume', 'choice');
  const hint = (id: string) => plain(shown.options.find(o => o.id === id)?.hint ?? '');
  assert.match(hint('times'), /mass × density.*unit/i);
  assert.match(hint('upside'), /density ÷ mass.*unit/i);
  assert.match(hint('gcm3'), /kg.*\bg\b/);
  for (const { id } of raw.options.filter(o => !o.correct)) {
    assert.doesNotMatch(hint(id), /V\s*=|mass ÷ density|[0-9]/i);
  }
  assert.match(shown.why, /divide mass by density/i);
  assert.match(plain(shown.prompt), /0\.78 kg.*7800 kg m⁻³.*m³/);
  assert.ok(plain(shown.prompt).length < 75, 'The question must fit together with its choices on a short phone');
  assert.match(plain(shown.why), /10 000/);
});

test('a short checked caption cannot turn a hint into a model answer', () => {
  const retry = { status: 'retry' } as const;
  const right = { status: 'right' } as const;
  const shown = { status: 'revealed', label: 'a checked label' } as const;
  for (const key of [undefined, 'momentum/volume', 'materials/heavier', 'viscosity/flowTap|not-a-key', 'power/hook-again']) {
    for (const state of [retry, right, shown]) assert.equal(shortFluidsChoice(key, state), undefined);
  }
  for (const key of ['density-upthrust/volume', 'density-upthrust/river', 'viscosity/heavier', 'viscosity/bubble', 'viscosity/hook-again']) {
    assert.equal(shortFluidsChoice(key, retry), undefined, 'keep the chosen distractor’s own hint');
  }
  const flow = shortFluidsChoice('viscosity/flowTap', retry) ?? '';
  assert.match(flow, /smooth layers/);
  assert.doesNotMatch(flow, /glycerol|water/i);
  for (const state of [right, shown]) {
    assert.match(shortFluidsChoice('viscosity/flowTap', state) ?? '', /glycerol.*smooth/i);
  }
  assert.match(shortFluidsChoice('density-upthrust/volume', right) ?? '', /mass ÷ density/);
  assert.match(shortFluidsChoice('viscosity/bubble', right) ?? '', /drag.*down/);
  assert.equal(shortFluidsChoice('viscosity/bubble', { status: 'revealed', label: 'U = W + F' }), 'At steady speed: U = W + F.');
  for (const key of ['density-upthrust/volume', 'density-upthrust/river', 'viscosity/heavier']) {
    assert.equal(shortFluidsChoice(key, shown), 'Answer: a checked label');
  }
  for (const state of [right, shown]) {
    assert.match(shortFluidsChoice('viscosity/hook-again', state) ?? '', /Stokes.*four times/);
  }
});

test('a Stokes retry asks how the relevant force scales without stating the new speed', () => {
  const source = lessons[viscosity].story.find(s => s.id === 'hook-again');
  assert.ok(source?.kind === 'choice');
  const shown = fluidsDisplay(viscosity, source);
  const hint = (id: string) => plain(shown.options.find(o => o.id === id)?.hint ?? '');
  assert.match(hint('same'), /W − U.*r/);
  assert.match(hint('twice'), /r and v.*drag/i);
  for (const { id } of source.options.filter(o => !o.correct)) {
    assert.doesNotMatch(hint(id), /4[.]04|four times|quadruple|4×/i);
  }
  assert.equal(mechanics(shown), mechanics(source));
});

test('force questions distinguish contact, thrust, motion and the forces balancing drag', () => {
  const forces = question(density, 'forces', 'sort').shown;
  const label = (id: string) => forces.items.find(item => item.id === id)!.label;
  assert.match(label('sub'), /no (vertical )?thrust|without (vertical )?thrust/i);
  assert.match(label('coin'), /grid/i);
  assert.match(forces.why, /drag/i);
  const weigh = question(density, 'weigh', 'build').shown;
  assert.match(weigh.prompt, /fully (submerged|under)/i);
  assert.match(plain(weigh.why), /W − U.*6[.]67 N/);
  const terminal = question(viscosity, 'terminal', 'order').shown;
  assert.match(terminal.prompt, /still glycerol/i);
  assert.match(terminal.why, /zero (resultant|acceleration)/i);
  assert.match(question(viscosity, 'bubble', 'choice').shown.why, /drag.*down/i);
  const validity = question(viscosity, 'stokes-sort', 'sort').shown;
  assert.match(validity.items.find(i => i.id === 'dust')!.label, /spherical/i);
  assert.match(validity.why, /creeping/i);
});

test('ice distinguishes SI boxes from displayed units and does not invent a marking rubric', () => {
  const { shown, raw } = question(density, 'ice', 'examCard');
  const [a, b] = shown.parts;
  assert.match(a.text, /cm³/);
  assert.match(plain(a.why), /0[.]92.*1030.*8[.]93 × 10⁻⁴ m³.*893 cm³/);
  assert.match(a.why, /10⁶/);
  assert.match(plain(b.why), /920.*1030.*100%.*89[.]3%/);
  for (const [i, part] of shown.parts.entries()) {
    assert.equal(part.marks, 2);
    const original = raw.parts[i];
    assert.ok(part.kind === 'build' && original.kind === 'build');
    assert.strictEqual(part.build, original.build);
    assert.doesNotMatch(part.why, /mark/i);
  }
});

test('the falling-ball card works without the lesson sketch and separates steady speed from model validity', () => {
  const { shown } = question(viscosity, 'fall-method', 'examCard');
  for (const given of ['1.5 mm', '10.0 cm', '4.40 s', '7800 kg m⁻³', '1260 kg m⁻³', '9.81 N kg⁻¹']) {
    assert.ok(plain(shown.context).includes(given), given);
  }
  const [a, b] = shown.parts;
  assert.ok(a.kind === 'order' && b.kind === 'build');
  assert.match(a.why, /surface.*(gains speed|speeding up|accelerat)/i);
  const method = [a.why, ...a.steps.map(s => s.text)].join(' ');
  for (const cue of ['centre', 'bottom', 'equal gaps', 'steady', 'Stokes']) assert.ok(method.includes(cue), cue);
  assert.match(b.text, /Stokes/);
  assert.match(plain(b.why), /0[.]100.*4[.]40.*0[.]0227 m s⁻¹/);
  assert.match(plain(b.why), /1[.]41 Pa s/);
});

// Real tags of the 16 old Review items and two mock cards (bc48fe6 → defcc53).
// Punctuation changes on the bank objects alone can invalidate an open checkpoint.
test('archived Practice packets still unpack and repack byte for byte, including a partial ice answer', () => {
  const review = [
    ['density-upthrust/volume', '769:1to5i7y|-'], ['density-upthrust/weigh', '1456:15a9vnb|-'],
    ['density-upthrust/float-sink', '1026:158odka|-'], ['density-upthrust/pushed', '794:2lkpvd|-'],
    ['density-upthrust/balloon', '806:1yndq3p|-'], ['density-upthrust/forces', '1228:1k1cl4s|-'],
    ['density-upthrust/river', '608:1wdgaei|-'], ['viscosity/heavier', '697:15hzuxc|-'],
    ['viscosity/terminal', '834:1dt7jjw|-'], ['viscosity/vt-graph', '2712:ue2mee|-'],
    ['viscosity/flow-sort', '992:17dpicf|-'], ['viscosity/flowTap', '613:4oin23|-'],
    ['viscosity/lab', '1463:19id8uw|-'], ['viscosity/castor', '981:1xgzevt|-'],
    ['viscosity/stokes-sort', '1122:1qcokvw|-'], ['viscosity/bubble', '479:1dismcg|-'],
  ];
  const mock = [['density-upthrust/ice', '1397:jey69n|-'], ['viscosity/fall-method', '1730:1dwxiip|-']];
  for (const [mode, queue, checked] of [
    ['review', review, [{ key: 'density-upthrust/volume', o: 'independent' }]],
    ['mock', mock, [{ key: 'density-upthrust/ice.a', o: 'assisted', mark: [1, 2] }]],
  ] as const) {
    const ctx = { mode, today: '2026-12-12', now: 1_000_000, memory: emptyMemory() };
    const packet = JSON.stringify({ v: 1, mode, day: ctx.today, at: ctx.now, queue, checked, exposed: null });
    const resume = unpackPractice(packet, all, ctx);
    assert.ok(resume, mode);
    assert.equal(resume.index, mode === 'mock' ? 0 : 1);
    assert.deepEqual(resume.partScores, mode === 'mock' ? [1] : []);
    for (const item of resume.items) fluidsDisplay(item.lessonId, item.screen);
    assert.equal(packPractice(resume.items, resume.result, null, ctx), packet);
  }
});
