import { useCallback } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { CASEBOOK } from '@/fieldwork/cases';
import { FieldCasebook, FieldHeader, graphTitle, Investigation } from '@/fieldwork/FieldworkView';
import { GraphInvestigation } from '@/fieldwork/GraphInvestigation';
import { isGraphId } from '@/fieldwork/graphState';
import { useGraphWorkbench } from '@/fieldwork/useGraphWorkbench';
import { useFieldwork, useFieldworkLesson } from '@/fieldwork/useFieldwork';
import { usePracticeEscape } from '@/practice/usePracticeEscape';

export default function FieldworkRoute(){
  const {palette:p}=useTheme(),safe=useSafeAreaInsets();
  const params=useLocalSearchParams<{case?:string;returnCase?:string;shelf?:string}>();
  const requested=params.case||params.returnCase;
  const id=requested==='two-clocks'||requested==='turning-point'?requested:null;
  const graphId=isGraphId(requested)?requested:null;
  const work=useFieldwork(id),graph=useGraphWorkbench(graphId);
  const graphs=!!graphId||params.shelf==='graphs';
  // A URL may reopen an existing workbench, but it never creates one.
  const cases=useCallback(()=>router.setParams({case:'',returnCase:'',shelf:graphs?'graphs':''}),[graphs]);
  const c=id&&work.session?.id===id?work.session:null, lesson=useFieldworkLesson(c?.id);
  const g=graph.session, current=graphs?graph:work;
  const back=useCallback(()=>{
    if(c||g){cases();return;}
    if(router.canGoBack()) router.back(); else router.replace('/revise');
  },[c,g,cases]);
  usePracticeEscape(back);
  return <View style={{flex:1,minHeight:0,backgroundColor:p.page,paddingTop:safe.top,paddingBottom:safe.bottom}}>
    <FieldHeader label={c?CASEBOOK[c.id].title:g?graphTitle(g.id):'Fieldwork'} back={c||g?'Back to cases':'Back to Practice'} onBack={back}/>
    {current.status==='unavailable'&&(c||g)&&<Text accessibilityLiveRegion="polite" style={{color:p.muted,paddingHorizontal:16,paddingVertical:4,fontSize:15}}>This visit only · device saving unavailable.</Text>}
    {current.status==='loading'?<View style={{flex:1,gap:12,alignItems:'center',justifyContent:'center'}}><ActivityIndicator color={p.select}/><Text style={{color:p.ink}}>Opening fieldwork…</Text></View>
      :g?<GraphInvestigation key={g.id} session={g} apply={graph.apply} busy={graph.busy} temporary={graph.status==='unavailable'} onCases={cases}/>
      :c?<Investigation key={c.id+':'+c.phase} session={c} apply={work.apply} busy={work.busy} lesson={lesson} temporary={work.status==='unavailable'} onCases={cases}/>
      :<FieldCasebook visited={k=>!!work.book[k]} busy={current.busy} unavailable={current.status==='unavailable'} graphs={graphs}
        onShelf={show=>router.setParams({case:'',returnCase:'',shelf:show?'graphs':''})}
        visitedGraph={k=>!!graph.book[k]} onGraph={k=>{void graph.choose(k).then(ok=>{if(ok)router.setParams({case:k,returnCase:'',shelf:'graphs'});});}}
        onChoose={caseId=>{void work.apply({type:'choose',id:caseId}).then(ok=>{if(ok)router.setParams({case:caseId,returnCase:'',shelf:''});});}}/>}
  </View>;
}
