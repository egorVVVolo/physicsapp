import { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { CASEBOOK, type CaseId } from '@/fieldwork/cases';
import { FieldCasebook, FieldHeader, Investigation } from '@/fieldwork/FieldworkView';
import { useFieldwork, useFieldworkLesson } from '@/fieldwork/useFieldwork';
import { usePracticeEscape } from '@/practice/usePracticeEscape';

export default function FieldworkRoute(){
  const {palette:p}=useTheme(),safe=useSafeAreaInsets(),work=useFieldwork();
  const [id,setId]=useState<CaseId|null>(null);
  const c=id&&work.session?.id===id?work.session:null, lesson=useFieldworkLesson(c?.id);
  const back=useCallback(()=>{
    if(id){setId(null);return;}
    if(router.canGoBack()) router.back(); else router.replace('/revise');
  },[id]);
  usePracticeEscape(back);
  return <View style={{flex:1,minHeight:0,backgroundColor:p.page,paddingTop:safe.top,paddingBottom:safe.bottom}}>
    <FieldHeader label={c?CASEBOOK[c.id].title:'Fieldwork'} back={c?'Back to cases':'Back to Practice'} onBack={back}/>
    {work.status==='loading'?<View style={{flex:1,gap:12,alignItems:'center',justifyContent:'center'}}><ActivityIndicator color={p.select}/><Text style={{color:p.ink}}>Opening fieldwork…</Text></View>
      :c?<Investigation key={c.id+':'+c.phase} session={c} apply={work.apply} busy={work.busy} lesson={lesson} temporary={work.status==='unavailable'} onCases={()=>setId(null)}/>
      :<FieldCasebook visited={k=>!!work.book[k]} busy={work.busy} unavailable={work.status==='unavailable'} onChoose={caseId=>{void work.apply({type:'choose',id:caseId}).then(ok=>{if(ok)setId(caseId);});}}/>}
  </View>;
}
