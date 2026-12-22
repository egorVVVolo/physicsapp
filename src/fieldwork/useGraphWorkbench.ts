import {useCallback,useEffect,useRef,useState} from 'react';
import {Platform} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {graphWorkbenchStore} from '@/session/storage';
import {GRAPH_KEY,graphSession,stepGraph,type GraphAction,type GraphBook} from './graphState';
import type {GraphCaseId} from './graphModel';
type Status='loading'|'ready'|'unavailable';
type Snapshot={book:GraphBook;raw:string|null};
export function useGraphWorkbench(scope:GraphCaseId|null){
  const [snapshot,setSnapshot]=useState<Snapshot>({book:{},raw:null}), [status,setStatus]=useState<Status>('loading'),[busy,setBusy]=useState(false);
  const current=useRef(snapshot),mode=useRef(status),pending=useRef(false),dirty=useRef(false),serial=useRef(0),live=useRef(true);
  const update=useCallback((s:Snapshot,next:Status)=>{if(!live.current)return;current.current=s;mode.current=next;setSnapshot(s);setStatus(next);},[]);
  const refresh=useCallback(async()=>{
    if(mode.current==='unavailable')return;
    if(pending.current){dirty.current=true;return;}
    const seq=++serial.current;
    try{const s=await graphWorkbenchStore.read();if(seq===serial.current)update(s,'ready');}
    catch{if(seq===serial.current)update(current.current,'unavailable');}
  },[update]);
  useEffect(()=>{live.current=true;return()=>{live.current=false;serial.current++;};},[]);
  useFocusEffect(useCallback(()=>{void refresh();
    if(Platform.OS!=='web'||typeof window==='undefined')return;
    const storage=(e:StorageEvent)=>{if(e.key===GRAPH_KEY||e.key===null)void refresh();};
    window.addEventListener('storage',storage);return()=>window.removeEventListener('storage',storage);
  },[refresh]));
  const run=useCallback(async(id:GraphCaseId,action:GraphAction|{type:'choose'})=>{
    const seen=current.current;
    if(!live.current||pending.current||mode.current==='loading'||seen!==snapshot)return false;
    pending.current=true;++serial.current;setBusy(true);
    function volatile(){
      const book=stepGraph(seen.book,id,action);
      update({book,raw:seen.raw},'unavailable');return book!==seen.book||(action.type==='choose'&&!!book[id]);
    }
    try{
      if(mode.current==='unavailable')return volatile();
      const out=await graphWorkbenchStore.apply(seen.raw,id,action);update(out,'ready');return out.ok;
    }catch{return volatile();}
    finally{pending.current=false;if(live.current){setBusy(false);if(dirty.current){dirty.current=false;void refresh();}}}
  },[snapshot,update,refresh]);
  const choose=(id:GraphCaseId)=>run(id,{type:'choose'});
  const apply=(a:GraphAction)=>scope?run(scope,a):Promise.resolve(false);
  const draft=scope?snapshot.book[scope]:undefined;
  return {status,busy,book:snapshot.book,session:draft?graphSession(draft):null,choose,apply};
}
