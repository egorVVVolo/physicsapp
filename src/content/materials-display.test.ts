import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { bankOf, examCardsOf } from '../practice/bank.ts';
import { entriesOf, skillCheckScore, trippedUp } from '../session/breakdown.ts';
import { checkBuild, firstHint, solvedFilled } from '../session/build.ts';
import { itemsOf, startState, type LessonState } from '../session/logic.ts';
import { firstWrongRow } from '../session/order.ts';
import { revealed } from '../session/reveal.ts';
import { lessons } from './lessons.ts';
import { specimenFor } from './material-specimen.ts';
import { materialsDisplay, materialsUnitCue } from './materials-display.ts';
import { questionIds, type BuildScreen, type Fig, type Lesson, type Screen } from './types.ts';

const ids = ['hooke', 'young', 'material-graphs', 'strain-energy'];
const plain = (s: string) => s.replaceAll('\u00a0', ' ').replaceAll('**', '');

function raw(lessonId: string, id: string): Screen {
  const lesson = lessons[lessonId];
  const screen = [...lesson.story, ...lesson.skillCheck].find(s => s.id === id);
  assert.ok(screen, lessonId + '/' + id);
  return screen;
}

function reading(lessonId: string, id: string) {
  const screen = raw(lessonId, id);
  assert.ok(screen.kind === 'text');
  return screen.body.map(plain);
}

test('Materials: each lesson adds one guided trial and one measured response; only a skippable investigation follows the last check', () => {
  const last = lessons['strain-energy'];
  assert.deepEqual(ids.map(id => lessons[id].story.length), [14, 15, 15, 14]);
  assert.deepEqual(ids.map(id => lessons[id].skillCheck.length), [4, 4, 4, 4]);
  assert.deepEqual(ids.map(id => [...lessons[id].story, ...lessons[id].skillCheck].flatMap(questionIds).length), [13, 14, 13, 13]);
  assert.equal(bankOf(ids).length, 41);
  assert.equal(examCardsOf(ids).length, 4);
  const challenge = last.challenge;
  assert.ok(challenge && challenge.id === 'wire-test' && challenge.kind === 'challenge');
  assert.deepEqual(questionIds(challenge), []);
  assert.equal(itemsOf(last).length, 20);
  assert.deepEqual(itemsOf(last)[19], { kind: 'screen', phase: 'story', screen: challenge });
  assert.match(challenge.prompt, /graph.*bend/i);
  assert.doesNotMatch(challenge.prompt, /mJ|GPa|permanent|0\.60/);
});

test('The spring remains a prediction; no factor is announced before the midpoint or area estimates', () => {
  const intro = raw('hooke', 'intro');
  assert.ok(intro.kind === 'intro');
  assert.match(intro.body, /uniform/);
  const bridge = reading('hooke', 'object').join(' ');
  assert.match(bridge, /coils.*\?/);
  assert.doesNotMatch(bridge, /twice|doubles|changed k/);
  const graph = raw('strain-energy', 'graph');
  assert.ok(graph.kind === 'explore');
  assert.match(graph.question.prompt, /step|more work/i);
  assert.deepEqual(graph.question.options.map(o => [o.id, !!o.correct]), [['right', true], ['twice', false], ['same', false]]);
  assert.doesNotMatch(JSON.stringify([graph.question, raw('strain-energy', 'formula')]), /(?:four|4) times/i);
  assert.match(reading('strain-energy', 'work').join(' '), /work.*on.*(return|recover)/i);
});

test('Compression: predict before seeing coordinates; fixed force distinguishes k from E', () => {
  const screen = raw('young', 'material');
  assert.ok(screen.kind === 'text' && screen.fig?.kind === 'wire' && screen.fig.press === 'readings');
  const [law, task, reveal] = reading('young', 'material');
  const trial = raw('young', 'press');
  assert.ok(trial.kind === 'explore' && trial.fig.kind === 'wire' && trial.fig.press === 'trial');
  assert.equal(trial.slider.start, 50);
  assert.equal(trial.slider.max, 100);
  const contrast = trial.question.right;
  assert.match(law, /origin/);
  assert.match(task, /block/);
  for (const given of ['20.0 mm', '50.0 mm²', '150 N', '0.040 mm']) assert.ok(task.includes(given), given);
  assert.doesNotMatch(task, /0\.0020|3\.00 MPa|1\.5 GPa/);
  const strain = 0.040 / 20;
  const stressMPa = 150 / 50;
  assert.ok(reveal.includes('(0.040 mm, 150 N)'));
  assert.ok(reveal.includes('(' + strain.toFixed(4) + ', ' + stressMPa.toFixed(2) + ' MPa)'));
  assert.ok(reveal.includes(stressMPa / strain / 1000 + ' GPa'));
  assert.match(contrast, /same (?:force|load)/i);
  assert.match(contrast, /k doubles/i);
  assert.match(contrast, /E (?:stays|does not change|is unchanged)/);
});

test('Recovery is observed; P, E and yield are taught with the labelled specimen, not the copper miniature', () => {
  const elastic = reading('material-graphs', 'elastic').join(' ');
  assert.doesNotMatch(elastic, /\b[PE]\b/);
  assert.match(elastic, /unload/i);
  const points = reading('material-graphs', 'points').join(' ');
  assert.match(points, /P.*E.*(recover|return)/i);
  assert.match(points, /yield.*plastic/i);
  const release = raw('material-graphs', 'release');
  assert.ok(release.kind === 'explore');
  assert.match(release.instruction, /1\.0.*4\.0/);
});

function view<K extends Screen['kind']>(lessonId: string, id: string, kind: K): Extract<Screen, { kind: K }> {
  const screen = materialsDisplay(lessonId, raw(lessonId, id));
  assert.equal(screen.kind, kind);
  return screen as Extract<Screen, { kind: K }>;
}

function board(key: string): BuildScreen {
  const [lessonId, id, part] = key.split(/[/.]/);
  if (!part) return view(lessonId, id, 'build');
  const p = view(lessonId, id, 'examCard').parts.find(p => p.id === part);
  assert.ok(p?.kind === 'build');
  return { ...p.build, id: p.id, kind: 'build', prompt: p.text, why: p.why };
}

test('Seven equivalent lengths: pre-Check format cue, original metre-only scoring and non-spoiling explanation', () => {
  const keys = ['hooke/stiffness', 'hooke/hook-again', 'young/stress', 'material-graphs/breaking',
    'strain-energy/energy', 'strain-energy/stretch', 'strain-energy/ball-up.a'];
  for (const key of keys) {
    const b = board(key);
    const d = 'd' in b.boxes;
    const slot = d ? 'd' : 'Δx';
    const cue = d ? 'Enter d in metres.' : 'Use metres for Δx.';
    assert.equal(materialsUnitCue(key), cue, key);
    assert.ok(b.prompt.includes(cue), key);
    const correct = solvedFilled(b);
    const alt = b.chips.find(c => c.id === (d ? 'mm' : 'cm'))!;
    const accepted = b.chips.find(c => c.id === correct[slot])!;
    assert.ok(Math.abs(parseFloat(alt.label) / (d ? 1000 : 100) - parseFloat(accepted.label)) < 1e-12);
    assert.ok(checkBuild(b, correct, key).ok);
    const other = { ...correct, [slot]: alt.id };
    assert.deepEqual(checkBuild(b, other, key), { ok: false, wrongBoxes: [slot] });
    const hint = firstHint(b, other, key)!;
    assert.match(hint, /right length.*metres/i);
    assert.ok(!plain(hint).includes(plain(accepted.label)));
    assert.equal(alt.mistake, 'X-UNITS');
  }
  for (const key of ['hooke/energy', 'young/extension', 'strain-energy/ball-up', 'strain-energy/ball-up.b',
    'young/stress|123', 'material-graphs/hook-again', 'toString']) assert.equal(materialsUnitCue(key), undefined);
  for (const [key, id] of [['young/extension', 'cm'], ['young/extension', 'mm2'], ['strain-energy/stretch', 'cmAsM'],
    ['material-graphs/breaking', 'mpa']]) {
    const chip = board(key).chips.find(c => c.id === id)!;
    assert.doesNotMatch(chip.hint!, /right length|right size/i);
  }
});

test('Visible wire data give exactly the rounded strain, reciprocal and modulus chips; E stays hidden until Check', () => {
  const a = view('young', 'strain', 'choice');
  const b = board('young/young');
  for (const s of [a, b]) {
    const prompt = plain(s.prompt);
    assert.match(prompt, /2\.183 mm/);
    assert.match(prompt, /1\.500 m/);
    assert.match(plain(s.why), /0\.002183 ÷ 1\.500/);
    assert.doesNotMatch(s.why, /0\.00218(?!3)/);
  }
  assert.match(plain(a.prompt), /closest|estimate/i);
  assert.match(plain(a.why), /2\.25.*0\.0015/);
  const strain = 2.183 / 1500;
  assert.equal(plain(a.options.find(o => o.correct)!.label), (strain * 1000).toPrecision(3) + ' × 10⁻³');
  assert.equal(a.options.find(o => o.id === 'upside')!.label, (1 / strain).toFixed(0));
  assert.equal(plain(b.chips.find(c => c.id === 'ext')!.label), '2.18 mm');
  assert.match(b.chips.find(c => c.id === 'ext')!.hint!, /round/i);
  assert.match(plain(b.prompt), /306 MPa/);
  assert.equal((0.306 / strain).toPrecision(3), b.result.value.toPrecision(3));
  assert.match(plain(b.why), /≈ 210 GPa/);
  assert.ok(b.fig?.kind === 'wire');
  assert.deepEqual(b.fig.rows, ['stress', 'ext', 'E']);
  assert.deepEqual(b.fig.ask, { row: 'E', col: 0, hide: 'afterCheck' });
  const after = revealed(b.fig);
  assert.ok(after.kind === 'wire' && !after.ask);
  const revisit = plain(board('young/hook-again').why);
  assert.match(revisit, /1\.091 mm/);
  assert.match(revisit, /1\.09 mm/);
});

test('Why keeps π until the last step; pre-rounded areas would give different results', () => {
  const area = (d: number) => Math.PI * (d / 2) ** 2;
  const k = 6.4 / 0.00040;
  const inputs: [string, number][] = [
    ['young/stress', 60 / area(0.00050) / 1e6], ['young/gradient', k * 1.60 / area(0.00040) / 1e9],
    ['young/steel-wire.a', 80 / area(0.00050) / 1e6], ['material-graphs/breaking', 340e6 * area(0.00060)],
  ];
  for (const [key, value] of inputs) {
    const b = board(key);
    assert.equal(b.result.value.toPrecision(3), value.toPrecision(3));
    const why = plain(b.why);
    assert.ok(why.includes('π') && why.includes('≈ ' + value.toPrecision(3) + ' ' + b.result.unit), why);
    assert.doesNotMatch(why, /(?:1\.26|1\.96|2\.83) × 10⁻⁷/);
  }
  assert.match(plain(board('young/gradient').why), /6\.4 N.*0\.40 mm.*16 N.*16 ?000 N/);
  assert.match(plain(board('young/steel-wire.b').why), /0\.00195.*≈ 209 GPa/);
  assert.match(plain(view('material-graphs', 'load', 'choice').why), /π.*≈ 171 N/);
  const error = view('young', 'error', 'spotError');
  assert.match(error.prompt, /first/i);
  assert.deepEqual(error.lines.filter(l => l.wrong).map(l => l.id), ['area']);
  assert.match(plain(error.why), /306 MPa/);
});

test('Core Practical 3 keeps the historic cp2 key and makes the sample span a prerequisite', () => {
  const s = view('young', 'cp2', 'order');
  assert.match(s.prompt, /^Core Practical 3:/);
  assert.equal(firstWrongRow(s, ['length', 'diameter', 'load', 'plot']), -1);
  assert.equal(firstWrongRow(s, ['diameter', 'length', 'load', 'plot']), 0);
  assert.match(s.steps[0].text, /mark.*span.*length/i);
  assert.match(s.steps[1].text, /micrometer.*span.*angles/i);
  assert.match(s.steps[1].text, /diameter/i);
  assert.match(s.why, /zero error/i);
  assert.match(s.steps[2].text, /zero.*load.*steps/i);
  assert.match(s.steps[3].text, /fit.*initial.*straight/i);
  assert.match(s.why, /slip/i);
  assert.match(s.why, /settled/i);
  assert.match(view('young', 'long-thin', 'choice').why, /stress/);
  assert.match(board('young/extension').prompt, /proportional/i);
});

test('Series, parallel and the midpoint have distinct evidence', () => {
  const mark = view('hooke', 'half', 'estimate');
  assert.match(mark.prompt, /mark move/i);
  assert.doesNotMatch(mark.prompt, /8\.0/);
  assert.match(plain(mark.why), /5\.0.*8\.0.*10\.0.*16\.0/);
  assert.match(view('hooke', 'pull', 'choice').why, /lower half.*weight/i);
  assert.match(view('hooke', 'pair-error', 'spotError').prompt, /proportional/i);
  assert.match(view('hooke', 'transfer', 'choice').why, /same (?:extension|stretch)/i);
  assert.match(view('hooke', 'side-by-side', 'examCard').context, /horizontal/i);
});

test('All nine graph choices describe the plotted evidence without identifying the answer', () => {
  const cases = [
    ['hooke', 'lines', [/12 centimetres.*3 newtons/, /12 centimetres.*6 newtons/, /6 centimetres.*6 newtons/]],
    ['material-graphs', 'brittle', [/peak.*falls/, /straight.*stops/, /bends.*rising/]],
    ['material-graphs', 'unloading', [/retraces.*origin/, /vertically.*3\.5/, /down and left.*1\.7/]],
  ] as const;
  const spoken = new Set<string>();
  for (const [lesson, id, descriptions] of cases) {
    const source = raw(lesson, id);
    assert.ok(source.kind === 'graphPick');
    const before = structuredClone(source);
    const shown = view(lesson, id, 'graphPick');
    for (const [i, graph] of shown.graphs.entries()) {
      const original: Fig = source.graphs[i].fig;
      assert.ok(original.kind === 'plot' && graph.fig.kind === 'plot');
      const { description, ...geometry } = graph.fig;
      assert.ok(description);
      assert.match(description, descriptions[i]);
      if (id === 'unloading') assert.match(description, /megapascals.*strain of 3\.5 thousandths/);
      assert.doesNotMatch(description, /correct|answer|stiff|brittle|ductile|plastic|elastic|permanent|recover/i);
      assert.deepEqual(geometry, original);
      assert.equal(graph.fig.points, original.points);
      assert.notEqual(graph.fig, original);
      spoken.add(description);
    }
    assert.deepEqual(source, before);
    const salted = { ...source, id: id + '|review' };
    assert.equal(materialsDisplay(lesson, salted), salted);
  }
  assert.equal(spoken.size, 9);
});


test('A tensile peak need not be fracture, and a loading bend alone is not evidence of permanent strain', () => {
  const uts = view('material-graphs', 'uts', 'tapFig');
  assert.match(uts.prompt, /force.*largest/i);
  assert.match(uts.why, /original area|A₀/);
  const brittle = view('material-graphs', 'brittle', 'graphPick');
  assert.match(brittle.prompt, /unload.*(permanent|lasting)/i);
  assert.match(brittle.why, /loading.*alone/i);
  const independent = plain(view('material-graphs', 'unloading', 'graphPick').prompt);
  assert.match(independent, /3\.5 × 10⁻³|0\.0035/);
  assert.doesNotMatch(independent, /5\.0 × 10⁻³|0\.0050/);
  for (const s of [view('material-graphs', 'left-strain', 'estimate'), board('material-graphs/hook-again')]) {
    const prompt = plain(s.prompt);
    for (const given of ['240 MPa', '0.0050', '120 GPa']) assert.ok(prompt.includes(given), given);
    assert.match(plain(s.why), /0\.0020.*0\.0030/);
  }
  const other = view('material-graphs', 'copper-wire', 'examCard');
  assert.match(plain(other.context), /different copper.*300 MPa.*0\.0040.*120 GPa/i);
  assert.match(plain(other.parts[1].why), /3\.00 mm/);
});

test('A strip is extra work, not the total; comparisons specify which quantity stays fixed', () => {
  assert.match(view('strain-energy', 'curve', 'choice').why, /work.*(return|recover)/i);
  assert.match(view('strain-energy', 'softer', 'choice').why, /same compression/i);
  assert.match(plain(view('strain-energy', 'band', 'choice').why), /0\.010 J.*0\.030 J/);
  const lift = view('strain-energy', 'ball-up', 'examCard');
  assert.match(lift.context, /loss/i);
  assert.match(lift.parts[1].text, /start|initial|rest|compressed/i);
});

test('Projected review keeps the actual wrong chip and all four half-credit scores, not invented method marks', () => {
  for (const id of ids) {
    const lesson = lessons[id];
    const visible: Lesson = { ...lesson, story: lesson.story.map(s => materialsDisplay(id, s)),
      skillCheck: lesson.skillCheck.map(s => materialsDisplay(id, s)) };
    const exam = visible.skillCheck.at(-1)!;
    assert.ok(exam.kind === 'examCard');
    const key = exam.id + '.a';
    const part = exam.parts[0];
    assert.ok(part.kind === 'build');
    const chip = part.build.chips.find(c => !Object.values(part.build.boxes).includes(c.id))!;
    const state: LessonState = { ...startState, outcomes: { [key]: 'assisted' }, marks: { [key]: [1, 2] }, wrong: { [key]: [chip.id] } };
    const score = skillCheckScore(visible, state);
    assert.deepEqual(score, skillCheckScore(lesson, state));
    assert.equal(score.earned, 1);
    assert.equal(score.partial, 1);
    const entry = entriesOf(visible).find(e => e.id === key)!;
    assert.equal(entry.why, part.why);
    assert.doesNotMatch(entry.why, /one mark|marks? for/i);
    const miss = trippedUp(visible, state).find(e => e.id === key)!;
    assert.equal(miss.picked, plain(chip.label));
    if (id === 'strain-energy' && key === 'ball-up.a' && chip.id === 'cm') {
      // The partial mark does not identify which box received this chip.
      assert.doesNotMatch(miss.note, /right length/i);
      assert.match(miss.note, /metres.*Δx.*100\b/);
    } else assert.equal(miss.note, chip.hint ?? part.why);
  }
});

// Exact fingerprints of normalized, tagged graded screens at defcc539. A punctuation
// change here can strand a pending Practice queue; a display change must never do so.
const legacyHashes = [
  '78d0759fe176911f19943be239b563c0597eae1a8f75a2c79b0e0cba30d44240',
  'ab5c4e50e3ee3a464fda7f636d3f7c134eacb989608b988bf5d36c9000375169',
  '8083ac8069d4d812737e99cc09c6d7febb19a928a1ff7d3365be145349b0eaf0',
  'fe2cf52aceeb7352ad70148d53e80f59738d75bce0f65ed09cdb546c36bdd0c8',
];

test('Unversioned bank: every raw fingerprint, grade, chip, model and tag remains immutable', () => {
  for (const [i, id] of ids.entries()) {
    const lesson = lessons[id];
    const added = ['bumper-test', 'micrometer', 'failure-stress', 'strip-estimate'][i];
    const graded = [...lesson.story, ...lesson.skillCheck].filter(s => questionIds(s).length && s.id !== added);
    const snapshot = structuredClone(graded);
    const refs = graded.map(s => Object.values(s).filter(Array.isArray));
    for (const [j, s] of graded.entries()) {
      const displayed = materialsDisplay(id, s);
      assert.equal(materialsDisplay(id, s), displayed);
      assert.equal(materialsDisplay(id, displayed), displayed);
      // Ignore only the spoken caption added to each of the nine displayed
      // plot objects. All authored data and every coordinate still compare.
      const described = displayed.kind === 'graphPick' &&
        ['hooke/lines', 'material-graphs/brittle', 'material-graphs/unloading'].includes(id + '/' + s.id)
        ? new Set<unknown>(displayed.graphs.map(g => g.fig)) : undefined;
      const evidence = specimenFor(id + '/' + s.id);
      if (evidence) {
        assert.ok(!('fig' in s) || !s.fig);
        assert.ok('fig' in displayed && displayed.fig === evidence);
      }
      const contract = (data: Screen) => JSON.stringify(data, function (this: unknown, key, value) {
        if (key === 'fig' && evidence && value === evidence) return undefined;
        if (key === 'description' && described?.has(this)) return undefined;
        if (['prompt', 'why', 'hint', 'fix', 'instruction', 'text', 'context'].includes(key)) return undefined;
        if (id === 'young' && s.id === 'young' && key === 'rows') return undefined;
        if (key === 'label' && value === 'σ = F ÷ (πd²)') return 'σ = F ÷ πd²';
        return value;
      });
      assert.equal(contract(displayed), contract(s), id + '/' + s.id);
      Object.values(s).filter(Array.isArray).forEach((a, k) => assert.equal(a, refs[j][k]));
    }
    assert.deepEqual(graded, snapshot);
    assert.equal(createHash('sha256').update(JSON.stringify(graded)).digest('hex'), legacyHashes[i]);
  }
});

test('Only exact, unshuffled lesson/screen pairs match; nested edits use private copies', () => {
  const s = raw('young', 'stress');
  const projected = materialsDisplay('young', s);
  assert.ok(projected.kind === 'build' && s.kind === 'build');
  assert.notEqual(projected.chips, s.chips);
  assert.notEqual(projected.choose?.options, s.choose?.options);
  assert.equal(materialsDisplay('momentum', s), s);
  const salted = { ...s, id: 'stress|review' };
  assert.equal(materialsDisplay('young', salted), salted);
  const wrongKind = { ...s, id: 'strain' };
  assert.equal(materialsDisplay('young', wrongKind), wrongKind);
  const unrelated = raw('momentum', 'hook-again');
  assert.equal(materialsDisplay('momentum', unrelated), unrelated);
  for (const id of ids) {
    const revisit = raw(id, 'hook-again');
    const projected = materialsDisplay(id, revisit);
    for (const other of ids.filter(v => v !== id)) assert.equal(materialsDisplay(other, revisit), revisit, id + ' is not ' + other);
    assert.equal(materialsDisplay(id, revisit), projected);
  }
  const firstError = raw('young', 'error');
  assert.equal(materialsDisplay('hooke', firstError), firstError);
  assert.equal(materialsDisplay('strain-energy', firstError), firstError);
  const transfer = raw('work', 'transfer');
  assert.equal(materialsDisplay('hooke', transfer), transfer);
  const order = raw('young', 'cp2');
  const exam = raw('strain-energy', 'ball-up');
  assert.ok(order.kind === 'order' && exam.kind === 'examCard');
  assert.notEqual(materialsDisplay('young', order).steps, order.steps);
  assert.notEqual(materialsDisplay('strain-energy', exam).parts, exam.parts);
});

test('Pressure prefixes stay with their values in prompts, hints, worked lines and notebook text', () => {
  for (const id of ids) {
    const lesson = lessons[id];
    for (const s of [...lesson.story, ...lesson.skillCheck]) {
      const output = JSON.stringify(materialsDisplay(id, s));
      assert.equal(output.match(/\d (?:MPa|GPa|mJ)\b/g), null, id + '/' + s.id);
    }
    assert.doesNotMatch(JSON.stringify(lesson.card), /\d (?:MPa|GPa|mJ)\b/);
  }
  const law = raw('young', 'law');
  assert.ok(law.kind === 'text' && law.card);
  assert.match(plain(law.card.text), /1 MPa.*10⁶ Pa/);
  assert.match(plain(law.card.text), /1 GPa.*10⁹ Pa/);
});

test('Materials notebook entries fit the two authored compact card limits', () => {
  for (const id of ids) {
    const { formula, idea } = lessons[id].card;
    assert.ok(formula.length <= 24 && idea.length <= 110, id);
  }
});

test('Equal slider steps are visible from the actual starting position and do not rehearse the later doubling estimate', () => {
  const graph = view('strain-energy', 'graph', 'explore');
  const initial = graph.slider.start!;
  assert.equal(initial, 3);
  assert.match(plain(graph.instruction), /3 cm.*4 cm.*5 cm/);
  assert.match(plain(graph.question.options.find(o => o.correct)!.label), /4.*5 cm/);
  const k = view('hooke', 'graph', 'explore');
  assert.match(plain(k.question.right), /3\.0 N ÷ 0\.060 m/);
});

test('the vertical spring starts held, then releases the ball without attaching it to the spring', () => {
  const lift = view('strain-energy', 'ball-up', 'examCard');
  assert.match(plain(lift.context), /held.*releas/i);
  assert.match(plain(lift.context), /vertical/i);
  assert.doesNotMatch(plain(lift.context), /0\.18 J|0\.917 m|12 N/);
  const a = lift.parts[0], b = lift.parts[1];
  assert.ok(a.kind === 'build' && b.kind === 'build');
  // The compressed spring pushes much harder than the weight, so this is not static equilibrium.
  const push = 400 * .03;
  assert.ok(push > .020 * 9.81);
  assert.equal(a.build.result.value, push * .03 / 2);
  assert.ok(Math.abs(b.build.result.value - push * .03 / 2 / (.020 * 9.81)) < 1e-10);
  assert.match(plain(b.why), /includes|already counts/i);
  assert.match(plain(b.why), /3\.0 cm/);
});

test('fracture uses the plotted load rather than an answer in the question, with an equivalent spoken reading', () => {
  const rawTrace = raw('material-graphs', 'failure-stress');
  assert.ok(rawTrace.kind === 'response' && rawTrace.fig?.kind === 'plot');
  const snapshot = JSON.stringify(rawTrace);
  const trace = materialsDisplay('material-graphs', rawTrace);
  assert.match(plain(trace.prompt), /0\.60 mm².*breaking stress.*MPa/);
  assert.doesNotMatch(plain(trace.prompt), /210|150|250|350/);
  assert.ok(trace.fig?.kind === 'plot');
  assert.match(trace.fig.description ?? '', /210.*150/);
  assert.equal(trace.fig.points.at(-1)?.y, 150);
  assert.ok('value' in trace.answer);
  assert.equal(trace.answer.value, 150 / 0.6);
  assert.match(plain(trace.hint), /last.*N\/mm²/);
  assert.match(plain(trace.why), /250 MPa.*350 MPa/);
  assert.equal(JSON.stringify(rawTrace), snapshot);
});

test('spring and band require reading the instrument, retaining all calibration points and saved answers', () => {
  const spring = view('hooke', 'bumper-test', 'response');
  assert.match(plain(spring.prompt), /linear.*80 mm/);
  assert.doesNotMatch(plain(spring.prompt), /105|90|6 N|15 N/);
  assert.ok(spring.fig?.kind === 'materialSpecimen' && spring.fig.view === 'lengths');
  assert.deepEqual(spring.fig.samples.map(s => [s.force, s.length]), [[6, 105], [15, 90]]);
  assert.ok('value' in spring.answer);
  assert.equal(spring.answer.value, 15 + (15 - 6) * (90 - 80) / (105 - 90));
  const band = view('strain-energy', 'strip-estimate', 'response');
  assert.match(plain(band.prompt), /three trapezia/i);
  assert.doesNotMatch(plain(band.prompt), /3, 5|[356] N/);
  assert.ok(band.fig?.kind === 'plot' && band.fig.measured);
  assert.match(band.fig.description ?? '', /0, 3, 5 and 6 newtons/);
  const pts = band.fig.points;
  assert.ok('value' in band.answer);
  const work = pts.slice(1).reduce((sum, p, i) => sum + (p.y + pts[i].y) / 2 * (p.x - pts[i].x) / 100, 0);
  assert.ok(Math.abs(band.answer.value - work) < 1e-10);
  assert.match(plain(band.hint), /0\.02 m/);
  for (const [lesson, trial] of [['hooke', spring], ['strain-energy', band]] as const) {
    const source = raw(lesson, trial.id);
    assert.ok(source.kind === 'response');
    assert.equal(trial.fig, source.fig);
    assert.equal(trial.answer, source.answer);
    assert.equal(trial.missCues, source.missCues);
  }
});
