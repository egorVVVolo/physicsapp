// This only appears after a real browser reload. There is no score or memory write until the learner ends the set.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CONTENT_MAX } from '@/lesson/Frame';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import type { RestoredPractice } from './tab-checkpoint';

export function RestorePractice({ saved, onContinue, onFinish, onLeave }: {
  saved: RestoredPractice; onContinue: () => void; onFinish: () => void; onLeave: () => void;
}) {
  const { palette: p, level }=useTheme();
  const insets=useSafeAreaInsets();
  const count=Object.keys(saved.result.outcomes).length;
  const complete=saved.index===saved.items.length;
  const total=saved.items.reduce((n,it)=>n+(it.screen.kind==='examCard'?it.screen.parts.length:1),0);
  const checked=`${count} of ${total} answers checked.`;
  const title=saved.updated?'Questions updated':saved.blocked?'Your written answer wasn’t kept':complete?'All answers checked':`Continue at question ${saved.index+1}?`;
  const body=saved.updated
    ? `${checked} A question changed while you were away. End this set to keep your checked results without re-marking them.`
    : saved.blocked
    ? count ? `You opened the mark point before refreshing. End with the ${count===1?'answer':'answers'} you already checked.` : 'You opened the mark point before refreshing. No answer was scored.'
    : complete ? 'See your result to finish the set.' : saved.partScores.length ? `${checked} The next part of the exam card is ready.` : checked;
  return <ScrollView style={{flex:1, backgroundColor:p.page}} contentContainerStyle={[s.outer,{paddingTop:insets.top+24,paddingBottom:insets.bottom+16}]}>
    <View style={s.column}>
      <Text accessibilityRole="header" style={[s.title,{color:p.ink}]}>{title}</Text>
      <Text style={[s.body,{color:p.muted}]}>{body}</Text>
      {!saved.blocked&&<View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.progress}>
        {Array.from({ length: total },(_,i)=><View key={i} style={[s.segment,{ backgroundColor: i<count?level(courseBlue).main:p.disabled }]} />)}
      </View>}
    </View>
    <View style={s.column}>
      <MainButton tone="level" color={courseBlue}
        label={saved.blocked ? count?'End set':'Back' : complete?'See result':'Continue practice'}
        onPress={saved.blocked ? count?onFinish:onLeave : complete?onFinish:onContinue} />
      {!saved.blocked&&!complete&&<Pressable accessibilityRole="button" onPress={onFinish} style={s.secondary}>
        <Text style={[s.secondaryText,{color:p.ink}]}>End set</Text>
      </Pressable>}
    </View>
  </ScrollView>;
}
const s=StyleSheet.create({
  outer:{flexGrow:1,paddingHorizontal:20,justifyContent:'space-between',gap:32},
  column:{width:'100%',maxWidth:CONTENT_MAX,alignSelf:'center',gap:12},
  title:{fontFamily:font.display,fontSize:28,lineHeight:34},
  body:{fontFamily:font.bodyMedium,fontSize:17,lineHeight:24},
  progress:{flexDirection:'row',gap:4},
  segment:{height:6,flex:1,borderRadius:3},
  secondary:{alignItems:'center',justifyContent:'center',minHeight:48},
  secondaryText:{fontFamily:font.displaySemi,fontSize:17},
});
