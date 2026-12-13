import assert from 'node:assert/strict';
import test from 'node:test';
import { mapEntryTarget } from './entryTarget.ts';
const rows = ['average-speed','distance-direction','position-graph','free-body'].map((id,i)=>({id,levelId:i===3?'forces':'motion'}));
test('deep linking to a section sets its first dock without stealing the ordinary next-lesson target',()=>{
  assert.deepEqual(mapEntryTarget(rows,'position-graph','motion'),{home:2,entry:0,requested:0});
  assert.deepEqual(mapEntryTarget(rows,'position-graph','forces'),{home:2,entry:3,requested:3});
});
test('unspecified or invalid section uses the ordinary home; all-complete map keeps the last lesson',()=>{
  assert.deepEqual(mapEntryTarget(rows,'position-graph'),{home:2,entry:2,requested:-1});
  assert.deepEqual(mapEntryTarget(rows,'position-graph','unknown'),{home:2,entry:2,requested:-1});
  assert.deepEqual(mapEntryTarget(rows,''),{home:3,entry:3,requested:-1});
  assert.deepEqual(mapEntryTarget(rows,'','motion'),{home:3,entry:0,requested:0});
});

test('returning from a completed lesson explicitly requests the next open lesson', () => {
  assert.deepEqual(mapEntryTarget(rows,'position-graph','next'), {home:2,entry:2,requested:2});
  assert.deepEqual(mapEntryTarget(rows,'','next'), {home:3,entry:3,requested:3});
});

test('remeasuring the drum preserves the selected lesson ID, but never overrides an explicit route', () => {
  const afterResize = (level?: string, restored = 'distance-direction') => mapEntryTarget(rows, 'position-graph', level, restored);
  assert.deepEqual(afterResize(), { home: 2, entry: 1, requested: -1 });
  assert.equal(afterResize('next').entry, 2);
  assert.equal(afterResize('motion').entry, 0);
  assert.equal(afterResize('forces').entry, 3);
  assert.equal(afterResize(undefined, 'removed').entry, 2);
});

test('a partly accessible topic opens its first available lesson, not a locked introduction', () => {
  const available = [
    { id: 'average-speed', levelId: 'motion', state: 'next' },
    { id: 'free-body', levelId: 'forces', state: 'locked' },
    { id: 'f-ma', levelId: 'forces', state: 'open' },
    { id: 'normal-reaction', levelId: 'forces', state: 'done' },
    { id: 'balance', levelId: 'moments', state: 'locked' },
  ] as const;
  const open = (level: string) => mapEntryTarget(available, 'average-speed', level, 'normal-reaction');
  assert.deepEqual(open('forces'), { home: 0, entry: 2, requested: 2 });
  assert.equal(open('moments').entry, 4, 'fully locked topics can still be previewed');
  assert.equal(open('next').entry, 0, 'explicit topic browsing must not move Next');
});
