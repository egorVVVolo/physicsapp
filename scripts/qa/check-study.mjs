import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const script=readFileSync(process.argv[2]||'Physicsapp-I54.html','utf8').split('<script>')[1].split('</script>')[0];
const data=new Map();
const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
function start(){
  const nodes={};
  const get=k=>nodes[k]??={value:'',querySelectorAll:()=>[]};
  const context={localStorage,document:{querySelector:get},confirm:()=>true};
  runInNewContext(script,context);
  return {get,read:expr=>runInNewContext(expr,context),answer:value=>{
    get('input').value=String(value);
    get('form').onsubmit({preventDefault(){}});
  }};
}
let ui=start();
assert.match(ui.get('article').innerHTML,/Walk 30/);
assert.equal(ui.read("bank.filter(p=>figure(p[1]).includes('<svg')).length"),27);
ui.answer('');
assert.equal(data.size,0);
ui.answer(40);
assert.match(ui.get('#answer').innerHTML,/distance/);
ui=start();
assert.equal(ui.read('plan.problem[1]'),'ferry');
ui.get('#hint').onclick();
ui=start();
assert.equal(ui.read('plan.problem[1]'),'return');
ui.answer(4);
assert.equal(ui.read('coach(rows(),Date.now()).profiles.speed.families'),1);
const mine=JSON.stringify([...data]);
ui.get('#sample').onclick();
assert.equal(ui.read('plan.profiles.speed.reviewDue'),true);
ui.read("question('speed')");
ui.answer(4);
assert.equal(ui.read('coach(rows(),Date.now()).profiles.speed.level'),'retained');
ui.get('#sample').onclick();
assert.equal(JSON.stringify([...data]),mine);
ui.get('#reset').onclick();
assert.equal(data.size,0);
for(let i=0;i<27;i++){
  if(i>=18)ui.read('question(skills['+(i-18)+'])');
  ui.answer(ui.read('plan.problem[3]'));
  assert.match(ui.get('#answer').innerHTML,/Correct/);
  ui.get('#next').onclick();
  if(ui.get('article').innerHTML.includes('Practice complete'))ui.get('#more').onclick();
}
assert.equal(ui.read('new Set(rows().map(r=>r.family)).size'),27);
console.log('Study event handlers passed • 27 drawings, answers, reset, hint, reload, sample isolation and delayed review');
