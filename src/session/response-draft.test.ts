import assert from 'node:assert/strict';
import test from 'node:test';
import { restoreResponseDraft, writeResponseDraft } from './response-draft.ts';

test('ordinary written drafts reopen editable until Compare was pressed', () => {
  const text = 'The slope rises.\nThe cart speeds up.';
  const context = { written: true, phase: 'story', attempts: 0 } as const;
  assert.deepEqual(restoreResponseDraft({ ...context, saved: writeResponseDraft(text, false) }),
    { text, compared: false, hint: false });
  assert.deepEqual(restoreResponseDraft({ ...context, saved: writeResponseDraft(text, true) }),
    { text, compared: true, hint: false });
  assert.deepEqual(restoreResponseDraft({ ...context, saved: text }),
    { text, compared: true, hint: false });
});

test('a resumed wrong numeric story attempt retains its entry and only the hint', () => {
  const saved = writeResponseDraft('8.0 m/s', false);
  assert.deepEqual(restoreResponseDraft({ saved, written: false, phase: 'story', attempts: 1 }),
    { text: '8.0 m/s', compared: false, hint: true });
  assert.deepEqual(restoreResponseDraft({ saved: '8.0 m/s', written: false, phase: 'check', attempts: 0 }),
    { text: '8.0 m/s', compared: false, hint: false });
  assert.deepEqual(restoreResponseDraft({ saved, written: false, phase: 'story', attempts: 1, restored: 'assisted' }),
    { text: '8.0 m/s', compared: false, hint: false });
});

test('malformed or blank drafts do not reveal written mark points; a recorded outcome does', () => {
  const context = { written: true, phase: 'check', attempts: 0 } as const;
  assert.deepEqual(restoreResponseDraft({ ...context, saved: 'response:v1:{"text":42' }),
    { text: '', compared: false, hint: false });
  assert.deepEqual(restoreResponseDraft({ ...context, saved: writeResponseDraft(' ', true) }),
    { text: ' ', compared: false, hint: false });
  assert.deepEqual(restoreResponseDraft({ ...context, restored: 'revealed' }),
    { text: '', compared: true, hint: false });
});

test('recover an interrupted final numeric miss without awarding another attempt', () => {
  const saved = writeResponseDraft('8.0 m/s', false);
  for (const [phase, attempts] of [['check', 1], ['story', 2]] as const) {
    assert.deepEqual(restoreResponseDraft({ saved, written: false, phase, attempts }),
      { text: '8.0 m/s', compared: false, hint: false, recovered: 'revealed' });
  }
  assert.equal(restoreResponseDraft({ saved, written: false, phase: 'story', attempts: 2,
    restored: 'assisted' }).recovered, undefined);
  assert.equal(restoreResponseDraft({ saved, written: true, phase: 'check', attempts: 1 }).recovered,
    undefined);
});
