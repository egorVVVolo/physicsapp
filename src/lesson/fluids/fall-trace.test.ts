import { test } from 'node:test';
import assert from 'node:assert/strict';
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
