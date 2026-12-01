import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { motionRefs } from '@/content/motion/outline';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';

export default function MotionRoute() {
  const { palette: p } = useTheme();
  const { finished, started } = useCourseState();
  const next = motionRefs.find(r => !finished.has(r.id));
  const open = (id: string) => router.push(`/lesson/${id}`);
  return <SafeAreaView style={{flex:1, backgroundColor:p.page}}><ScrollView contentContainerStyle={{padding:20}}>
    <View style={{width:'100%',maxWidth:540,alignSelf:'center',gap:12}}>
      <Text style={{color:p.muted,fontFamily:font.mono}}>Edexcel IAL · Unit 1</Text>
      <Text accessibilityRole="header" style={{color:p.ink,fontFamily:font.display,fontSize:46}}>Motion</Text>
      <View style={{height:155,backgroundColor:'#EAF3FF',borderRadius:18,overflow:'hidden',justifyContent:'flex-end'}}>
        <View style={{height:18,backgroundColor:'#CDDAE7'}}/><Image source={require('../../assets/motion/cyclist.png')} resizeMode="contain" style={{position:'absolute',height:139,width:'100%',bottom:7}}/>
      </View>
      <Text style={{color:p.ink,fontFamily:font.body,fontSize:17}}>Nine experiments and a mixed workout. Your place is saved on this device.</Text>
      {next&&<MainButton label={(started.has(next.id)?'Resume · ':'Start · ')+next.title} onPress={()=>open(next.id)}/>}
      {motionRefs.map((r,i)=><Pressable key={r.id} accessibilityRole="button" onPress={()=>open(r.id)} style={{flexDirection:'row',gap:14,borderBottomWidth:1,borderColor:p.lineStrong,paddingVertical:14}}>
        <Text style={{fontFamily:font.mono,color:p.muted}}>{String(i+1).padStart(2,'0')}</Text>
        <View style={{flex:1,gap:4}}><Text style={{fontFamily:font.display,fontSize:19,color:p.ink}}>{r.title}</Text>
          <Text style={{color:p.muted,fontFamily:font.body}}>{finished.has(r.id)?'Completed · Play again':started.has(r.id)?'In progress · Resume':r.about}</Text></View>
      </Pressable>)}
    </View></ScrollView></SafeAreaView>;
}
