import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyContact, contactResult, parseContactDraft, readNewtons,
  type ContactAction, type ContactDraft,
} from './contact-draft.ts';

const first = parseContactDraft();
const step = (draft: ContactDraft, ...actions: ContactAction[]) => actions.reduce(applyContact, draft);
const reload = (draft: ContactDraft) => parseContactDraft(JSON.stringify({ v: 1, ...draft }));
const parcel = step(first, 'parcel');
const force = step(parcel, { size: '2,0 N' }, { direction: 'west' });
const partner = step(force, 'pair', { partnerOn: 'tray' }, { partnerDirection: 'east' });

test('only a positive size goes to physics, independent of direction or pasted N', () => {
  for (const [raw, n] of [[' 2,0 N ', 2], ['2N', 2], ['+2.01', 2.01], [',8', 0.8], ['.5 N', 0.5]] as const) {
    assert.equal(readNewtons(raw), n, raw);
  }
  for (const raw of ['', ' ', '−', '+', '.', 'N', '−2 N', '-2', '0', 'NaN', 'Infinity',
    '2 s', '2 m/s²', '2000 mN', '2..0', '2,0,0', '2N N', '2,', '2 0', '2 kg', '2'.repeat(320)]) {
    assert.equal(readNewtons(raw), undefined, raw);
  }
});

test('both cart orders require their own checked prediction before inspecting any boundary', () => {
  assert.deepEqual(first, { stage: 'predict', view: 'question', boundary: 'B' });
  assert.equal(step(first, 'check', 'why', 'swap', { boundary: 'A' }), first);
  const miss = step(first, { choice: 'hand' }, 'check');
  assert.equal(contactResult(miss), 'hand');
  assert.equal(step(miss, 'swap', { boundary: 'A+B' }), miss);
  const edited = step(reload(miss), 'edit');
  assert.deepEqual(edited, { ...miss, view: 'question' });
  assert.equal(contactResult(edited), undefined);
  assert.equal(contactResult(step(edited, 'check')), 'hand');
  const guess = step(reload(miss), { choice: 'rear' });
  assert.equal(contactResult(guess), undefined);
  const right = step(guess, 'check');
  assert.equal(contactResult(right), 'correct');
  assert.equal(step(right, 'edit'), right);
  const both = step(right, { boundary: 'A+B' });
  assert.deepEqual(reload(both), { ...right, boundary: 'A+B' });
  const swapped = step(both, 'swap');
  assert.deepEqual(swapped, { stage: 'swap', view: 'question', boundary: 'A' });
  assert.equal(step(swapped, 'swap', 'check', 'why', { choice: 'rear' }), swapped);
  assert.equal(contactResult(step(swapped, { choice: 'previous' }, 'check')), 'previous');
  assert.equal(contactResult(step(swapped, { choice: 'front' }, 'check')), 'correct');
});

test('invalid input cannot trigger physics feedback or unlock a model on either page', () => {
  assert.deepEqual(parcel, { stage: 'parcel', view: 'force', size: '' });
  for (const size of ['', '-', '0', '2 s', '−2', '2 N east']) {
    const partial = step(force, { size });
    assert.deepEqual(reload(partial), partial);
    assert.equal(step(partial, 'pair', 'check', 'why', 'suitcase'), partial);
  }
  const incomplete = step(force, 'pair', { partnerOn: 'tray' });
  assert.equal(step(incomplete, 'check', 'why', 'suitcase'), incomplete);
  assert.deepEqual(reload(incomplete), incomplete);
  assert.equal(contactResult(partner), undefined, 'not checked yet');
  assert.equal(step(partner, 'why'), partner);
});

test('a miss survives reload and Why without replacing the learner’s arrows, then edits clear the verdict', () => {
  const miss = step(partner, { partnerOn: 'parcel' }, 'check');
  assert.equal(contactResult(miss), 'partner-on');
  assert.equal(step(miss, 'check', 'suitcase'), miss);
  const why = step(miss, 'why');
  assert.deepEqual(reload(why), { ...miss, view: 'why' });
  assert.deepEqual(step(reload(why), 'back'), miss);
  const edited = step(reload(miss), 'edit', { partnerOn: 'tray' });
  assert.deepEqual(edited, partner);
  assert.equal(contactResult(edited), undefined);
  const solved = step(edited, 'check');
  assert.equal(contactResult(reload(solved)), 'correct');
  assert.equal(step(solved, 'check'), solved);
  const fresh = step(solved, 'suitcase');
  assert.deepEqual(fresh, { stage: 'suitcase', view: 'force', size: '' });
  assert.deepEqual(fresh, step(why, 'suitcase'));
  const other = step(fresh, { size: '1.50' }, { direction: 'west' }, 'pair', { partnerOn: 'floor' },
    { partnerDirection: 'east' }, 'check');
  assert.equal(contactResult(reload(other)), 'correct');
});

test('editing a wrong force returns to the readings, retaining raw size and both partner choices', () => {
  const answer = step(partner, 'force', { size: '2,75 N' }, 'pair', 'check');
  assert.equal(contactResult(answer), 'final-velocity');
  assert.deepEqual(step(reload(answer), 'edit'), { ...answer, view: 'force' });
  const changed = step(answer, 'edit', { size: '1.999' }, 'pair');
  assert.equal(contactResult(changed), undefined);
  assert.equal(contactResult(step(changed, 'check')), 'correct');
  assert.equal(contactResult(step(answer, 'edit', { size: '2.00101' }, 'pair', 'check')), 'magnitude');
  assert.equal(contactResult(step(partner, 'force', { direction: 'east' }, 'pair', 'check')), 'direction');
  assert.equal(contactResult(step(partner, { partnerDirection: 'west' }, 'check')), 'partner-direction');
});

test('corrupt, stale, cross-problem and uncommitted drafts never reveal a solution', () => {
  for (const raw of [undefined, '', '{', '[]', 'null', 'true', '1', '{"v":1}', '{"v":1,"stage":"constructor"}']) {
    assert.deepEqual(parseContactDraft(raw), first);
  }
  for (const override of [
    { v: 2 }, { view: 'correct' }, { stage: 'suitcase' }, { direction: null }, { direction: 'left' },
    { partnerOn: 'floor' }, { partnerDirection: undefined }, { size: -2 }, { size: '2 kg' },
    { size: '0'.repeat(200) + '2' }, { stage: 'swap' }, { stage: 'predict', choice: 'front' },
  ]) {
    const stale = parseContactDraft(JSON.stringify({ v: 1, ...partner, view: 'why', ...override }));
    assert.equal(contactResult(stale), undefined);
    assert.notEqual(stale.view, 'why');
  }
  const bogus = parseContactDraft(JSON.stringify({ v: 1, ...partner, view: 'checked', partnerOn: 'parcel', correct: true }));
  assert.equal(contactResult(bogus), 'partner-on');
  assert.ok(!('correct' in bogus));
});

test('inspection after a revealed prediction can return to the exact miss without importing the inspected outline', () => {
  const miss = step(first, { choice: 'track' }, 'check');
  const examined = step(miss, 'why', { boundary: 'A+B' });
  assert.deepEqual(reload(examined), examined);
  assert.deepEqual(step(examined, 'back'), miss);
  const retry = step(miss, { choice: 'rear' });
  assert.deepEqual(reload(retry), retry);
  assert.equal(contactResult(retry), undefined);
});

test('a later support cannot be selected in the parcel case, even after editing and changing pages', () => {
  const pair = step(force, 'pair');
  assert.equal(step(pair, { partnerOn: 'floor' }), pair);
  assert.equal(step(pair, { partnerDirection: 'east' }, 'check').view, 'pair');
  assert.equal(step(pair, { size: '0' }, { direction: 'east' }), pair);
  assert.equal(step(force, { partnerOn: 'tray' }), force);
});

test('an oversized force remains editable and cannot unlock its partner after a reload', () => {
  const size = '2.'.padEnd(64, '0') + '0';
  assert.equal(readNewtons(size), undefined);
  const edit = step(force, { size });
  assert.deepEqual(reload(edit), edit);
  assert.equal(step(edit, 'pair'), edit);
  assert.deepEqual(step(edit, { size: '2,0 N' }, 'pair'), step(force, 'pair'));
});
