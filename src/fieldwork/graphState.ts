// Device-only workbench. A construction is not a course answer or grade.
import { graphDefaults, graphVerdict, validGraphValue, type GraphCaseId } from './graphModel.ts';
export const GRAPH_KEY = 'fieldwork/graph-workbench/v1';
export const isGraphId = (id:unknown):id is GraphCaseId => id==='stage-light' || id==='rail-sensors';
type Task = 'build'|'transfer';
type Phase = 'explore'|'build'|'result'|'transfer'|'transfer-result';
type Verdict = 'correct'|'incorrect';
type Values = Record<string,number>;
type Attempt = { values:Values; helped:boolean };
type Both<T> = Record<Task,T>;
export type GraphDraft = {
  id:GraphCaseId; phase:Phase; values:Values; pinned:boolean;
  attempts:Both<Attempt|null>; hints:Both<boolean>; edits:Both<boolean>;
};
export type GraphBook = Partial<Record<GraphCaseId,GraphDraft>>;
export type GraphSession = {
  id:GraphCaseId;phase:Phase;values:Values;pinned:boolean;first:Verdict|null;checked:Verdict|null;
  firstBuild:Verdict|null;firstTransfer:Verdict|null;helped:boolean;edited:boolean;seen:Both<boolean>;firstHelped:boolean;
};
export type GraphAction = {type:'set';key:string;value:number} | {type:'pin'|'build'|'transfer'|'check'|'retry'|'hint'|'replay'|'explore'};
type Action = GraphAction|{type:'choose'};
const tasks = ['build','transfer'] as const;
const object=(o:unknown):o is Record<string,unknown>=>!!o&&typeof o==='object'&&!Array.isArray(o);
const pair=<T,>(v:T):Both<T>=>({build:v,transfer:v});
const taskOf=(phase:Phase):Task=>phase==='transfer'||phase==='transfer-result'?'transfer':'build';
const isResult=(p:Phase)=>p==='result'||p==='transfer-result';
const verdict=(id:GraphCaseId,task:Task,v:Values):Verdict=>graphVerdict(id,task,v)?'correct':'incorrect';
function blank(id:GraphCaseId):GraphDraft {
  return {id,phase:'explore',values:{...graphDefaults(id)},pinned:false,attempts:pair(null),hints:pair(false),edits:pair(false)};
}
function validValues(id:GraphCaseId,v:unknown):v is Values {
  if(!object(v))return false;
  const keys=Object.keys(graphDefaults(id));
  return Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k)&&typeof v[k]==='number'&&Number.isFinite(v[k])&&validGraphValue(id,k,v[k]))
    &&(id!=='stage-light'||Number(v.riseEnd)<=Number(v.brakeStart));
}
function validDraft(id:GraphCaseId,x:unknown):x is GraphDraft {
  if(!object(x)||x.id!==id||typeof x.pinned!=='boolean'||!validValues(id,x.values)||
    !['explore','build','result','transfer','transfer-result'].some(p=>p===x.phase)||
    !object(x.attempts)||!object(x.hints)||!object(x.edits))return false;
  const {attempts,hints,edits}=x;
  for(const t of tasks){
    const first=attempts[t];
    if(typeof hints[t]!=='boolean'||typeof edits[t]!=='boolean')return false;
    if(first!==null&&(!object(first)||!validValues(id,first.values)||typeof first.helped!=='boolean'||(first.helped&&!hints[t])))return false;
  }
  const task=taskOf(x.phase as Phase);
  if(isResult(x.phase as Phase)&&(!attempts[task]||!edits[task]))return false;
  if((task==='transfer'||attempts.transfer!==null)&&!attempts.build)return false;
  if(task==='transfer'&&!graphVerdict(id,'build',x.values))return false;
  return true;
}
export function parseGraphBook(raw:string|null):GraphBook {
  if(raw===null)return {};
  const obj:unknown=JSON.parse(raw);
  if(!object(obj)||obj.v!==1||!object(obj.book))throw Error('Unreadable graph workbench');
  const book:GraphBook={};
  for(const [k,s] of Object.entries(obj.book)){
    if(!isGraphId(k)||!validDraft(k,s))throw Error('Unrecognised graph draft');
    book[k]=s;
  }
  return book;
}
export function graphSession(s:GraphDraft):GraphSession {
  const task=taskOf(s.phase);
  const first=(t:Task)=>s.attempts[t]?verdict(s.id,t,s.attempts[t]!.values):null;
  return {id:s.id,phase:s.phase,values:s.values,pinned:s.pinned,first:first(task),firstBuild:first('build'),firstTransfer:first('transfer'),
    checked:isResult(s.phase)?verdict(s.id,task,s.values):null,edited:s.edits[task],helped:s.hints[task],firstHelped:s.attempts[task]?.helped??false,
    seen:{build:s.attempts.build!==null,transfer:s.attempts.transfer!==null}};
}
function editable(id:GraphCaseId,phase:Phase,key:string):boolean {
  if(phase==='explore')return ['cursor',id==='stage-light'?'peak':'sensor'].includes(key);
  if(taskOf(phase)==='build')return (id==='stage-light'?['riseEnd','brakeStart']:['start','end']).includes(key);
  return key===(id==='stage-light'?'mark':'length');
}
/** Each action is bound to the displayed case. A sibling tab cannot redirect it to its active case. */
export function stepGraph(book:GraphBook,id:GraphCaseId,action:Action):GraphBook {
  if(!isGraphId(id))return book;
  if(action.type==='choose')return book[id]?book:{...book,[id]:blank(id)};
  const s=book[id];if(!s)return book;
  const task=taskOf(s.phase);
  const put=(p:Partial<GraphDraft>):GraphBook=>({...book,[id]:{...s,...p}});
  switch(action.type){
    case 'pin':return s.phase==='explore'?put({pinned:!s.pinned}):book;
    case 'set':{
      const {key,value}=action;
      if(!editable(id,s.phase,key)||!validGraphValue(id,key,value)||Object.is(value,s.values[key]))return book;
      const values={...s.values,[key]:value};
      if(!validValues(id,values))return book;
      return s.phase==='explore'?put({values}):put({values,phase:task,edits:{...s.edits,[task]:true}});
    }
    case 'build':return s.phase==='explore'?put({phase:'build'}):book;
    case 'explore':return s.phase==='build'?put({phase:'explore'}):book;
    case 'hint':return s.phase===task&&!s.hints[task]?put({hints:{...s.hints,[task]:true}}):book;
    case 'check':{
      if(s.phase!==task||!s.edits[task])return book;
      const prior=s.attempts[task];
      return put({phase:task==='build'?'result':'transfer-result',attempts:prior?s.attempts:{...s.attempts,[task]:{values:{...s.values},helped:s.hints[task]}}});
    }
    case 'retry':return isResult(s.phase)?put({phase:task,edits:{...s.edits,[task]:false}}):book;
    case 'transfer':return s.phase==='result'&&graphVerdict(id,'build',s.values)?put({phase:'transfer'}):book;
    case 'replay':
      // Retain genuine initial constructions and any used hints, including after a replay.
      return isResult(s.phase)?put({...blank(id),attempts:s.attempts,hints:s.hints}):book;
  }
}
type Driver={getItem:(k:string)=>Promise<string|null>;setItem:(k:string,v:string)=>Promise<void>;removeItem:(k:string)=>Promise<void>};
type Lock=<T>(fn:()=>Promise<T>)=>Promise<T>;
type Snapshot={book:GraphBook;raw:string|null};
function bounded<T>(task:Promise<T>,limit:number):Promise<T>{
  return new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('Graph storage did not answer')),limit);
    task.then(value=>{clearTimeout(timer);ok(value)},error=>{clearTimeout(timer);no(error)});});
}
export function createGraphStore(io:Driver,lock:Lock,limit=1200){
  let epoch=0,stamp=0;
  async function read():Promise<Snapshot>{const raw=await bounded(io.getItem(GRAPH_KEY),limit);return {raw,book:parseGraphBook(raw)};}
  return {read,invalidateForReset:()=>{epoch++;},
    apply(expected:string|null,id:GraphCaseId,action:Action){
      let expired=false;const entered=epoch;
      return bounded(lock(async()=>{
        if(expired)throw Error('Expired graph action');
        const prior=await read();
        if(expired||entered!==epoch||prior.raw!==expected)return {ok:false,...prior};
        const book=stepGraph(prior.book,id,action);
        if(book===prior.book)return {ok:action.type==='choose'&&!!book[id],...prior};
        const raw=JSON.stringify({v:1,book,stamp:Date.now()+':'+(++stamp)+':'+Math.random()});
        await io.setItem(GRAPH_KEY,raw);
        if(expired||entered!==epoch){
          // Do not resurrect a reset draft, erase another tab's newer record, or
          // silently persist an edit we already reported as visit-only.
          if(await io.getItem(GRAPH_KEY)===raw){
            if(entered!==epoch||prior.raw===null)await io.removeItem(GRAPH_KEY);
            else await io.setItem(GRAPH_KEY,prior.raw);
          }
          return {ok:false,...await read()};
        }
        return {ok:true,raw,book};
      }),limit).finally(()=>{expired=true});
    },
  };
}
