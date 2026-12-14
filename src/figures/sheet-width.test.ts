import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sheetBodyWidth } from './sheet-width.ts';

test('expected column width includes the extra margin, padding and border for each sheet treatment', () => {
  assert.equal(sheetBodyWidth(288, {compact:false, phone:true, reading:true, lab:true}), 312);
  assert.equal(sheetBodyWidth(288, {compact:false, phone:true, reading:false, lab:false}), 298);
  assert.equal(sheetBodyWidth(358, {compact:true, phone:true, reading:false, lab:true}), 338);
  assert.equal(sheetBodyWidth(560, {compact:false, phone:false, reading:false, lab:true}), 564);
  assert.equal(sheetBodyWidth(undefined, {compact:false, phone:true, reading:false, lab:true}), 0);
});
