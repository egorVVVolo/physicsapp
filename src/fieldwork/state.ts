// Device-only, ungraded practice. Unit-local content IDs, not course question IDs.
export type FieldworkId = 'two-clocks' | 'turning-point';
export type FieldworkPick = 0 | 1 | 2;
type Phase = 'prediction' | 'instrument' | 'transfer' | 'result' | 'coach' | 'coach-result';
export type FieldworkSession = {
  v: 1; id: FieldworkId; phase: Phase; prediction: FieldworkPick | null; setting: 0 | 1; lens: 0|1; compared: boolean;
  transfer: FieldworkPick | null; firstTransfer: FieldworkPick | null; coach: FieldworkPick | null; firstCoach: FieldworkPick | null;
};
export type FieldworkBook = Partial<Record<FieldworkId, FieldworkSession>>;
export type FieldworkPacket = { v: 1; active: FieldworkId | null; book: FieldworkBook };
export type FieldworkAction = {type:'choose';id:FieldworkId} | {type:'pick';pick:FieldworkPick} | {type:'setting'|'lens';value:0|1}
  | {type:'check'|'transfer'|'retry'|'coach'|'back-to-result'|'replay'};
export const FIELDWORK_KEY = 'fieldwork/casebook/v1';
const isId = (v:unknown): v is FieldworkId => v === 'two-clocks' || v === 'turning-point';
const pick = (v:unknown): v is FieldworkPick => v === 0 || v === 1 || v === 2;
const validPick = (v:unknown) => v === null || pick(v);
export const blankFieldwork = (): FieldworkPacket => ({v:1,active:null,book:{}});
const blank = (id:FieldworkId): FieldworkSession => ({
  v:1,id,phase:'prediction',prediction:null,setting:0,lens:0,compared:false,transfer:null,firstTransfer:null,coach:null,firstCoach:null,
});
function validCase(id:FieldworkId, data:unknown): data is FieldworkSession {
  if (!data || typeof data !== 'object') return false;
  const s = data as Partial<FieldworkSession>;
  if(s.id!==id || s.v!==1 || ![s.prediction,s.transfer,s.firstTransfer,s.coach,s.firstCoach].every(validPick)
    || (s.setting!==0 && s.setting!==1) || !(['prediction','instrument','transfer','result','coach','coach-result'] as const).some(p=>s.phase===p)) return false;
  if((s.lens!==0 && s.lens!==1) || typeof s.compared!=='boolean' || (s.setting===1 && !s.compared) || (s.phase==='prediction' && (s.setting!==0||s.lens!==0||s.compared)) || (s.firstCoach!==null && s.firstTransfer===null) || (s.phase==='transfer' && s.coach!==null)) return false;
  if(s.phase!=='prediction' && !pick(s.prediction)) return false;
  if((s.phase==='prediction' || s.phase==='instrument') && (s.transfer!==null || s.coach!==null)) return false;
  if((s.phase==='result' || s.phase==='coach' || s.phase==='coach-result') && (!pick(s.firstTransfer) || !pick(s.transfer))) return false;
  if(s.phase==='coach-result' && (!pick(s.firstCoach) || !pick(s.coach))) return false;
  return true;
}
/** Only absent data means a new casebook. Never "repair" an unreadable record by replacing it. */
export function parseFieldwork(raw:string|null):FieldworkPacket {
  if(raw===null) return blankFieldwork();
  const p:unknown=JSON.parse(raw);
  if(!p || typeof p!=='object' || !('v' in p) || p.v!==1 || !('active' in p) || !('book' in p) || !p.book || typeof p.book!=='object' || Array.isArray(p.book)) throw Error('Unreadable Fieldwork');
  const book:FieldworkBook={};
  for(const [id,value] of Object.entries(p.book)){
    const entry=value && typeof value==='object' && !('lens' in value)?{...value,lens:0}:value;
    if(!isId(id) || !validCase(id,entry)) throw Error('Unknown Fieldwork case or revision');
    book[id]=entry;
  }
  if(!(p.active===null || (isId(p.active)&&book[p.active]))) throw Error('Unknown Fieldwork selection');
  return {v:1,active:p.active as FieldworkId|null,book};
}
/** Deep links may select an existing case without mutating the device. Never fall
 * through to a sibling case for a missing/malformed requested record. */
export function viewedFieldworkId(p:FieldworkPacket,route:FieldworkId|null|undefined,selected:FieldworkId|null){
  if(route)return p.book[route]?route:null;
  return selected&&p.book[selected]?selected:p.active;
}
export function stepFieldwork(p:FieldworkPacket,a:FieldworkAction):FieldworkPacket {
  if(a.type==='choose'){
    if(!isId(a.id)) return p;
    return p.active===a.id ? p : {v:1,active:a.id,book:{...p.book,[a.id]:p.book[a.id]??blank(a.id)}};
  }
  const s=p.active && p.book[p.active]; if(!s) return p;
  const change=(patch:Partial<FieldworkSession>):FieldworkPacket=>({...p,book:{...p.book,[s.id]:{...s,...patch}}});
  if(a.type==='pick' && pick(a.pick) && (s.phase==='prediction'||s.phase==='transfer'||s.phase==='coach')) return change({[s.phase]:a.pick});
  if(a.type==='check'){
    if(s.phase==='prediction' && pick(s.prediction)) return change({phase:'instrument'});
    if(s.phase==='transfer' && pick(s.transfer)) return change({phase:'result',firstTransfer:s.firstTransfer??s.transfer});
    if(s.phase==='coach' && pick(s.coach)) return change({phase:'coach-result',firstCoach:s.firstCoach??s.coach});
  }
  if(a.type==='lens' && (a.value===0||a.value===1) && s.phase==='instrument') return change({lens:a.value});
  if(a.type==='setting' && (a.value===0||a.value===1) && s.phase==='instrument') return change({setting:a.value,compared:s.compared||a.value!==s.setting});
  if(a.type==='transfer' && s.phase==='instrument') return change({phase:'transfer'});
  if(a.type==='retry' && s.phase==='result') return change({phase:'transfer',transfer:null,coach:null});
  if(a.type==='retry' && s.phase==='coach-result') return change({phase:'coach',coach:null});
  if(a.type==='coach' && s.phase==='result') return change({phase:'coach'});
  if(a.type==='back-to-result' && (s.phase==='coach'||s.phase==='coach-result')) return change({phase:'result'});
  // The learner can repeat the case, but an exposed answer never becomes a new first attempt.
  if(a.type==='replay' && (s.phase==='result'||s.phase==='coach-result')) return change({...blank(s.id),firstTransfer:s.firstTransfer,firstCoach:s.firstCoach});
  return p;
}
type Driver = {getItem:(key:string)=>Promise<string|null>;setItem:(key:string,value:string)=>Promise<void>;removeItem?:(key:string)=>Promise<void>};
type Lock = <T>(fn:()=>Promise<T>)=>Promise<T>;
type Snapshot = {raw:string|null;packet:FieldworkPacket};
function deadline<T>(task:Promise<T>,ms:number):Promise<T>{
  return new Promise<T>((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Fieldwork storage did not answer')),ms);
    task.then(value=>{clearTimeout(timer);resolve(value);},err=>{clearTimeout(timer);reject(err);});
  });
}
export function createFieldworkStore(io:Driver,lock:Lock,limitMs=1200) {
  let epoch=0,sequence=0;
  async function read():Promise<Snapshot>{const raw=await deadline(io.getItem(FIELDWORK_KEY),limitMs);return {raw,packet:parseFieldwork(raw)};}
  return {read,invalidateForReset:()=>{epoch++;}, apply:(expected:string|null,action:FieldworkAction,scope?:FieldworkId|null)=>{const began=epoch;let timedOut=false;return deadline(lock(async()=>{
    if(timedOut)throw Error('Expired Fieldwork action');
    const now=await read();
    if(timedOut || began!==epoch || now.raw!==expected) return {ok:false,...now};
    const scoped=action.type!=='choose'&&scope&&now.packet.book[scope]?{...now.packet,active:scope}:now.packet;
    if(action.type!=='choose'&&scope&&!now.packet.book[scope])return {ok:false,...now};
    const packet=stepFieldwork(scoped,action);
    if(packet===scoped) return {ok:action.type==='choose',...now};
    // A fresh revision distinguishes an old delayed write from a newer identical selection.
    const raw=JSON.stringify({...packet,stamp:Date.now()+':'+(++sequence)+':'+Math.random()});
    await io.setItem(FIELDWORK_KEY,raw);
    if(began!==epoch){
      if(io.removeItem && await io.getItem(FIELDWORK_KEY)===raw) await io.removeItem(FIELDWORK_KEY);
      return {ok:false,...await read()};
    }
    return {ok:true,raw,packet};
  }),limitMs).finally(()=>{timedOut=true;});}};
}
