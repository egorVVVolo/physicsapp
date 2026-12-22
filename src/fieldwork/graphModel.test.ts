import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { GRAPH_CASES, stageRun, stageAt, stageDesign, checkStage, railRun, railAt,
  railDesign, checkRail, checkRailLength, checkStageMark, graphDefaults, graphFeedback,
  graphVerdict, validGraphValue, type Point } from './graphModel.ts';

test('early and late lights share a finish, not a checkpoint; the readout follows the same clock', () => {
  assert.deepEqual(stageRun(2), [{t:0,y:0},{t:2,y:3},{t:6,y:0}]);
  assert.deepEqual(stageRun(4), [{t:0,y:0},{t:4,y:3},{t:6,y:0}]);
  assert.deepEqual(stageAt(2,2), {speed:3,distance:3,lit:true});
  assert.deepEqual(stageAt(4,2), {speed:1.5,distance:1.5,lit:false});
  assert.equal(stageAt(2,6).distance,9);
  assert.equal(stageAt(4,6).distance,9);
  for (const p of [2,4] as const) {
    for(let i=0;i<=60;i++) {
      const t = i/10, rising = t <= p;
      const speed = rising ? 3*t/p : 3*(6-t)/(6-p);
      const distance = rising ? speed*t/2 : 9-speed*(6-t)/2;
      const got = stageAt(p,t);
      assert.ok(Math.abs(got.speed-speed) < 1e-8 && Math.abs(got.distance-distance) < 1e-8);
      assert.equal(got.lit, distance>=2);
    }
    assert.deepEqual(stageAt(p,-5),stageAt(p,0));
    assert.deepEqual(stageAt(p,9),stageAt(p,6));
  }
});
test('all stage handle pairs are checked by distance and equal ramp time; a triangle has one apex', () => {
  for (let a=1; a<=5; a++) for (let b=1; b<=5; b++) {
    const points = stageDesign(a,b);
    const valid = a<=b && a===6-b && 3*(b-a)+(a+6-b)*1.5===12;
    assert.equal(checkStage(points).correct,valid);
    if(a===b) assert.equal(points.length,3);
  }
  assert.equal(graphFeedback('stage-light','build',{...graphDefaults('stage-light'),riseEnd:4,brakeStart:2}).correct,false);
});
test('an equivalent resampling is valid; matching the area but not the specified motion is not', () => {
  const fine = [{t:0,y:0},{t:0.5,y:0.75},{t:2,y:3},{t:2.5,y:3},{t:3,y:3},{t:4,y:3},{t:5,y:1.5},{t:6,y:0}];
  assert.ok(checkStage(fine).correct);
  assert.equal(checkStage(stageDesign(1,3)).code,'unequal-ramps'); // identical 12 m area, different ramps
  assert.ok(!checkStage([...fine.slice(0,1),{t:0.5,y:1},...fine.slice(2)]).correct);
  assert.ok(!checkStage([{t:0,y:0},{t:1,y:3},{t:3,y:1},{t:5,y:3},{t:6,y:0}]).correct);
  assert.ok(!checkStage([{t:0,y:0},{t:2,y:4},{t:4,y:4},{t:6,y:0}]).correct);
  assert.ok(!checkStage([{t:0,y:0},{t:2,y:-3},{t:4,y:-3},{t:6,y:0}]).correct);
  for (const p of [[],[{t:0,y:NaN}], [{t:0,y:0},{t:3,y:3},{t:2,y:2},{t:6,y:0}],
    [{t:0,y:0},{t:2,y:3},{t:2,y:3},{t:6,y:0}], [{t:1,y:0},{t:2,y:3},{t:4,y:3},{t:6,y:0}]]) {
    assert.ok(!checkStage(p).correct);
  }
});
test('simultaneous sensor distances add to 16 m while the cart moves east; trace grading includes slope and offset', () => {
  for(let i=0;i<=40;i++) {
    const t=i/10, r=railAt(t);
    assert.deepEqual(r,{left:2+2*t,right:16-(2+2*t)});
    assert.equal(r.left+r.right,16);
  }
  assert.deepEqual(railRun('left'),railDesign(2,10));
  assert.deepEqual(railRun('right'),railDesign(14,6));
  assert.ok(checkRail(railRun('left'),'left').correct);
  assert.ok(checkRail([{t:0,y:14},{t:0.5,y:13},{t:3,y:8},{t:4,y:6}]).correct);
  assert.ok(!checkRail([{t:0,y:14},{t:2,y:11},{t:4,y:6}]).correct);
  for(let start=0;start<=16;start++) for(let end=0;end<=16;end++) {
    assert.equal(checkRail(railDesign(start,end)).correct,start===14&&end===6);
  }
  for(const p of [[], [{t:0,y:Infinity},{t:4,y:6}], [{t:0,y:14},{t:5,y:4}]]) {
    assert.ok(!checkRail(p as Point[]).correct);
  }
});
test('fresh stage transfer checks distance not instantaneous speed; fresh rail transfer accounts for time gap', () => {
  for(let n=0;n<=20;n++) assert.equal(checkStageMark(n/2).correct,n/2 === 0.5*1*3**2);
  for(let n=0;n<=24;n++) assert.equal(checkRailLength(n).correct,n === 5+(4-1)*2+4);
  for(const wrong of [NaN,Infinity,-Infinity,-2]) {
    assert.ok(!checkRailLength(wrong).correct && !checkStageMark(wrong).correct);
  }
  assert.notEqual(checkRailLength(9).code,checkRailLength(16).code);
});
test('default controls are valid, independent, and neither case is pre-solved; reviewers grade the same physics as the UI', () => {
  for(const id of ['stage-light','rail-sensors'] as const) {
    const fresh=graphDefaults(id), other=graphDefaults(id); fresh.cursor=4;
    assert.equal(other.cursor,0);
    for(const [key,value] of Object.entries(fresh)) assert.ok(validGraphValue(id,key,value));
    for(const phase of ['build','transfer'] as const) {
      assert.equal(graphVerdict(id,phase,fresh),false);
      assert.equal(graphVerdict(id,phase,{}),false);
      assert.equal(graphFeedback(id,phase,{}).correct,false);
    }
    assert.equal(validGraphValue(id,'__proto__',1),false);
    assert.equal(validGraphValue(id,'cursor',NaN),false);
    assert.equal(validGraphValue(id,'cursor',-1),false);
    for(const key of ['title','hook','explore','build','transfer','hint'] as const) assert.ok(GRAPH_CASES[id][key]);
  }
  assert.ok(!validGraphValue('stage-light','mark',4.25));
  assert.ok(!validGraphValue('rail-sensors','sensor',2));
  assert.ok(graphVerdict('stage-light','build',{...graphDefaults('stage-light'),riseEnd:2,brakeStart:4}));
  assert.ok(graphVerdict('stage-light','transfer',{...graphDefaults('stage-light'),mark:4.5}));
  assert.ok(graphVerdict('rail-sensors','build',{...graphDefaults('rail-sensors'),start:14,end:6}));
  assert.ok(graphVerdict('rail-sensors','transfer',{...graphDefaults('rail-sensors'),length:15}));
});
