// Compare-and-swap storage for ungraded per-device workbenches. No course keys or writes.
export type OptionalDriver={getItem:(k:string)=>Promise<string|null>;setItem:(k:string,v:string)=>Promise<void>;removeItem:(k:string)=>Promise<void>};
export type OptionalLock=<T>(fn:()=>Promise<T>)=>Promise<T>;

function bounded<T>(task:Promise<T>,limit:number):Promise<T>{
  return new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('Practice storage did not answer')),limit);
    task.then(value=>{clearTimeout(timer);ok(value)},error=>{clearTimeout(timer);no(error)});});
}
export function createOptionalBookStore<Id extends string, Draft, Act extends {type:string}>(
  io:OptionalDriver,lock:OptionalLock,key:string,parse:(raw:string|null)=>Partial<Record<Id,Draft>>,
  step:(book:Partial<Record<Id,Draft>>,id:Id,action:Act)=>Partial<Record<Id,Draft>>,limit=1200
){
  type Snapshot={book:Partial<Record<Id,Draft>>;raw:string|null};
  let epoch=0,stamp=0;
  async function read():Promise<Snapshot>{const raw=await bounded(io.getItem(key),limit);return {raw,book:parse(raw)};}
  return {read,invalidateForReset:()=>{epoch++;},
    apply(expected:string|null,id:Id,action:Act){
      let expired=false;const entered=epoch;
      return bounded(lock(async()=>{
        if(expired)throw Error('Expired practice action');
        const prior=await read();
        if(expired||entered!==epoch||prior.raw!==expected)return {ok:false,...prior};
        const book=step(prior.book,id,action);
        if(book===prior.book)return {ok:action.type==='choose'&&!!book[id],...prior};
        const raw=JSON.stringify({v:1,book,stamp:Date.now()+':'+(++stamp)+':'+Math.random()});
        await io.setItem(key,raw);
        if(expired||entered!==epoch){
          // Do not resurrect a reset draft, erase another tab's newer record, or
          // silently persist an edit we already reported as visit-only.
          if(await io.getItem(key)===raw){
            if(entered!==epoch||prior.raw===null)await io.removeItem(key);
            else await io.setItem(key,prior.raw);
          }
          return {ok:false,...await read()};
        }
        return {ok:true,raw,book};
      }),limit).finally(()=>{expired=true});
    },
  };
}
