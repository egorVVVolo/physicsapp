import {useCallback,useState} from 'react';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router,useFocusEffect,useLocalSearchParams} from 'expo-router';
import {Frame} from '@/lesson/Frame';
import {Title,Body} from '@/lesson/text';
import {MainButton} from '@/ui/parts';
import {useTheme} from '@/theme/ThemeContext';
import {inspectFieldworkLesson} from '@/session/storage';
import {lastCheckScore} from '@/me/lessonEvidence';
import type {FieldworkId} from '@/fieldwork/state';
type Summary={title:string;body:string};
// Deliberately read-only: opening a previous result cannot re-enter a graded lesson.
export default function FieldworkResult(){
  const {caseId}=useLocalSearchParams<{caseId?:string}>();
  const {palette}=useTheme();
  const [result,setResult]=useState<Summary|null>(null);
  useFocusEffect(useCallback(()=>{let active=true;setResult(null);
    const unavailable={title:'Result unavailable',body:'Your saved lesson has not been changed.'};
    if(caseId!=='two-clocks'&&caseId!=='turning-point'){setResult(unavailable);return;}
    inspectFieldworkLesson(caseId as FieldworkId).then(s=>{
      if(!active)return;
      if(s.kind!=='finished'){setResult(unavailable);return;}
      const score=lastCheckScore(s.lesson,s.run);
      setResult({title:s.lesson.title,body:score ? `Saved skill check: ${score.earned} of ${score.available} marks.` : 'Your course records this lesson as complete. No verified skill-check score is available.'});
    }).catch(()=>{if(active)setResult(unavailable);});
    return()=>{active=false;};
  },[caseId]));
  const back=()=>router.canGoBack()?router.back():router.replace(caseId==='two-clocks'||caseId==='turning-point'?{pathname:'/fieldwork',params:{returnCase:caseId}}:'/fieldwork');
  return <SafeAreaView style={{flex:1,backgroundColor:palette.page}}><Frame center footer={<MainButton label="Back to Fieldwork" onPress={back}/>}>
    <Title>{result?.title??'Loading your course result…'}</Title>{result&&<Body>{result.body}</Body>}
  </Frame></SafeAreaView>;
}
