import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyEnergy, assessEnergy, energyResult, parseEnergyDraft, readPercent, writeEnergyDraft,
  type EnergyAction, type EnergyDraft,
} from './energy-draft.ts';

const start = parseEnergyDraft();
const step = (d: EnergyDraft, ...actions: EnergyAction[]) => actions.reduce(applyEnergy, d);
const reload = (d: EnergyDraft) => parseEnergyDraft(writeEnergyDraft(d));
const lift = (a: string) => step(start, { a }, 'check');
const drives = step(lift('75'), 'compare');
const pair = (a: string, b: string, faster: 'A' | 'B') => step(drives, { faster }, { a }, { b }, 'check');

test('strict decimal percent field: optional one suffix, decimal comma and no prefix parsing', () => {
  for (const [raw, value] of [['75', 75], [' +75,000 % ', 75], ['75.0%', 75], ['.75 %', .75], [',5', .5]] as const) {
    assert.equal(readPercent(raw), value, raw);
  }
  for (const broken of ['', ' ', '%', '.', '75.', '7 5%', '75%%', '75%^', '75·%', '75⋅%', '75.0,0', '75 J',
    '75% W', '75 kW', '7.5e1%', 'NaN', 'Infinity', '0x4b', '+ 75', '75\n%', '75\u0000', '0'.repeat(60) + '75']) {
    assert.equal(readPercent(broken), undefined, broken);
  }
});

test('accept the inclusive 0.001 percentage-point edges, never round a miss to the answer', () => {
  for (const a of ['74.999', '75,001 %', '075.000000', '75', '75.00100000000000000']) {
    assert.equal(energyResult(lift(a)), 'independent', a);
  }
  for (const a of ['74.9989999999999999', '75.00100000000000001', '74.9989', '75.002%', '0.75%', '750', '0', '-75']) {
    assert.equal(lift(a).view, 'miss', a);
  }
});

test('format is not an attempt; no explanation, race, or transfer until a genuine check', () => {
  assert.equal(step(start, 'check', 'explain', 'show', 'extra', 'compare', { moment: 'level' }), start);
  const input = step(start, { a: '1800 J' });
  assert.equal(assessEnergy(input), 'format-a');
  const format = step(input, 'check');
  assert.equal(format.view, 'format');
  assert.deepEqual(reload(format), format);
  assert.equal(step(format, 'show', 'explain', 'compare'), format);
  assert.equal(energyResult(step(reload(format), { a: '75 %' }, 'check')), 'independent');
  const invalidB = pair('60', '80W', 'A');
  assert.equal(assessEnergy(invalidB), 'format-b');
  assert.equal(energyResult(step(reload(invalidB), { b: '80' }, 'check')), 'independent');
});

test('cue the particular boundary, unit or fraction without explaining away an editable attempt', () => {
  for (const [a, cue] of [['90', 'support'], ['85', 'heat'], ['25', 'other'], ['10', 'one-share'], ['15', 'one-share'],
    ['0.75', 'fraction'], ['133.3', 'range'], ['125', 'range'], ['23', 'balance']] as const) {
    const miss = lift(a);
    assert.equal(assessEnergy(miss), cue, a);
    assert.equal(energyResult(miss), undefined);
    assert.deepEqual(reload(miss), miss);
    assert.equal(step(miss, 'check', 'explain', 'compare', 'extra'), miss);
  }
});

test('a miss survives edits, reload, Why and the fresh case without becoming a new first try', () => {
  const miss = lift('90');
  const editing = step(reload(miss), { a: '75' });
  assert.equal(editing.view, 'entry');
  assert.equal(energyResult(editing), undefined);
  const solved = step(reload(editing), 'check');
  assert.equal(energyResult(solved), 'assisted');
  assert.equal(step(solved, { a: '90' }, 'show', 'check'), solved);
  const why = step(solved, 'explain');
  assert.equal(why.view, 'why');
  assert.equal(energyResult(reload(why)), 'assisted');
  assert.deepEqual(step(reload(why), 'back'), solved);
  const carrier = step(reload(solved), 'extra');
  assert.equal(carrier.scene, 'carrier');
  assert.equal(carrier.a, '');
  assert.equal(energyResult(carrier), undefined);
  assert.deepEqual(carrier.previous, { lift: 'assisted' });
  const clean = step(reload(carrier), { a: '70' }, 'check');
  assert.equal(energyResult(clean), 'independent');
  assert.deepEqual(step(clean, 'compare').previous, { lift: 'assisted', carrier: 'independent' });
  assert.equal(step(solved, 'compare').scene, 'drives');
});

test('a deliberate reveal cannot be undone. Optional transfers are only offered after help', () => {
  const independent = lift('75');
  assert.equal(step(independent, 'extra'), independent);
  const shown = step(lift('25'), 'show');
  assert.equal(shown.view, 'review');
  assert.equal(energyResult(reload(shown)), 'revealed');
  assert.equal(step(shown, { a: '75' }, 'check', { moment: 'level' }), shown);
  const fresh = step(shown, 'extra');
  assert.equal(assessEnergy(step(fresh, { a: '88%' })), 'support');
  assert.equal(assessEnergy(step(fresh, { a: '82%' })), 'heat');
  assert.equal(assessEnergy(step(fresh, { a: '30%' })), 'other');
  const race = step(fresh, { a: '70' }, 'check', 'compare');
  assert.deepEqual(reload(race).previous, { lift: 'revealed', carrier: 'independent' });
});

test('timed pair stays blind until rate and both efficiency responses are committed together', () => {
  const partial = step(drives, { a: '60' }, { b: '80' });
  assert.equal(step(partial, 'check', 'explain', 'show', { moment: 'level' }), partial);
  const wrongRate = pair('60', '80', 'B');
  const swapped = pair('80', '60', 'A');
  const success = pair('60', '80', 'A');
  for (const miss of [wrongRate, swapped, pair('60', '40', 'A'), pair('12', '8', 'A')]) {
    assert.equal(miss.view, 'miss');
    assert.equal(energyResult(miss), undefined);
    assert.equal(step(miss, 'extra', { moment: 'level' }), miss);
  }
  assert.equal(assessEnergy(swapped), 'labels');
  assert.equal(assessEnergy(pair('12', '8', 'A')), 'units');
  assert.equal(energyResult(success), 'independent');
  assert.equal(step(success, 'extra'), success);
  const corrected = step(reload(wrongRate), { faster: 'A' }, 'check');
  assert.equal(energyResult(corrected), 'assisted');
  const selected = step(corrected, { moment: 'level' });
  assert.equal(reload(selected).moment, 'level');
  assert.deepEqual(step(selected, 'explain', 'back'), selected);
  const pumps = step(reload(selected), 'extra');
  assert.equal(pumps.scene, 'pumps');
  assert.equal(pumps.faster, null);
  const reversed = step(pumps, { faster: 'B' }, { a: '72' }, { b: '64' }, 'check');
  assert.equal(energyResult(reload(reversed)), 'independent');
  assert.deepEqual(reversed.previous, { lift: 'independent', drives: 'assisted' });
  assert.equal(step(reversed, 'extra', 'compare', 'show'), reversed);
});

test('reject impossible, uncommitted, cross-problem and oversized saves without importing a verdict', () => {
  for (const raw of [undefined, '', '{', 'true', '[]', 'null', '0', ' '.repeat(4096), '{"v":1}']) {
    assert.deepEqual(parseEnergyDraft(raw), start);
  }
  const done = pair('60', '80', 'A');
  for (const patch of [
    { v: 900 }, { scene: 'other' }, { view: 'success' }, { a: 60 }, { a: '1'.repeat(100) },
    { a: 'NaN' }, { b: '61' }, { b: '80W' }, { b: '' }, { faster: 'C' }, { faster: null },
    { moment: 'givens' }, { moment: '1' }, { previous: [] }, { previous: null }, { previous: {} },
    { previous: { lift: 'independent', carrier: 'independent' } }, { previous: { lift: 'typo' } },
    { scene: 'pumps' }, { scene: 'lift' }, { view: 'entry', moment: 'level' }, { view: 'miss' },
    { view: 'format' }, { helped: 'true' }, { view: 'why', b: '0' }, { result: 'revealed' },
  ]) assert.deepEqual(parseEnergyDraft(JSON.stringify({ v: 1, ...done, ...patch })), start, JSON.stringify(patch));
});

test('all four rounds of the challenge round-trip across a reveal, a follow-up check and a snapshot change', () => {
  const carrier = step(lift('90'), 'show', 'extra');
  const second = step(carrier, { a: '70' }, 'check', 'compare');
  const pumps = step(second, { a: '10' }, { b: '20' }, { faster: 'A' }, 'check', 'show', 'extra');
  assert.equal(pumps.scene, 'pumps');
  const done = step(pumps, { faster: 'B' }, { a: '72' }, { b: '64' }, 'check', { moment: 'first-stop' });
  assert.equal(energyResult(done), 'independent');
  assert.deepEqual(done.previous, { lift: 'revealed', carrier: 'independent', drives: 'revealed' });
  const actions: EnergyAction[] = [
    { a: '0' }, { a: '70%' }, { a: '1'.repeat(90) }, { a: 'bad' }, { b: '80' }, { faster: 'A' }, { faster: 'B' },
    { moment: 'level' }, { moment: 'first-stop' }, { moment: 'finish' }, 'check', 'show', 'explain', 'back', 'extra', 'compare',
  ];
  for (const draft of [start, lift('90'), lift('75'), carrier, second, pair('60', '80', 'A'), pair('0','0','B'), pumps, done]) {
    for (const a of actions) for (const b of actions) {
      const current = step(draft, a, b);
      assert.deepEqual(reload(current), current);
      assert.ok(writeEnergyDraft(current).length < 1024);
    }
  }
});
