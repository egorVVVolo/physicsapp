import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openJournal, dueSkills } from './journal.ts';
import { projectSkills, type Observation } from './model.ts';

const day = 86400000;
function item(id: string, at: number, patch: Partial<Observation> = {}): Observation {
  return {id, family:id, skill:'speed', format:'apply', result:'solo', first:'right', at, ...patch};
}
const a = item('one',0), b = item('two',day);
const miss = item('miss',2*day,{first:'wrong',result:'miss'});
function memory(){
  const data = new Map<string,string>();
  return {data, getItem:(key:string) => data.get(key) ?? null,
    setItem:(key:string,value:string) => {data.set(key,value);},
    removeItem:(key:string) => {data.delete(key);}};
}
test('more than five attempts survive reopening and reset is scoped', () => {
  const storage = memory();
  const first = openJournal(storage);
  storage.data.set('other','keep');
  for(let n=9;n>=0;n--) first.append(item(String(n),n));
  first.append(item('1',1));
  assert.equal(openJournal(storage).read(10).length,10);
  assert.deepEqual(first.read(10).map(r=>r.at),[0,1,2,3,4,5,6,7,8,9]);
  assert.throws(()=>first.append(item('1',2)));
  assert.throws(()=>first.read(8));
  first.reset();
  assert.deepEqual(first.read(10),[]);
  assert.deepEqual([...storage.data],[['other','keep']]);
});
test('corrupt snapshots cannot be silently replaced or interpreted as cold starts', () => {
  const storage = memory(), journal = openJournal(storage);
  journal.append(a);
  const key = [...storage.data.keys()][0];
  const invalid = [{skill:'__proto__'},{first:'unknown'},{format:'x'},{at:-1},{at:Date.now()+day},
    {cue:'<img>'},{historyLimited:0},{id:''},{family:4}];
  for (const raw of ['{','null','{"version":2,"rows":[]}',JSON.stringify({version:1,rows:[a,a]}),
    ...invalid.map(patch=>JSON.stringify({version:1,rows:[{...a,...patch}]}))]) {
    storage.data.set(key,raw);
    assert.throws(()=>journal.read(Date.now()));
    assert.throws(()=>journal.append(b));
    assert.equal(storage.getItem(key),raw);
  }
  journal.reset();
});
test('append detects stale snapshots and quota failure leaves previous evidence readable', () => {
  const storage = memory();
  openJournal(storage).append(a);
  const full = openJournal({...storage,setItem(){throw Error('quota');}});
  assert.throws(()=>full.append(b), /quota/);
  assert.equal(full.read(day).length,1);
  let reads = 0;
  const concurrent = openJournal({...storage,getItem(key){
    if (++reads===2) openJournal(storage).append(miss);
    return storage.getItem(key);
  }});
  assert.throws(()=>concurrent.append(b),/changed/);
  assert.deepEqual(full.read(2*day).map(r=>r.id),['one','miss']);
});
test('review thresholds preserve levels and require novel transfer for longer spacing', () => {
  assert.equal(dueSkills([],day).size,0);
  assert.equal(dueSkills([a],day*3-1).size,0);
  assert.ok(dueSkills([a],day*3).has('speed'));
  assert.equal(dueSkills([b,a],day*8-1).size,0);
  const before = projectSkills([a,b],day).profiles.speed;
  const after = projectSkills([a,b],8*day,dueSkills([a,b],8*day)).profiles.speed;
  assert.equal(after.level,before.level);
  assert.equal(after.action,'review');
  const recall = item('recall',8*day);
  assert.equal(dueSkills([a,b,recall],day*22-1).size,0);
  assert.ok(dueSkills([a,b,recall],day*22).has('speed'));
  const replay = {...recall,family:a.family};
  assert.ok(dueSkills([a,b,replay],day*9).has('speed'));
});
test('a gap persists after familiar work, related skills are never marked due by inference', () => {
  const retry = item('retry',3*day,{family:miss.family});
  const other = item('west',3*day,{skill:'direction'});
  assert.deepEqual([...dueSkills([miss,a,b,retry,other],3*day)],['speed']);
  const fresh = item('fresh',3*day+1);
  assert.equal(dueSkills([miss,a,b,retry,other,fresh],3*day+1).size,0);
  assert.deepEqual([...dueSkills([miss,a,b,{...fresh,at:miss.at}],3*day)],['speed']);
});
