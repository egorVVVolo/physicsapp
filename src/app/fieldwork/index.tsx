import { useCallback, useRef } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { CASEBOOK } from '@/fieldwork/cases';
import { FieldCasebook, FieldHeader, graphTitle, claimTitle, Investigation } from '@/fieldwork/FieldworkView';
import { ClaimInvestigation } from '@/fieldwork/ClaimInvestigation';
import { isClaimId } from '@/fieldwork/claimState';
import { useClaimWorkbench } from '@/fieldwork/useClaimWorkbench';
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
  const claimId=isClaimId(requested)?requested:null;
  const work=useFieldwork(id),graph=useGraphWorkbench(graphId),claims=useClaimWorkbench(claimId);
  type Shelf=''|'graphs'|'claims';
  const shelf:Shelf=id?'':claimId?'claims':graphId?'graphs':params.shelf==='claims'?'claims':params.shelf==='graphs'?'graphs':'';
  // A slow device save may finish after the learner exits or selects another shelf.
  // Never send that stale callback to a screen they have already left.
  const navigation=useRef(0);
  useFocusEffect(useCallback(()=>()=>{++navigation.current;},[]));
  function enter(caseId:string,to:Shelf,out:Promise<boolean>){
    const token=++navigation.current;
    void out.then(ok=>{if(ok&&token===navigation.current)router.setParams({case:caseId,returnCase:'',shelf:to});});
  }
  // A URL may reopen an existing workbench, but it never creates one.
  const cases=useCallback(()=>{++navigation.current;router.setParams({case:'',returnCase:'',shelf});},[shelf]);
  const c=id&&work.session?.id===id?work.session:null, lesson=useFieldworkLesson(c?.id);
  const g=graph.session,h=claims.session,current=shelf==='claims'?claims:shelf==='graphs'?graph:work;
  const back=useCallback(()=>{
    ++navigation.current;
    if(c||g||h){cases();return;}
    if(router.canGoBack()) router.back(); else router.replace('/revise');
  },[c,g,h,cases]);
  usePracticeEscape(back);
  return <View style={{flex:1,minHeight:0,backgroundColor:p.page,paddingTop:safe.top,paddingBottom:safe.bottom}}>
    <FieldHeader label={c?CASEBOOK[c.id].title:g?graphTitle(g.id):h?claimTitle(h.id):'Fieldwork'} back={c||g||h?'Back to cases':'Back to Practice'} onBack={back}/>
    {current.status==='unavailable'&&(c||g||h)&&<Text accessibilityLiveRegion="polite" accessibilityLabel="This visit only. Device saving is unavailable." style={{color:p.muted,paddingHorizontal:16,paddingVertical:g||h?1:4,fontSize:15}}>{g||h?'This visit only':'This visit only · device saving unavailable.'}</Text>}
    {current.status==='loading'?<View style={{flex:1,gap:12,alignItems:'center',justifyContent:'center'}}><ActivityIndicator color={p.select}/><Text style={{color:p.ink}}>Opening fieldwork…</Text></View>
      :h?<ClaimInvestigation key={h.id} session={h} apply={claims.apply} busy={claims.busy} temporary={claims.status==='unavailable'} onCases={cases}/>
      :g?<GraphInvestigation key={g.id} session={g} apply={graph.apply} busy={graph.busy} temporary={graph.status==='unavailable'} onCases={cases}/>
      :c?<Investigation key={c.id+':'+c.phase} session={c} apply={work.apply} busy={work.busy} lesson={lesson} temporary={work.status==='unavailable'} onCases={cases}/>
      :<FieldCasebook visited={k=>!!work.book[k]} busy={current.busy} unavailable={current.status==='unavailable'} shelf={shelf}
        onShelf={show=>{++navigation.current;router.setParams({case:'',returnCase:'',shelf:show});}}
        visitedGraph={k=>!!graph.book[k]} onGraph={k=>enter(k,'graphs',graph.choose(k))}
        visitedClaim={k=>!!claims.book[k]} onClaim={k=>enter(k,'claims',claims.choose(k))}
        onChoose={k=>enter(k,'',work.apply({type:'choose',id:k}))}/>}
  </View>;
}
