import test from 'node:test';
import assert from 'node:assert/strict';
import { energyExit } from './energy-exit.ts';

test('one Finish owns the short tap sequence; a second activation cannot reach the recap', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const exit = energyExit();
  const events: string[] = [];
  function activate() {
    if (events.includes('finished')) events.push('skipped recap');
    else exit.finish(() => events.push('finished'));
  }
  assert.equal(exit.pending, false);
  activate();
  assert.equal(exit.pending, true);
  t.mock.timers.tick(100);
  activate();
  assert.deepEqual(events, []);
  t.mock.timers.tick(150);
  assert.deepEqual(events, ['finished']);
  t.mock.timers.tick(500);
  assert.deepEqual(events, ['finished']);
});

test('a single activation advances once, but disposing the lesson cancels a stale transition', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const a = energyExit();
  const b = energyExit();
  const events: string[] = [];
  a.finish(() => events.push('single'));
  b.finish(() => events.push('closed'));
  b.cancel();
  t.mock.timers.tick(300);
  assert.deepEqual(events, ['single']);
});
