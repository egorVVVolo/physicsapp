import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { readDropLabDraft, writeDropLabDraft } from './drop-lab-draft.ts';

const clean = { heights: [], selectedHeight: 0.8, plotted: false };
const versioned = (fields: object) => JSON.stringify({ v: 1, ...fields });

test('bad JSON, unknown versions and invalid heights fall back safely', () => {
  for (const value of [undefined, '{', 'null', '[]', '{}', '{"v":2,"heights":[0.2]}']) {
    deepEqual(readDropLabDraft(value), clean);
  }
  deepEqual(readDropLabDraft(versioned({ heights: [1.8, 0.2, 1.8, '0.5', null, 0.7], selectedHeight: '1.8' })),
    { ...clean, heights: [0.2, 1.8] });
});

test('recorded rows and a pending plot question survive a round trip', () => {
  const draft = { heights: [1.3, 0.2, 0.5], selectedHeight: 1.8, plotHeight: 1.3, plotted: false };
  const expected = { ...draft, heights: [0.2, 0.5, 1.3] };
  deepEqual(readDropLabDraft(writeDropLabDraft(draft)), expected);
  equal(writeDropLabDraft(draft), writeDropLabDraft(expected));
});

test('plot and later results require every earlier stage', () => {
  const result = 'checked';
  const gradientResult = 'revealed';
  deepEqual(readDropLabDraft(versioned({ heights: [0.2, 0.5], plotHeight: 0.2, plotted: true, gradientResult, result })),
    { ...clean, heights: [0.2, 0.5] });
  const heights = [0.2, 0.5, 0.8];
  deepEqual(readDropLabDraft(versioned({ heights, plotHeight: 1.3, plotted: true, gradientResult, result })), { ...clean, heights });
  const pending = { ...clean, heights, plotHeight: 0.2 };
  deepEqual(readDropLabDraft(versioned({ ...pending, gradientResult, result })), pending);
  deepEqual(readDropLabDraft(versioned({ ...pending, plotted: true, gradientResult: 'correct', result })), { ...pending, plotted: true });
});

test('a completed experiment reloads the same checked/revealed state without storing derived values', () => {
  const fields = { heights: [0.2, 0.5, 0.8], selectedHeight: 0.5, plotHeight: 0.2,
    plotted: true, gradientResult: 'checked' as const, result: 'revealed' as const };
  const encoded = writeDropLabDraft({ ...fields, ...{ gradient: 4.9, estimate: 9.8 } });
  deepEqual(JSON.parse(encoded), { v: 1, ...fields });
  deepEqual(readDropLabDraft(encoded), fields);
});

test('unfinished plotted inputs keep the typed text, unit and attempt flag', () => {
  const draft = { heights: [0.2, 0.5, 0.8], selectedHeight: 0.8, plotHeight: 0.5, plotted: true };
  const entry = '-oops, 1 🧪 repeated';
  const restored = readDropLabDraft(versioned({ ...draft, entry, unit: 'm/s²', attempted: true }));
  deepEqual(restored, { ...draft, entry: entry.slice(0, 14), unit: 'm/s²', attempted: true });
  deepEqual(readDropLabDraft(writeDropLabDraft(restored)), restored);
  deepEqual(readDropLabDraft(versioned({ ...draft, entry: '0,', unit: 'm/s', attempted: false })),
    { ...draft, entry: '0,', unit: 'm/s' });
  deepEqual(readDropLabDraft(versioned({ ...draft, entry: 4.9, unit: 's', attempted: 'true' })), draft);
});

test('editable inputs are not restored before plotting or after final result', () => {
  const draft = { heights: [0.2, 0.5, 0.8], selectedHeight: 0.8, plotHeight: 0.5, plotted: false };
  const input = { entry: '4.9', unit: 'm/s²', attempted: true };
  deepEqual(readDropLabDraft(versioned({ ...draft, ...input })), draft);
  const completed = { ...draft, plotted: true, gradientResult: 'checked', result: 'checked' };
  deepEqual(readDropLabDraft(versioned({ ...completed, ...input })), completed);
});

test('a previous attempt allows working, but only a checked entry and unit can restore a diagnostic', () => {
  const graph = { ...clean, heights: [0.2, 0.5, 0.8], plotHeight: 0.2, plotted: true };
  const attempted = { ...graph, entry: '1.2', unit: 'm/s²' as const, attempted: true as const };
  const checked = { ...attempted, entryChecked: true as const };
  deepEqual(readDropLabDraft(writeDropLabDraft(checked)), checked);
  deepEqual(readDropLabDraft(writeDropLabDraft(attempted)), attempted);
  for (const patch of [{ attempted: false }, { entry: '  ' }, { unit: 's' }, { entryChecked: 'true' },
    { plotted: false }, { gradientResult: 'checked', result: 'checked' }]) {
    equal(readDropLabDraft(versioned({ ...checked, ...patch })).entryChecked, undefined);
  }
});

test('a square-time mistake survives reload until the plot is built', () => {
  const draft = { heights: [0.2, 0.5, 0.8], selectedHeight: 0.8, plotHeight: 0.8, plotted: false };
  for (const squareMistake of ['raw', 'double'] as const) {
    const attempt = { ...draft, squareMistake };
    deepEqual(readDropLabDraft(writeDropLabDraft(attempt)), attempt);
  }
  deepEqual(readDropLabDraft(versioned({ ...draft, plotted: true, squareMistake: 'raw' })), { ...draft, plotted: true });
});
