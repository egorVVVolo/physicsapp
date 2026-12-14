import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openingInstrumentWidth } from './opening-width.ts';

test('a centered opening instrument reserves its eventual width before any layout callback', () => {
  assert.equal(openingInstrumentWidth(320, 560, 16, 8), 304);
  assert.equal(openingInstrumentWidth(390, 560, 16, 8), 374);
  assert.equal(openingInstrumentWidth(900, 560, 16, 8), 576);
  assert.equal(openingInstrumentWidth(0, 560, 16, 8), 0);
});

test('opening budget preserves instrument targets on short and larger-text layouts', async () => {
  const { openingInstrumentRoom } = await import('./opening-width.ts');
  assert.equal(openingInstrumentRoom(568, 1, true, false), 264);
  assert.equal(openingInstrumentRoom(844, 1, false, false), 491);
  assert.equal(openingInstrumentRoom(500, 1.5, true, true), 218);
});
