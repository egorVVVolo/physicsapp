import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { router,useFocusEffect } from 'expo-router';
import { fieldworkStore,inspectFieldworkLesson } from '@/session/storage';
import { blankFieldwork,FIELDWORK_KEY,stepFieldwork,viewedFieldworkId,type FieldworkAction,type FieldworkId,type FieldworkPacket } from './state';
import type { FieldLessonKind } from './lesson';
type Status='loading'|'ready'|'unavailable';
type Snapshot={raw:string|null;packet:FieldworkPacket};
const empty=():Snapshot=>({raw:null,packet:blankFieldwork()});

/** After storage fails, only this mount's volatile practice is allowed. No retry
 * silently merges that attempt into an old packet or invents a disk receipt. */
export function useFieldwork(routeCase?:FieldworkId|null){
  const [snapshot,setSnapshot]=useState<Snapshot>(empty);
  const [status,setStatus]=useState<Status>('loading');
  const [busy,setBusy]=useState(false);
  const selected=useRef<FieldworkId|null>(null);
  const current=useRef(snapshot),mode=useRef<Status>('loading'),pending=useRef(false),serial=useRef(0),live=useRef(true);
  const update=useCallback((value:Snapshot,next:Status)=>{if(!live.current)return;current.current=value;mode.current=next;setSnapshot(value);setStatus(next);},[]);
  const refresh=useCallback(async()=>{
    if(mode.current==='unavailable'||pending.current)return;
    const turn=++serial.current;
    try{const value=await fieldworkStore.read();if(serial.current===turn)update(value,'ready');}
    catch{if(serial.current===turn)update(current.current,'unavailable');}
  },[update]);
  useEffect(()=>{live.current=true;return()=>{live.current=false;serial.current++;};},[]);
  useFocusEffect(useCallback(()=>{void refresh();
    if(Platform.OS!=='web'||typeof window==='undefined')return;
    const changed=(ev:StorageEvent)=>{if(ev.key===null||ev.key===FIELDWORK_KEY)void refresh();};
    window.addEventListener('storage',changed);return()=>window.removeEventListener('storage',changed);
  },[refresh]));
  const apply=useCallback(async(action:FieldworkAction):Promise<boolean>=>{
    if(pending.current||mode.current==='loading')return false;
    const seen=current.current;
    if(seen!==snapshot) return false;
    const scope=viewedFieldworkId(seen.packet,routeCase,selected.current);
    if(action.type!=='choose'&&!scope)return false;
    pending.current=true;++serial.current;setBusy(true);
    function volatile(){const base=scope&&seen.packet.book[scope]?{...seen.packet,active:scope}:seen.packet;const packet=stepFieldwork(base,action);if(action.type==='choose')selected.current=action.id;update({raw:seen.raw,packet},'unavailable');return packet!==base||action.type==='choose';}
    try{
      if(mode.current==='unavailable')return volatile();
      const result=await fieldworkStore.apply(seen.raw,action,scope);if(result.ok&&action.type==='choose')selected.current=action.id;update(result,'ready');return result.ok;
    }catch{return volatile();}
    finally{pending.current=false;if(live.current)setBusy(false);}
  },[routeCase,snapshot,update]);
  const {book}=snapshot.packet;const active=viewedFieldworkId(snapshot.packet,routeCase,selected.current);
  return {status,busy,book,session:active?book[active]??null:null,refresh,apply};
}
type CourseSnapshot=Awaited<ReturnType<typeof inspectFieldworkLesson>>;
export function useFieldworkLesson(id:FieldworkId|undefined|null){
  const [kind,setKind]=useState<FieldLessonKind|'loading'>('loading');
  const last=useRef<CourseSnapshot|null>(null),token=useRef(0),opening=useRef(false),caseId=useRef(id);
  caseId.current=id;
  const refresh=useCallback(async()=>{
    const n=++token.current;last.current=null;setKind(id?'loading':'unavailable');if(!id)return;
    try{const snapshot=await inspectFieldworkLesson(id);if(token.current===n&&caseId.current===id){last.current=snapshot;setKind(snapshot.kind);}}
    catch{if(token.current===n&&caseId.current===id)setKind('unavailable');}
  },[id]);
  useFocusEffect(useCallback(()=>{opening.current=false;void refresh();return()=>{++token.current;};},[refresh]));
  const open=useCallback(async()=>{
    const expected=last.current;
    if(!id||!expected||opening.current)return false;
    opening.current=true;
    try{
      const latest=await inspectFieldworkLesson(id);
      if(caseId.current!==id)return false;
      if(expected.receipt!==latest.receipt){last.current=latest;setKind(latest.kind);return false;}
      if(latest.kind==='finished')router.push({pathname:'/fieldwork-result',params:{caseId:id}});
      else router.push({pathname:'/lesson/[id]',params:{id:latest.lesson.id,from:'fieldwork',caseId:id,expect:latest.kind}});
      return true;
    }catch{if(caseId.current===id){last.current=null;setKind('unavailable');}return false;}
    finally{opening.current=false;}
  },[id]);
  return {kind,open,refresh};
}
