import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTutorVisitStore } from './visit.ts';

function memory() {
  const values = new Map<string,string>();
  return {
    values,
    getItem: async (key: string) => values.get(key) ?? null,
    setItem: async (key: string, value: string) => { values.set(key, value); },
  };
}

test('skipping the optics never records an exercise; returning visits skip the intro even after restart', async () => {
  const io = memory();
  const first = createTutorVisitStore(io);
  assert.deepEqual(await first.load(), { introSeen:false, exampleStarted:false });
  await first.remember('intro');
  const second = createTutorVisitStore(io);
  assert.deepEqual(await second.load(), { introSeen:true, exampleStarted:false });
  await second.remember('example');
  await first.remember('intro');
  assert.deepEqual(await createTutorVisitStore(io).load(), { introSeen:true, exampleStarted:true });
  assert.deepEqual([...io.values], [['tutor/intro/v1','1'],['tutor/example/v1','1']]);
});

test('read or write failure cannot prevent return to Tutor or cause a replay loop', async () => {
  const fail = async () => { throw Error('unavailable'); };
  const visits = createTutorVisitStore({getItem:fail,setItem:fail});
  assert.deepEqual(await visits.load(), { introSeen:false, exampleStarted:false });
  await visits.remember('example');
  assert.deepEqual(await visits.load(), { introSeen:true, exampleStarted:true });
});
