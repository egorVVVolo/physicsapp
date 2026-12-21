import test from 'node:test';
import assert from 'node:assert/strict';
import { allowDailyOffer } from './daily-offer.ts';

test('daily does not steal a return from unfinished work, or interpret a pending or failed read as empty', () => {
  for (const ready of [false, true]) for (const readsOk of [false, true])
    for (const lesson of [0, 1]) for (const fresh of [false, true]) for (const mixed of [false, true]) {
      assert.equal(allowDailyOffer({ ready, readsOk, lessonsStarted: lesson, freshActive: fresh, mixedStarted: mixed }),
        ready && readsOk && !lesson && !fresh && !mixed);
    }
});
