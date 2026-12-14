import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spacerFitDisplay } from './spacer-fit-display.ts';

test('spacer fit mode shows only the measured travel and verdict, never the repeated area or limit', () => {
  assert.deepEqual(spacerFitDisplay(50, .030), { travel: '0.040 mm', verdict: 'Too much travel', fits: false });
  assert.deepEqual(spacerFitDisplay(75, .030), { travel: '0.027 mm', verdict: 'Fits', fits: true });
  assert.deepEqual(spacerFitDisplay(100, .030), { travel: '0.020 mm', verdict: 'Fits', fits: true });
});
