import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [base,current]=process.argv.slice(2);
const imported=async(root,part)=>import(pathToFileURL(resolve(root,part)).href);
const [{course:a},{course:b},{lessons:old},{lessons:now}]=await Promise.all([
 imported(base,'src/content/course.ts'),imported(current,'src/content/course.ts'),imported(base,'src/content/lessons.ts'),imported(current,'src/content/lessons.ts'),
]);
const ready=c=>c.levels.flatMap(l=>l.lessons.filter(r=>r.ready).map(r=>r.id));
const ids=ready(a);
assert.deepEqual(ready(b),ids,'course availability changed');
assert.equal(ids.length,28);
const keep=x=>x==null?undefined:x;
function reference(screen){
 const r={kind:screen.kind,marks:screen.marks};
 if(screen.kind==='response'){
   const a=screen.answer;
   r.answer=a && !('criterion' in a)?a:a?'manual criterion':undefined;
 }
 if(screen.kind==='choice'||screen.kind==='tapFig')r.correct=screen.options.filter(o=>o.correct).map(o=>o.id);
 if(screen.kind==='graphPick')r.correct=screen.graphs.filter(o=>o.correct).map(o=>o.id);
 if(screen.kind==='build'){
   const b=screen.build??screen;
   r.boxes=Object.values(b.boxes).sort();r.result=b.result;r.equation=b.equation.replace(/\{([^}]+)\}/g,(token,key)=>b.boxes[key]===undefined?token:'{'+b.boxes[key]+'}');r.correct=b.choose?.options.filter(o=>o.correct).map(o=>o.id);
 }
 if(screen.kind==='order')r.steps=screen.steps.map(o=>o.id);
 if(screen.kind==='sort')r.items=Object.fromEntries(screen.items.map(o=>[o.id,o.bin]));
 if(screen.kind==='spotError')r.wrong=screen.lines.filter(o=>o.wrong).map(o=>o.id);
 if(screen.kind==='estimate'){
   r.answer=keep(screen.answer??screen.target??screen.range);
   r.tolerance=screen.tolerance;
   const {min,max,step,unit}=screen.scale;
   r.scale={min,max,step,unit};
 }
 if(screen.kind==='examCard')r.parts=Object.fromEntries(screen.parts.map(o=>[o.id,reference(o)]));
 return r;
}
let checked=0;
let added=0;
for(const id of ids){
 const before=old[id].skillCheck;
 const after=now[id].skillCheck;
 const expected=before.map(s=>s.id);
 if(id==='position-graph'&&!expected.includes('turn-or-cross')){
   expected.push('turn-or-cross');
   added++;
 }
 assert.deepEqual(after.map(s=>s.id),expected,`${id} assessment ids/order`);
 for(const s of before){
   const next=after.find(o=>o.id===s.id);
   assert.deepEqual(reference(next), reference(s),`${id}/${s.id} grading contract`);checked++;
 }
}
console.log(`${ids.length} lessons; ${checked} existing assessment contracts unchanged; ${added} new Position transfers.`);
