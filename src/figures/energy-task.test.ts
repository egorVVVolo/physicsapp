import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { workDoneLesson, STAIRS } from '../content/work-done.ts';
import { kineticAndPotentialEnergy } from '../content/kinetic-and-potential-energy.ts';
import { COASTER, whereTheEnergyGoes } from '../content/where-the-energy-goes.ts';
import { CRANE, powerAndEfficiency } from '../content/power-and-efficiency.ts';
import { bankOf, examCardsOf } from '../practice/bank.ts';
import { brakeGeometry, coasterGeometry, describeEnergyTask, stairsGeometry } from './energy-task.ts';

const cases=[
  [workDoneLesson,'stairs',{kind:'energyTask',scene:'stairs',mass:STAIRS.m,rise:STAIRS.up,run:STAIRS.across}],
  [kineticAndPotentialEnergy,'braking',{kind:'energyTask',scene:'braking'}],
  [whereTheEnergyGoes,'coaster',{kind:'energyTask',scene:'coaster',start:COASTER.drop,crest:COASTER.hill}],
  [powerAndEfficiency,'crane',{kind:'energyTask',scene:'crane',inputW:CRANE.input,mass:CRANE.m,rise:CRANE.h,time:CRANE.t}],
] as const;
test('the four original graded lessons and their practice equivalents receive the same givens-only diagrams',()=>{
 for(const [lesson,id,fig] of cases){
  const s=lesson.skillCheck.find(x=>x.id===id)!;
  assert.ok('fig' in s);assert.deepEqual(s.fig,fig);assert.ok('parts' in s||'steps' in s||'boxes' in s);
  const items=[...bankOf([lesson.id]),...examCardsOf([lesson.id])];const inPractice=items.find(it=>it.screen.id===id)!.screen;
  assert.ok('fig' in inPractice);assert.deepEqual(inPractice.fig,fig);
 }
});
test('stairs dimensions span the actual stair endpoints and keep the given rise:run ratio',()=>{
 const g=stairsGeometry(3.6,4.8);const left=g.points[0],right=g.points.at(-1)!;
 assert.equal(left.y,g.base);assert.equal(right.y,g.top);assert.equal(right.x,g.right);assert.equal(left.x,g.left);
 assert.ok(Math.abs((left.y-right.y)/(right.x-left.x)-3.6/4.8)<1e-8);
 assert.ok(g.points.slice(1).every((p,i)=>p.x===g.points[i].x||p.y===g.points[i].y));
});
test('the coaster uses a common height datum, not a second drop or a stacked reference',()=>{
 const g=coasterGeometry(32,14);assert.ok(g.startY<g.crestY&&g.crestY<g.base);
 assert.ok(Math.abs((g.base-g.crestY)/(g.base-g.startY)-14/32)<1e-8);
 const other=coasterGeometry(24,12);assert.equal((other.base-other.crestY)/(other.base-other.startY),0.5);
});
test('braking trials have equal opposing force vectors, speeds in 1:2 ratio, and no stopping-distance scale',()=>{
 const [a,b]=brakeGeometry;assert.equal(a.force,b.force);assert.ok(a.force<0&&a.speed>0);assert.equal(b.speed,2*a.speed);
 assert.deepEqual(Object.keys(a).sort(),['force','speed','x']);assert.deepEqual(Object.keys(b).sort(),['force','speed','x']);
});
test('the accessible descriptions report inputs, never the derived answer',()=>{
 const labels=cases.map(([, ,fig])=>describeEnergyTask(fig));
 assert.match(labels[0],/55 kg/);assert.match(labels[0],/3.6 m/);assert.match(labels[0],/4.8 m/);assert.doesNotMatch(labels[0],/6\.0 m|mgh|joule|work done/i);
 assert.match(labels[1],/same.*braking force/i);assert.match(labels[1],/twice/i);assert.doesNotMatch(labels[1],/four|4×|ratio of the distances/i);
 assert.match(labels[2],/32 m/);assert.match(labels[2],/14 m/);assert.match(labels[2],/same reference/i);assert.doesNotMatch(labels[2],/18 m|18\.8|subtract/i);
 assert.match(labels[3],/5 kW/);assert.match(labels[3],/400 kg/);assert.match(labels[3],/6.0 m/);assert.match(labels[3],/8.0 s/);assert.doesNotMatch(labels[3],/2\.94|58\.9|59%|1\.2 kW/i);
});
