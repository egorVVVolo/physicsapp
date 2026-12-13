import { test } from 'node:test';
import assert from 'node:assert/strict';
import { densityAndUpthrust } from '../../content/density-and-upthrust.ts';
import { solvedFilled, writeBuildDraft } from '../../session/build.ts';
import { questionIds } from '../../content/types.ts';
import { viscousDrag } from '../../content/viscous-drag.ts';
import { entriesOf, ribbonOf, shorten, skillCheckScore, trippedUp } from '../../session/breakdown.ts';
import {
  coverButtonLabel, itemsOf, next, parseProgress, progressOf, recordPick, runOf, startState, type LessonState,
} from '../../session/logic.ts';
import {
  changeTrace, currentTrial, parseTrace, traceFigure, traceResult, writeTrace,
  type TraceAction, type TraceDraft,
} from './fall-trace.ts';

function play(d: TraceDraft, ...actions: TraceAction[]) {
  for (const action of actions) {
    const next = changeTrace(d, action);
    assert.notEqual(next, d, JSON.stringify(action));
    assert.deepEqual(parseTrace(writeTrace(next)), next);
    d = next;
  }
  return d;
}
const fromStart = (...actions: TraceAction[]) => play(parseTrace(), 'start', ...actions);
const input = (raw: string) => ({raw});
const toEta: TraceAction[] = [input('S'), 'check', 'next'];
const toLarge: TraceAction[] = [...toEta, input('0.98'), 'check', 'next'];

test('a correct choice is not a commitment; the repeat is absent on edits, hints and misses', () => {
  let d = fromStart(input('S'));
  const sealed = { stage: 'sealed', R: [3.2, 4.8, 4], S: [4, 4, 4], gapCm: 4 };
  assert.deepEqual(traceFigure(d), sealed);
  for (const invalid of ['reveal', 'next', 'why', 'edit', input('fits')] as const) {
    assert.equal(changeTrace(d, invalid), d);
  }
  d = play(d, 'notes', 'back', 'hint');
  assert.deepEqual(traceFigure(d), sealed);
  d = play(d, 'back', input('both'), 'check');
  assert.equal(d.page, 'miss');
  assert.deepEqual(traceFigure(d), sealed);
  assert.equal(changeTrace(d, 'why'), d);
  d = play(d, 'edit');
  assert.equal(currentTrial(d).raw, '');
  assert.deepEqual(traceFigure(d), sealed);
  d = play(d, input('R'), 'check', 'edit', input('S'), 'check');
  assert.equal(traceResult(d), 'assisted');
  assert.equal(currentTrial(d).firstMiss, 'both');
  assert.equal(currentTrial(d).hinted, true);
  assert.deepEqual(traceFigure(d), { ...sealed, stage: 'revealed', repeatS: [4.01, 3.99, 4] });
  assert.deepEqual(play(d, 'why', 'back'), d);
});

test('one independent estimate remains editable on a miss; invalid input never counts', () => {
  let d = fromStart(...toEta);
  assert.equal(traceFigure(d), undefined);
  for (const raw of ['.', '9e', '−', 'NaN', '0.981 m', '0.981 cm/s']) {
    d = play(d, input(raw));
    assert.equal(changeTrace(d, 'check'), d);
    assert.equal(currentTrial(d).firstMiss, null);
  }
  d = play(d, input('0,00981'), 'check', 'edit');
  assert.equal(currentTrial(d).raw, '0,00981');
  assert.equal(traceResult(d), undefined);
  d = play(d, input('0,981'), 'check', 'why');
  assert.equal(traceResult(d), 'assisted');
  assert.equal(currentTrial(d).firstMiss, '0,00981');
  assert.equal(changeTrace(d, 'next'), d);
  assert.equal(traceResult(fromStart(...toEta, input('0.98'), 'check')), 'independent');
  assert.equal(traceResult(fromStart(...toEta, 'hint', 'back', input('0.98'), 'check')), 'assisted');
});

test('the control is fresh even after help; solving it never erases a reveal or a previous miss', () => {
  let d = fromStart(...toLarge);
  const sealed = { stage: 'sealed', diameterMm: 12, times: [0.32, 0.32, 0.32], gapCm: 4 };
  assert.deepEqual(traceFigure(d), sealed);
  d = play(d, input('fits'), 'check');
  assert.deepEqual(traceFigure(d), sealed);
  d = play(d, 'reveal');
  assert.equal(traceResult(d), 'revealed');
  const large = traceFigure(d);
  assert.ok(large?.stage === 'revealed' && 'requiredMilliN' in large);
  assert.equal(large.requiredMilliN.toPrecision(3), '17.8');
  assert.equal(large.predictedMilliN.toPrecision(3), '13.9');
  const history = d.rounds;
  d = play(d, 'why', 'back', 'next');
  assert.equal(traceResult(d), undefined);
  assert.equal(currentTrial(d).raw, '');
  const control = { stage: 'sealed', diameterMm: 3.75, times: [2.56, 2.56, 2.56], gapCm: 4 };
  assert.deepEqual(traceFigure(d), control);
  d = play(d, 'notes', 'back', input('fits'));
  assert.deepEqual(traceFigure(d), control);
  d = play(d, 'check');
  assert.deepEqual(d.rounds.slice(0, 3), history);
  assert.equal(traceResult(d), 'independent');
  const solved = traceFigure(d);
  assert.ok(solved?.stage === 'revealed' && 'requiredMilliN' in solved);
  assert.equal(solved.requiredMilliN.toPrecision(3), '0.542');
  assert.equal(solved.predictedMilliN.toPrecision(3), '0.542');
  assert.equal(changeTrace(d, 'next'), d);
});

test('each reveal requires its own wrong submission; no control inherits a check', () => {
  const d = fromStart(input('R'), 'check', 'reveal', 'next', input('3.924'), 'check', 'reveal', 'next',
    input('low'), 'check', 'next', 'hint', 'back', input('low'), 'check');
  assert.equal(d.page, 'miss');
  assert.equal(traceResult(d), undefined);
  assert.equal(traceFigure(d)?.stage, 'sealed');
  const solved = play(d, 'edit', input('fits'), 'check');
  assert.equal(traceResult(solved), 'assisted');
  assert.equal(traceResult(play(d, 'reveal')), 'revealed');
});

test('wrong version, unsubmitted answers and crossed or impossible histories restart sealed', () => {
  const task = fromStart(...toLarge, input('low'));
  const solved = play(task, 'check');
  const log = task.rounds[0], eta = task.rounds[1], large = currentTrial(solved);
  const bad = [
    null, {}, {v: 2, ...solved}, {...solved, correct: true}, {...solved, page: 'future'},
    {...solved, page: 'miss'}, {...solved, page: 'task'}, {...solved, page: 'intro'},
    {...task, page: 'result'}, {...task, page: 'why'}, {...task, page: 'hint'},
    {...task, rounds: []}, {...task, rounds: [eta, log, large]}, {...task, rounds: [large]},
    {...solved, rounds: [log, {...eta, raw: '1.23'}, large]},
    {...solved, rounds: [log, {...eta, raw: '0'.repeat(50)}, large]},
    {...solved, rounds: [log, {...eta, hinted: 1}, large]},
    {...solved, rounds: [log, {...eta, firstMiss: '0.981'}, large]},
    {...solved, rounds: [log, eta, {...large, raw: 'high'}]},
    {...solved, rounds: [log, eta, {...large, raw: 'S'}]},
    {...solved, rounds: [log, eta, {...large, assignment: 'high'}]},
    {...solved, rounds: [log, eta, {...large, raw: 'fits', submitted: 'shown'}]},
    {...solved, rounds: [log, eta, {...large, submitted: 'shown', firstMiss: 'high'}]},
    {...solved, rounds: [log, null, large]},
  ];
  for (const wrong of bad) {
    const raw = JSON.stringify({v: 1, ...(wrong ?? {})});
    assert.deepEqual(parseTrace(raw), parseTrace(), raw);
  }
  for (const raw of [undefined, '{', '[]', 'null', 'x'.repeat(5000)]) assert.deepEqual(parseTrace(raw), parseTrace());
});

const last: LessonState = {
  ...startState, index: 17, activeMs: 2000, lastAt: 100,
  picks: { hook: 'twice' }, wrong: { lab: ['cm'] }, marks: { 'fall-method.a': [2, 2], 'fall-method.b': [1, 2] },
  outcomes: { lab: 'assisted', 'fall-method.a': 'independent', 'fall-method.b': 'revealed' },
};
const restore = (state: LessonState) => parseProgress(
  JSON.stringify({ v: 2, lessonId: 'viscosity', state, updatedAt: 100 }), viscousDrag,
)?.state;

test('all prior viscosity positions retain their meaning, including an old finished index 18', () => {
  const prior = [
    'intro', 'hook', 'heavier', 'viscosity', 'terminal', 'vt-graph', 'flow', 'flow-sort',
    'flowTap', 'stokes', 'lab', 'hook-again', 'warm', 'checkIntro', 'castor', 'stokes-sort', 'bubble', 'fall-method',
  ];
  assert.deepEqual(itemsOf(viscousDrag).map(x => x.kind === 'screen' ? x.screen.id : x.kind),
    [...prior, 'viscosity-trace']);
  assert.deepEqual(viscousDrag.story.flatMap(questionIds),
    ['heavier', 'terminal', 'vt-graph', 'flow-sort', 'flowTap', 'lab', 'hook-again']);
  assert.deepEqual(viscousDrag.skillCheck.flatMap(questionIds),
    ['castor', 'stokes-sort', 'bubble', 'fall-method.a', 'fall-method.b']);
  assert.deepEqual(questionIds(viscousDrag.challenge!), []);
  assert.equal(entriesOf(viscousDrag).length, 12);
  for (let index = 0; index <= prior.length; index++) {
    const saved = { ...last, index, finished: index === prior.length };
    assert.deepEqual(restore(saved), saved);
  }
  assert.equal(coverButtonLabel(viscousDrag, 17), 'Continue · Skill check');
  assert.equal(coverButtonLabel(viscousDrag, 18), 'Continue · Optional challenge');
});

test('finishing or skipping after any action preserves the earlier marks, wrong picks and run evidence', () => {
  const open = next(last, viscousDrag, 100);
  assert.equal(open.index, 18);
  assert.equal(open.finished, false);
  const skipped = next(open, viscousDrag, 150);
  assert.equal(skipped.finished, true);
  assert.equal(skipped.index, 19);
  const actions: TraceAction[] = [
    'start', 'notes', 'back', input('both'), 'check', 'edit', input('S'), 'check', 'next',
    'hint', 'back', input('.00981'), 'check', 'edit', input(',981'), 'check', 'why', 'back', 'next',
    input('fits'), 'check', 'reveal', 'why', 'back', 'next', input('fits'), 'check', 'why', 'back',
  ];
  let d = parseTrace();
  for (const action of actions) {
    d = play(d, action);
    const written = recordPick(open, 'viscosity-trace', writeTrace(d));
    const resumed = restore(written)!;
    assert.deepEqual(resumed, written);
    assert.deepEqual(parseTrace(resumed.picks['viscosity-trace']), d);
    assert.deepEqual(progressOf(resumed, viscousDrag), progressOf(last, viscousDrag));
    assert.deepEqual(skillCheckScore(viscousDrag, resumed), skillCheckScore(viscousDrag, last));
    assert.deepEqual(ribbonOf(viscousDrag, resumed), ribbonOf(viscousDrag, last));
    const finished = next(resumed, viscousDrag, 150);
    assert.deepEqual(restore(finished), finished);
    assert.deepEqual(runOf(viscousDrag, finished, 150), runOf(viscousDrag, skipped, 150));
  }
});

test('the old graph and lab ids open the corrected Why in a run breakdown too', () => {
  const review = entriesOf(viscousDrag);
  const graph = review.find(e => e.id === 'vt-graph')!;
  assert.match(graph.why, /4\.9\s*ms.*98%/);
  assert.match(graph.picked('C').hint!, /0\.05\s*ms/);
  const lab = review.find(e => e.id === 'lab')!;
  assert.match(lab.prompt, /v in m\s*s⁻¹/);
  assert.match(lab.picked('cm').hint!, /Same speed/);
  assert.match(lab.why, /100 times too fast/);
  assert.ok(!review.some(e => e.id === 'viscosity-trace'));
});

for (const [lesson, id, shared, box] of [
  [viscousDrag, 'lab', 'diameter', 'r'],
  [densityAndUpthrust, 'weigh', 'steel', 'ρ'],
] as const) {
  test(`${id}: First answer distinguishes an equation from a chip with the same saved ID`, () => {
    const screen = lesson.story.find(s => s.id === id);
    assert.ok(screen?.kind === 'build');
    const equation = screen.choose!.options.find(o => o.id === shared)!;
    const chip = screen.chips.find(c => c.id === shared)!;
    const good = solvedFilled(screen);
    for (const kind of ['chip', 'equation', 'both', 'shown', 'missing', 'bad', 'inconsistent']) {
      const firstEquation = kind === 'equation' || kind === 'both';
      const shown = kind === 'shown';
      const saved = writeBuildDraft({
        equation: 'confirmed', equationMisses: firstEquation ? [shared] : [],
        boxMisses: shown ? 2 : kind === 'chip' || kind === 'both' ? 1 : 0,
        filled: shown ? { ...good, [box]: shared } : good, status: shown ? 'revealed' : 'right',
      });
      const state: LessonState = {
        ...startState, index: 18, finished: true, outcomes: { [id]: shown ? 'revealed' : 'assisted' },
        wrong: { [id]: shown || kind === 'both' ? [shared, shared] : [shared] },
        picks: kind === 'missing' ? {} : { [id]: kind === 'bad' ? 'build:v1:{bad}' : saved },
      };
      const packet = JSON.stringify({ v: 2, lessonId: lesson.id, state, updatedAt: 100 });
      const expected = firstEquation ? equation : kind === 'chip' || shown ? chip : null;
      for (const st of [state, parseProgress(packet, lesson)!.state]) {
        const before = runOf(lesson, st, 200);
        const row = trippedUp(lesson, st).find(e => e.id === id)!;
        assert.equal(row.picked, expected && shorten(expected.label, 90), kind);
        if (!expected) assert.equal(row.note, entriesOf(lesson).find(e => e.id === id)!.why);
        assert.deepEqual(runOf(lesson, st, 200), before);
      }
    }
  });
}

test('a pasted overflow character survives a reload, without grading an earlier valid viscosity', () => {
  const oversized = '0.981'.padEnd(24, '0') + 's';
  const d = fromStart(...toEta, input('0.981'), input(oversized));
  assert.equal(currentTrial(d).raw, oversized);
  assert.equal(changeTrace(d, 'check'), d);
  assert.equal(traceResult(play(d, input('0.981'), 'check')), 'independent');
});
