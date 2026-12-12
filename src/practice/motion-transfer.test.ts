import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { checkMeasurement, responseMissCue } from '../session/measurement.ts';
import { bankOf } from './bank.ts';
import { motionTransfer, transferForRun, transferModeForRetry, transferModes } from './motion-transfer.ts';

test('a specific assessed difficulty selects a fresh task without borrowing answered or unrelated skills', () => {
  assert.equal(transferForRun('velocity-graph', { 'greenhouse-cart.displacement': 'revealed' })?.id, 'signed-area');
  assert.equal(transferForRun('velocity-graph', { 'greenhouse-cart.displacement': 'independent' }), undefined);
  assert.equal(transferForRun('measuring-g', { 'greenhouse-cart.displacement': 'revealed' }), undefined);
  assert.equal(transferForRun('motion-workout', { inspection: 'assisted', 'cp1-raw-g': 'revealed' })?.id, 'fit-with-offset');
  assert.equal(transferForRun('motion-workout', {}), undefined);
});

test('each transfer route has one new deterministic question and an honest numerical key', () => {
  const keys = [3, 1, 8.5, 5, 8, 2/3, 66, -2, 4, -16];
  assert.equal(transferModes.length, keys.length);
  for (const [i, mode] of transferModes.entries()) {
    const item = motionTransfer(mode);
    assert.ok(item?.screen.kind === 'response' && 'value' in item.screen.answer);
    assert.ok(Math.abs(item.screen.answer.value - keys[i]) < 1e-10);
    assert.ok(item.screen.id.startsWith('fresh-'));
  }
  assert.equal(motionTransfer('transfer-unknown'), undefined);
});

test('only an independent retry of an exact, matched item offers its transfer', () => {
  for (const [screenId, mode] of [
    ['inspection', 'transfer-elapsed'],
    ['encoder', 'transfer-signed-area'],
    ['runway-clearance', 'transfer-horizontal-speed'],
  ]) {
    assert.equal(transferModeForRetry('motion-workout', screenId, 'independent'), mode);
    assert.equal(transferModeForRetry('motion-workout', screenId, 'assisted'), undefined);
    assert.equal(transferModeForRetry('motion-workout', screenId, 'revealed'), undefined);
    assert.equal(transferModeForRetry('motion-workout', screenId), undefined);
    assert.equal(transferModeForRetry('another-seat', screenId, 'independent'), undefined);
  }
  assert.equal(transferModeForRetry('motion-workout', 'same-speed-or-place', 'independent'), undefined);
  assert.equal(transferModeForRetry('velocity-graph', 'greenhouse-cart.displacement', 'independent'), undefined);
  for (const [lessonId, id] of [['measuring-g','fit'], ['motion-workout','drop-data'], ['motion-workout','cp1-raw-g']]) {
    assert.equal(transferModeForRetry(lessonId, id, 'independent'), 'transfer-fit-with-offset');
    assert.equal(transferModeForRetry(lessonId, id, 'revealed'), undefined);
    assert.equal(transferModeForRetry(lessonId, id, 'assisted'), undefined);
  }
});

test('retry transfers are different authored questions with independently distinguishable answer keys', () => {
  const sources = bankOf(['motion-workout']);
  for (const sourceId of ['inspection', 'encoder', 'runway-clearance']) {
    const source = sources.find(item => item.screen.id === sourceId)?.screen;
    const mode = transferModeForRetry('motion-workout', sourceId, 'independent')!;
    const newQuestion = motionTransfer(mode)?.screen;
    assert.ok(source?.kind === 'response' && 'value' in source.answer);
    assert.ok(newQuestion?.kind === 'response' && 'value' in newQuestion.answer);
    assert.notEqual(newQuestion.id, source.id);
    assert.notEqual(newQuestion.prompt, source.prompt);
    assert.ok(Math.abs(newQuestion.answer.value - source.answer.value) > source.answer.tolerance + newQuestion.answer.tolerance);
  }
});

test('a missed cart timing comparison offers a new initial-gap problem, never a generic retry', () => {
  const miss = { 'same-speed-or-place': 'assisted' } as const;
  const item = transferForRun('motion-workout', miss);
  assert.equal(item?.id, 'initial-gap');
  assert.match(item?.screen.prompt ?? '', /16 m behind/);
  const answer = item?.screen.answer;
  assert.ok(answer && 'value' in answer);
  assert.equal(answer.value, 8);
  assert.equal(answer.unit, 's');
  assert.equal(3 * answer.value, -16 + answer.value + 0.5 * answer.value ** 2);
  assert.notEqual(3 * 2, -16 + 2 + 0.5 * 2 ** 2, 'they are not together when speeds match');
  assert.equal(transferModeForRetry('motion-workout', 'same-speed-or-place', 'independent'), undefined);
});

test('distance transfer uses an unfamiliar origin and axis without supplying the method', () => {
  const item = transferForRun('distance-direction', { 'yard-velocity':'revealed' });
  assert.equal(item?.id, 'axis-and-wait');
  const answer = item?.screen.answer;
  assert.ok(answer && 'value' in answer);
  assert.equal(answer.value, 2/3);
  assert.equal(answer.unit, 'm/s');
  assert.match(item?.screen.prompt ?? '', /west as positive/);
  assert.equal(transferForRun('distance-direction', { 'yard-velocity':'independent' }), undefined);
});

test('staged braking matches stopping, transition speed and variable-acceleration evidence only', () => {
  for (const id of ['without-time', 'gate', 'assume']) {
    assert.equal(transferForRun('constant-acceleration', { [id]:'revealed' })?.id, 'two-stage-braking');
    assert.equal(transferForRun('constant-acceleration', { [id]:'assisted' })?.id, 'two-stage-braking');
    assert.equal(transferForRun('constant-acceleration', { [id]:'independent' }), undefined);
    assert.equal(transferForRun('motion-workout', { [id]:'revealed' }), undefined);
  }
  for (const id of ['without-time','gate']) {
    assert.equal(transferModeForRetry('constant-acceleration', id, 'independent'), 'transfer-two-stage-braking');
    assert.equal(transferModeForRetry('constant-acceleration', id, 'revealed'), undefined);
    assert.equal(transferModeForRetry('constant-acceleration', id, 'assisted'), undefined);
    assert.equal(transferModeForRetry('motion-workout', id, 'independent'), undefined);
  }
  for (const id of ['assume','westbound-gate','scan-displacement','base','turn']) {
    assert.equal(transferModeForRetry('constant-acceleration', id, 'independent'), undefined);
  }
  assert.equal(transferForRun('constant-acceleration', { 'westbound-gate':'revealed', 'scan-displacement':'assisted' }), undefined);
});

test('the staged stop preserves the speed at the switch and adds two distances without revealing them in the prompt or miss cues', () => {
  const item = motionTransfer('transfer-two-stage-braking');
  assert.equal(item?.lessonId, 'constant-acceleration');
  const q = item?.screen;
  assert.ok(q?.kind === 'response' && 'value' in q.answer);
  assert.match(q.prompt, /starts braking at 18 m\/s.*−2 m\/s².*4 s.*−5 m\/s².*until it stops.*total braking distance/i);
  assert.equal(q.answer.unit, 'm');
  assert.equal(q.answer.value, 66);
  assert.ok(checkMeasurement('66 m', q.answer));
  assert.equal(checkMeasurement('66 m/s', q.answer), false);
  assert.equal(checkMeasurement('66', q.answer), false);
  for (const [raw, cue] of [
    ['54 m', /endpoints.*one straight line.*changes slope/i],
    ['56 m', /first stage.*still moving/i],
    ['10 m', /after.*switch.*before/i],
    ['81 m', /first rate.*whole stop/i],
    ['32.4 m', /stronger rate.*starts/i],
    ['6 m', /stop.*time.*distance/i],
  ] as const) {
    assert.match(responseMissCue(q, raw) ?? '', cue);
    assert.doesNotMatch(responseMissCue(q, raw) ?? '', /\b66\b|\b56 m\b|\b10 m\b/);
  }
  assert.doesNotMatch(q.prompt + q.hint + (q.feedback ?? ''), /\b66\b|\b56 m\b|\b10 m\b/);
  assert.match(q.why, /10 m\/s[\s\S]*56 m[\s\S]*2 s[\s\S]*10 m[\s\S]*66 m/);
  assert.ok(!bankOf(['constant-acceleration']).some(item => item.screen.id === q.id));
});

test('calibration transfer rejects recalled Earth gravity, slope alone and dividing by one coordinate', () => {
  const q = motionTransfer('transfer-fit-with-offset')?.screen;
  assert.ok(q && 'value' in q.answer);
  assert.match(q.prompt, /0.10 s², 0.80 m.*0.30 s², 1.65 m/);
  assert.ok(checkMeasurement('8.5 m/s²', q.answer));
  for (const [entry, cue] of [
    ['9.8 m/s²', /familiar value.*actual fit/i],
    ['4.25 m/s²', /gradient.*half/i],
    ['11 m/s²', /one point.*offset/i],
  ] as const) {
    assert.equal(checkMeasurement(entry, q.answer), false);
    assert.match(responseMissCue(q, entry) ?? '', cue);
  }
  assert.doesNotMatch([q.prompt, q.hint, ...(q.missCues ?? []).map(c => c.cue)].join(' '), /8[.,]5/);
  assert.match(q.why, /4.25 m\/s².*8.5 m\/s²/);
});

test('new transfer tracks the exact missed skill, with fresh signed results and clues', () => {
  for (const [lessonId, id, mode, oldTrap, cue, correct] of [
    ['position-graph','sled-tangent','rail-tangent','-1.25 m/s',/curve readings.*average/i, '-2 m/s'],
    ['another-seat','camera-speed','kayak-camera','-4 m/s',/boat’s velocity seen from the kayak/, '4 m/s'],
    ['adding-vectors','north-ref','buoy-drift','16 m',/direction along this axis is positive/, '-16 m'],
    ['motion-workout','beacon','buoy-drift','16 m',/direction along this axis is positive/, '-16 m'],
  ] as const) {
    assert.equal(transferModeForRetry(lessonId, id, 'independent'), 'transfer-'+mode);
    assert.equal(transferModeForRetry(lessonId, id, 'revealed'), undefined);
    assert.equal(transferForRun(lessonId, { [id]:'revealed' })?.id, mode);
    const q = motionTransfer('transfer-'+mode)?.screen;
    assert.ok(q && 'value' in q.answer);
    assert.ok(checkMeasurement(correct,q.answer));
    assert.match(responseMissCue(q,oldTrap) ?? '',cue);
  }
  assert.equal(transferForRun('adding-vectors',{turn:'revealed'}), undefined, 'an ungraded reading does not trigger a retry');
});
