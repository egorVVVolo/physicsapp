import { useCallback } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { CASEBOOK } from '@/fieldwork/cases';
import { FieldCasebook, FieldHeader, Investigation } from '@/fieldwork/FieldworkView';
import { useFieldwork, useFieldworkLesson } from '@/fieldwork/useFieldwork';
import { usePracticeEscape } from '@/practice/usePracticeEscape';

export default function FieldworkRoute(){
  const {palette:p}=useTheme(),safe=useSafeAreaInsets();
  const params=useLocalSearchParams<{case?:string;returnCase?:string}>();
  const requested=params.case||params.returnCase;
  const id=requested==='two-clocks'||requested==='turning-point'?requested:null;
  const work=useFieldwork(id);
  // Only an already-selected, validated record may restore from a URL. An
  // unknown or stale link opens the case list, never initiates a lesson or writes.
  const cases=useCallback(()=>router.setParams({case:'',returnCase:''}),[]);
  const c=id&&work.session?.id===id?work.session:null, lesson=useFieldworkLesson(c?.id);
  const back=useCallback(()=>{
    if(id){cases();return;}
    if(router.canGoBack()) router.back(); else router.replace('/revise');
  },[id,cases]);
  usePracticeEscape(back);
  return <View style={{flex:1,minHeight:0,backgroundColor:p.page,paddingTop:safe.top,paddingBottom:safe.bottom}}>
    <FieldHeader label={c?CASEBOOK[c.id].title:'Fieldwork'} back={c?'Back to cases':'Back to Practice'} onBack={back}/>
    {work.status==='unavailable'&&c&&<Text accessibilityLiveRegion="polite" style={{color:p.muted,paddingHorizontal:16,paddingVertical:4,fontSize:15}}>This visit only · device saving unavailable.</Text>}
    {work.status==='loading'?<View style={{flex:1,gap:12,alignItems:'center',justifyContent:'center'}}><ActivityIndicator color={p.select}/><Text style={{color:p.ink}}>Opening fieldwork…</Text></View>
      :c?<Investigation key={c.id+':'+c.phase} session={c} apply={work.apply} busy={work.busy} lesson={lesson} temporary={work.status==='unavailable'} onCases={cases}/>
      :<FieldCasebook visited={k=>!!work.book[k]} busy={work.busy} unavailable={work.status==='unavailable'} onChoose={caseId=>{void work.apply({type:'choose',id:caseId}).then(ok=>{if(ok)router.setParams({case:caseId,returnCase:''});});}}/>}
  </View>;
}
