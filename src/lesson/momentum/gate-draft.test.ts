import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  changeGate, gateFigure, gateReason, gateResult, parseGate, writeGate, toggleSign,
  type GateDraft, type GateAction,
} from './gate-draft.ts';

const act = (d: GateDraft, ...events: GateAction[]) => events.reduce(changeGate, d);
const start = () => parseGate();
const saved = (d: GateDraft) => parseGate(writeGate(d));
const forged = (d: GateDraft, edits: object) => parseGate(JSON.stringify({...d, v: 1, ...edits}));
const predict = () => act(start(), 'start');
const matched = () => act(predict(), { raw: '1.2' }, 'check');
const missed = () => act(predict(), { raw: '0,60' }, 'check');
const explain = () => act(matched(), 'compare', 'explain');
const answered = () => act(explain(), { onA: 'left' }, { onB: 'right' }, { strength: 'equal' }, 'reason');

test('worked timing is optional, separate and carries no worked data into the collision', () => {
  const d = start();
  assert.equal(d.stage, 'intro');
  assert.equal(predict().stage, 'predict');
  assert.deepEqual(act(d, 'warm', 'timing', 'start'), predict());
  for (const screen of [d, act(d, 'warm'), act(d, 'warm', 'timing'), predict()]) {
    assert.deepEqual(saved(screen), screen);
    assert.deepEqual(act(screen, 'reveal', 'compare', 'explain', 'reason', 'transfer', 'why'), screen);
    assert.deepEqual(Object.keys(gateFigure(screen)).sort(), ['run', 'stage']);
    assert.equal(gateFigure(screen).stage, 'sealed');
  }
});

test('invalid input consumes no try and a wrong hypothesis can be edited without unsealing B', () => {
  for (const raw of ['','−', '1.2 kg', '1.2.3']) {
    const d = act(predict(), { raw });
    assert.deepEqual(act(d, 'check', 'reveal'), d);
    assert.deepEqual(saved(d), d);
  }
  assert.equal(toggleSign(''), '−');
  assert.equal(toggleSign('−'), '');
  assert.equal(toggleSign('+0.4'), '−0.4');
  assert.equal(toggleSign(' -0,4 m/s '), '0,4 m/s');
  const before = missed(), trial = gateFigure(before);
  assert.equal(trial.stage, 'prediction');
  assert.ok(trial.stage === 'prediction' && trial.predictedB === 0.6 && !('afterB' in trial));
  assert.deepEqual(act(before, 'check', 'compare', 'why', 'transfer', {raw: '1.20'}), before);
  const retry = act(saved(before), 'edit');
  assert.equal(retry.attempts, 1);
  assert.equal(retry.raw, '0,60');
  assert.equal(gateFigure(saved(retry)).stage, 'sealed');
  assert.deepEqual(act(retry, 'reveal'), retry);
  const right = act(retry, {raw: '1.201'}, 'check');
  assert.equal(gateResult(saved(right)), 'retried');
  assert.deepEqual(gateFigure(right), gateFigure(matched()));
});

test('only a committed result unlocks a fixed measurement; compare, Why and return retain the original evidence', () => {
  for (const [d, expected] of [[matched(), 'predicted'], [act(missed(),'reveal'), 'revealed']] as const) {
    assert.equal(d.stage, 'observed');
    const seen = gateFigure(d);
    assert.equal(seen.stage, 'observed');
    if (seen.stage === 'observed') assert.deepEqual(seen.afterB, { ms: 40, dir: 'right' });
    assert.deepEqual(act(d, 'edit', 'transfer', 'why', {raw: '99'}), d);
    const totals = act(d, 'compare');
    assert.equal(totals.stage, 'totals');
    assert.deepEqual(act(totals, 'why', 'back'), totals);
    for (const stage of [d, totals, act(totals, 'why'), act(totals, 'explain')]) {
      assert.deepEqual(saved(stage), stage);
      assert.equal(gateResult(saved(stage)), expected);
      assert.equal(gateReason(stage), undefined);
    }
  }
});

test('predicting B is not an explanation: require recipients, both directions and equal strength', () => {
  const part = act(explain(), { onA:'left' }, { strength:'equal' });
  assert.equal(part.stage, 'reason');
  assert.deepEqual(act(saved(part), 'reason', 'transfer'), part);
  assert.equal(gateReason(acted(part, 'left')), 'directions');
  assert.equal(gateReason(acted(part, 'right')), 'correct');
  assert.equal(gateReason(act(explain(), {onA:'left'}, {onB:'right'}, {strength:'b'}, 'reason')), 'strength');
  const complete = answered();
  assert.equal(complete.stage, 'answer');
  assert.deepEqual(act(complete, {onA:'right'}, {strength:'a'}, 'reason'), complete);
  assert.deepEqual(saved(complete), complete);
  function acted(d: GateDraft, onB: 'left' | 'right') { return act(d, { onB }, 'reason'); }
});

test('a fresh second run forgets the first entry and forces; B may still travel left with a change to the right', () => {
  const trail = act(answered(), 'transfer');
  assert.equal(trail.run, 'trail');
  assert.equal(trail.stage, 'predict');
  assert.equal(trail.raw, '');
  assert.equal(trail.attempts, 0);
  assert.deepEqual(Object.keys(gateFigure(saved(trail))).sort(), ['run', 'stage']);
  const miss = act(trail, { raw:'0.4' }, 'check');
  assert.equal(gateFigure(miss).stage, 'prediction');
  const seen = act(miss, 'edit', {raw:'−0,40'}, 'check');
  const view = gateFigure(seen);
  assert.ok(view.stage === 'observed' && view.afterB.ms === 150 && view.afterB.dir === 'left');
  const question = act(seen, 'compare', 'explain');
  assert.deepEqual(act(question, 'reason'), question);
  for (const change of ['left','same','right'] as const) {
    const committed = act(question, {change}, 'reason');
    assert.deepEqual(saved(committed), committed);
    assert.equal(gateReason(committed), change === 'right' ? 'correct' : 'change');
    assert.deepEqual(act(committed, 'transfer'), committed);
  }
  assert.equal(gateResult(saved(act(miss, 'reveal'))), 'revealed');
});

test('malformed, stale, cross-run or impossible drafts cannot manufacture an observed record or an explanation', () => {
  for (const raw of ['{','null','[]', '1', 'x'.repeat(1025), null as unknown as string]) assert.deepEqual(parseGate(raw), start());
  for (const edits of [{v:2}, {run:'fake'}, {attempts:-1}, {attempts:1.5}, {attempts:1e9},
    {raw:'1'.repeat(25)}, {raw: {}}, {raw:'1.2 s'}, {raw:'0.60'}, {stage:'fake'}, {run:'trail',raw:'-0.4'},
    {attempts:0}, {opened:undefined}, {opened:'unknown'}]) {
    const copy = forged(matched(), edits);
    assert.notEqual(gateFigure(copy).stage, 'observed', JSON.stringify(edits));
    assert.equal(gateResult(copy), undefined);
  }
  assert.notEqual(gateFigure(forged(missed(), {stage:'observed', success:true})).stage, 'observed');
  assert.notEqual(gateFigure(forged(act(missed(), 'reveal'), {run:'trail'})).stage, 'observed');
  assert.equal(gateReason(forged(answered(), {onA:'inwards'})), undefined);
  assert.equal(gateReason(forged(matched(), {stage:'answer', reason:true})), undefined);
});

test('revisit timing or replay the record without clearing a draft, a miss, or a revealed result', () => {
  const submitted = act(missed(), 'edit');
  const help = act(submitted, 'warm');
  assert.equal(help.stage, 'warm');
  const timing = act(saved(help), 'timing');
  assert.equal(timing.stage, 'timing');
  assert.deepEqual(act(saved(timing), 'start'), submitted);
  for (const d of [matched(), act(missed(), 'reveal')]) {
    const replay = act(saved(act(d, 'compare')), 'record');
    assert.deepEqual(replay, d);
    assert.deepEqual(act(replay, 'edit', 'warm', 'timing'), d);
  }
  const transfer = act(answered(), 'transfer', {raw: '−'});
  assert.deepEqual(act(saved(act(transfer, 'warm', 'timing')), 'start'), transfer);
});

test('overflow in a pasted prediction replaces the previous entry without unsealing the reading', () => {
  const correct = act(predict(), { raw: '1.2' });
  const oversized = '1.2'.padEnd(24, '0') + 's';
  const edit = act(correct, { raw: oversized });
  assert.equal(edit.raw, oversized);
  assert.deepEqual(saved(edit), edit);
  assert.deepEqual(act(edit, 'check'), edit);
  assert.equal(gateFigure(edit).stage, 'sealed');
  assert.equal(gateResult(act(edit, { raw: '1.2' }, 'check')), 'predicted');
});
