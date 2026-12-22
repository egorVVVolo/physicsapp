import {useCallback,useEffect,useRef,useState} from 'react';
import {Platform} from 'react-native';
import {useFocusEffect} from 'expo-router';
type Status='loading'|'ready'|'unavailable';
type Snapshot<I extends string,D>={book:Partial<Record<I,D>>;raw:string|null};
export function useOptionalWorkbench<I extends string,D,A extends {type:string},S>(
  scope:I|null,key:string,
  store:{read:()=>Promise<Snapshot<I,D>>;apply:(expected:string|null,id:I,action:A|{type:'choose'})=>Promise<Snapshot<I,D>&{ok:boolean}>},
  step:(book:Partial<Record<I,D>>,id:I,action:A|{type:'choose'})=>Partial<Record<I,D>>,
  project:(draft:D)=>S,
){
  const [snapshot,setSnapshot]=useState<Snapshot<I,D>>({book:{},raw:null}), [status,setStatus]=useState<Status>('loading'),[busy,setBusy]=useState(false);
  const current=useRef(snapshot),mode=useRef(status),pending=useRef(false),dirty=useRef(false),serial=useRef(0),live=useRef(true);
  const update=useCallback((s:Snapshot<I,D>,next:Status)=>{if(!live.current)return;current.current=s;mode.current=next;setSnapshot(s);setStatus(next);},[]);
  const refresh=useCallback(async()=>{
    if(mode.current==='unavailable')return;
    if(pending.current){dirty.current=true;return;}
    const seq=++serial.current;
    try{const s=await store.read();if(seq===serial.current)update(s,'ready');}
    catch{if(seq===serial.current)update(current.current,'unavailable');}
  },[store,update]);
  useEffect(()=>{live.current=true;return()=>{live.current=false;serial.current++;};},[]);
  useFocusEffect(useCallback(()=>{void refresh();
    if(Platform.OS!=='web'||typeof window==='undefined')return;
    const storage=(e:StorageEvent)=>{if(e.key===key||e.key===null)void refresh();};
    window.addEventListener('storage',storage);return()=>window.removeEventListener('storage',storage);
  },[refresh,key]));
  const run=useCallback(async(id:I,action:A|{type:'choose'})=>{
    const seen=current.current;
    if(!live.current||pending.current||mode.current==='loading'||seen!==snapshot)return false;
    pending.current=true;++serial.current;setBusy(true);
    function volatile(){
      const book=step(seen.book,id,action);
      update({book,raw:seen.raw},'unavailable');return book!==seen.book||(action.type==='choose'&&!!book[id]);
    }
    try{
      if(mode.current==='unavailable')return volatile();
      const out=await store.apply(seen.raw,id,action);update(out,'ready');return out.ok;
    }catch{return volatile();}
    finally{pending.current=false;if(live.current){setBusy(false);if(dirty.current){dirty.current=false;void refresh();}}}
  },[snapshot,update,refresh,step,store]);
  const choose=(id:I)=>run(id,{type:'choose'});
  const apply=(a:A)=>scope?run(scope,a):Promise.resolve(false);
  const draft=scope?snapshot.book[scope]:undefined;
  return {status,busy,book:snapshot.book,session:draft?project(draft):null,choose,apply};
}
