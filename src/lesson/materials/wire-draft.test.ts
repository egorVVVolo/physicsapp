import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyWire, parseWireDraft, wireControls, writeWireDraft, wireFeedback, wireTrace,
  type WireAction, type WireDraft,
} from './wire-draft.ts';

const clean = () => parseWireDraft();
function go(d: WireDraft, ...actions: WireAction[]) {
  for (const action of actions) {
    d = applyWire(d, action);
    assert.deepEqual(parseWireDraft(writeWireDraft(d)), d, 'legal step must survive reload: ' + JSON.stringify(action));
  }
  return d;
}
const submit = (d: WireDraft, raw: string) => go(d, { raw }, 'check');
const pass = (d: WireDraft, raw: string) => go(submit(d, raw), 'next');
const decide = (d = clean()) => d.id === 'T'
  ? pass(pass(pass(d, '3'), '200'), '35')
  : pass(pass(pass(d, '4'), '80'), '14,8 mJ');
const released = () => go(pass(decide(), 'need'), 'take', 'take', 'answer');
const done = () => submit(pass(released(), '0,60'), '19.6');
const forged = (d: WireDraft, changes: Partial<WireDraft> | Record<string, unknown>) =>
  parseWireDraft(JSON.stringify({ ...JSON.parse(writeWireDraft(d)), ...changes }));

test('a touched response, Show, or saved raw number is not a commitment', () => {
  const d = go(clean(), { raw: '3' }, { index: 4 }, 'readings', 'close', 'setup', 'close');
  assert.equal(d.index, 4);
  assert.equal(d.raw, '3');
  assert.equal(d.stage, 'span');
  assert.equal(wireFeedback(d), undefined);
  for (const action of ['why', 'show', 'next', 'take', 'sample', 'answer'] as const) {
    assert.equal(applyWire(d, action), d);
  }
  const E = go(d, 'check', 'next', { raw: '200' });
  assert.equal(E.stage, 'E');
  assert.equal(E.index, 0);
  assert.equal(applyWire(E, 'next'), E);
  assert.equal(go(E, 'check', 'next').raw, '');
});

test('one valid miss can be revised or explained; malformed notation earns neither', () => {
  const w = pass(pass(clean(), '3'), '200');
  assert.equal(w.index, 1);
  assert.equal(go(w, { index: 0 }).index, 1); // no phantom strip
  const pasted = submit(w, '35' + ' '.repeat(22) + '8'.repeat(500));
  assert.equal(pasted.mode, 'invalid');
  assert.ok(pasted.raw.length > 24);
  assert.equal(pasted.miss, null);
  const invalid = submit(pasted, '35 MJ');
  assert.equal(invalid.mode, 'invalid');
  assert.equal(applyWire(invalid, 'show'), invalid);
  const miss = submit(invalid, '28');
  assert.equal(miss.mode, 'miss');
  assert.equal(miss.miss, '28');
  assert.equal(applyWire(miss, 'check'), miss);
  const hit = submit(miss, '34,95 mJ');
  assert.equal(wireFeedback(hit), 'retry');
  assert.equal(go(hit, 'why', 'close').mode, 'hit');
  const shown = go(miss, 'show');
  assert.equal(shown.panel, 'why');
  assert.equal(wireFeedback(shown), 'shown');
  assert.equal(go(shown, 'close', { raw: '35' }).raw, '28');
  assert.equal(go(shown, 'close', 'next').past.at(-1)?.mode, 'shown');
});

test('nothing in the presentation can expose the return before the blind decision is settled', () => {
  const choice = decide();
  const wrong = submit(choice, 'longer');
  const explained = go(wrong, 'show', 'close');
  for (const d of [clean(), choice, wrong, explained, go(choice, 'readings'), submit(wrong, 'need')]) {
    const trace = wireTrace(d);
    assert.equal(trace.leg, 'load');
    assert.equal('unloading' in trace, false);
    assert.equal(d.observed.length, 0);
    assert.equal(applyWire(d, 'take'), d);
  }
  assert.equal(applyWire(wrong, 'next'), wrong);
  const peak = go(explained, 'next');
  assert.equal(peak.panel, 'release');
  assert.equal(peak.index, 0);
  assert.equal(wireTrace(peak).emphasis, 'reading');
  assert.equal(wireTrace(peak).leg, 'return');
  assert.equal(applyWire(peak, 'answer'), peak);
  assert.equal(applyWire(peak, 'readings'), peak);
  const middle = go(peak, 'take');
  assert.equal(middle.index, 1);
  assert.equal(go(middle, { index: 2 }).index, 1);
  const settled = go(middle, 'take');
  assert.equal(applyWire(settled, 'take'), settled);
  const set = go(settled, 'answer');
  assert.equal(wireTrace(set).emphasis, 'path');
  assert.equal(wireTrace(submit(set, '.8')).emphasis, 'path');
  assert.equal(wireTrace(submit(set, '.6')).emphasis, 'set');
  const work = pass(set, '.6');
  assert.equal(wireTrace(work).emphasis, 'strip');
  assert.equal(work.index, 1);
  assert.equal(submit(work, '−19.6').mode, 'miss');
  assert.equal(wireFeedback(done()), 'hit');
});

test('the fresh sample inherits no T evidence or release, even after retries', () => {
  const t = go(submit(pass(released(), '.6'), '−19.6'), 'show', 'close');
  const u = go(t, 'sample');
  assert.deepEqual(u, { ...clean(), id: 'U' });
  assert.equal(applyWire(u, 'sample'), u);
  assert.equal(applyWire(u, 'next'), u);
  const decision = decide(u);
  assert.equal(decision.stage, 'decision');
  assert.equal('unloading' in wireTrace(decision), false);
  const release = pass(decision, 'need');
  const stillOpen = go(release, 'take', 'take');
  assert.equal(applyWire(stillOpen, 'answer'), stillOpen);
  const set = go(stillOpen, 'take', 'take', 'answer');
  const miss = submit(set, '.00001');
  assert.equal(miss.mode, 'miss');
  assert.equal(wireFeedback(submit(miss, '−0.00')), 'retry');
  const work = pass(set, '0');
  assert.equal(work.past.at(-1)?.raw, '0');
  assert.equal(wireTrace(work).unloading?.length, 5);
  const last = submit(work, '14.8');
  assert.equal(wireFeedback(last), 'hit');
  assert.equal(applyWire(last, 'sample'), last);
  assert.equal(applyWire(last, 'next'), last);
});

test('malformed or stale envelopes fail locally; check every saved response before letting the gate open', () => {
  for (const raw of [null, 1, {}, [], true, false, 'null', '[]', '{}', '{', undefined, ' '.repeat(5000) + writeWireDraft(done())]) {
    assert.deepEqual(parseWireDraft(raw), clean());
  }
  for (const patch of [{v:2}, {id:'V'}, {stage:'future'}, {id:'U'}, {index:-1}, {panel:'release'},
    {observed:[]}, {stage:'decision'}, {debug:true}, {past:[]}, {mode:'shown'}, {raw:'19.4'}]) {
    const restored = forged(done(), patch);
    assert.notEqual(wireFeedback(restored), 'hit');
    assert.notEqual(restored.stage, 'wout');
  }
  const later = done();
  for (let i = 0; i < later.past.length; i++) {
    for (const changed of [{raw:'1'}, {mode:'shown'}, {mode:'entry'}, {id:'U'}, {miss:'NaN'}, {stage:'wrong'}]) {
      const past = later.past.map((e,j) => i === j ? { ...e, ...changed } : e);
      const restored = forged(later, { past });
      assert.equal(restored.stage, later.past[i].stage);
      assert.equal(restored.past.length, i);
      assert.equal(restored.raw, '');
      if (i <= 3) assert.equal('unloading' in wireTrace(restored), false);
    }
  }
  const edited = go(decide(), { raw: 'need' });
  for (const patch of [{stage:'set'}, {panel:'release'}, {panel:'why'}, {index:5}, {index:.5}, {index:null},
    {miss:'need'}, {mode:'shown'}, {mode:'miss'}, {raw:'same',mode:'shown',miss:null}]) {
    const restored = forged(edited, patch);
    assert.equal('unloading' in wireTrace(restored), false);
    assert.equal(wireFeedback(restored), undefined);
  }
});


test('a buffered tap cannot skip a scene, show an answer, switch samples, or finish twice', t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 });
  const control = wireControls(clean());
  let exits = 0;
  const finish = () => { exits++; };
  const initial = clean();
  control.finish(initial, finish);
  assert.equal(control.pending, false);
  t.mock.timers.tick(320);
  const a = control.current;
  const b = control.send(a, {raw: '2'})!;
  const c = control.send(b, 'check')!;
  assert.equal(c.mode, 'miss');
  assert.equal(control.send(c, 'show'), undefined);
  t.mock.timers.tick(320);
  const d = control.send(c, {raw:'3'})!;
  const checked = control.send(d, 'check')!;
  assert.equal(checked.mode, 'hit');
  assert.equal(control.send(d, 'check'), undefined);
  assert.equal(control.send(checked, 'next'), undefined);
  t.mock.timers.tick(320);
  const E = control.send(checked, 'next')!;
  assert.equal(E.stage, 'E');
  assert.equal(control.send(c, {raw:'3'}), undefined);
  assert.equal(control.send(checked, 'next'), undefined);
  control.finish(E, finish);
  assert.equal(control.pending, false);
  t.mock.timers.tick(320);
  control.finish(E, finish);
  control.finish(E, finish);
  assert.equal(control.pending, true);
  assert.equal(control.send(E, {raw:'200'}), undefined);
  t.mock.timers.tick(100);
  assert.equal(exits, 0);
  t.mock.timers.tick(220);
  assert.equal(exits, 1);
  const u = wireControls(done());
  t.mock.timers.tick(320);
  const stale = u.current;
  const other = u.send(stale, 'sample')!;
  assert.equal(other.id, 'U');
  t.mock.timers.tick(320);
  assert.equal(u.send(stale, {index:2}), undefined);
  assert.equal(u.send(stale, {raw:'3'}), undefined);
  u.finish(other, finish);
  u.cancel();
  t.mock.timers.tick(320);
  assert.equal(exits, 1);
});
