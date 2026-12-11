import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { uiIcon } from '@/art/uiIcons';
import { CONTENT_MAX } from '@/lesson/Frame';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Art } from '@/ui/Art';

export function TutorHeader({back, right, wide}: {back: () => void; right?: ReactNode; wide?: boolean}) {
  const {palette:p} = useTheme();
  return <View style={[s.row, wide && s.wide]}>
    <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back"
      style={({pressed})=>[s.back, pressed && {backgroundColor:p.selectBg}]}>
      <Art width={24} xml={uiIcon('back')} color={p.ink}/>
    </Pressable>
    <Text accessibilityRole="header" style={[s.title,{color:p.ink}]}>Tutor</Text>
    {right}
  </View>;
}

const s = StyleSheet.create({
  row:{width:'100%',maxWidth:CONTENT_MAX + 32,alignSelf:'center',flexDirection:'row',alignItems:'center',
    paddingHorizontal:8,paddingVertical:6,minHeight:56},
  wide:{maxWidth:1056,paddingHorizontal:20},
  back:{height:44,width:44,borderRadius:22,justifyContent:'center',alignItems:'center'},
  title:{flex:1,fontSize:26,lineHeight:32,fontFamily:font.display,letterSpacing:-.55},
});
