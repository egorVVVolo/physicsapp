import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Frame } from '@/lesson/Frame';
import { Body, Prompt, Title } from '@/lesson/text';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton, Mark, OptionCard, OptionList } from '@/ui/parts';
import { MotionPrint, VelocityPair } from './MotionPrint';

export type DemoStage = 'predict' | 'checked' | 'axis';

export function BrakingExample({ stage, change, onDone, selfCheck }: {
  stage:DemoStage; change:(stage:DemoStage)=>void; onDone:()=>void; selfCheck:()=>void;
}) {
  const {palette:p} = useTheme();
  const {width,fontScale} = useWindowDimensions();
  const [picked,setPicked] = useState<'At entry'|'At exit'>();
  const [flipped,setFlipped] = useState(false);
  const right = picked === 'At exit';
  const compact = width/Math.max(1,fontScale) >= 300;
  if (stage === 'axis') {
    return <Frame key="axis" center stillContent footer={<MainButton label="Done" onPress={onDone}/>}>
      <Title>Flip the axis</Title>
      <MotionPrint variant="why" example onFlip={()=>setFlipped(true)}/>
      <Body accessibilityLiveRegion="polite">{flipped
        ? 'Both signs change. The cart still slows down.'
        : 'Make left positive. What changes if the cart still moves right?'}</Body>
      <Pressable accessibilityRole="button" onPress={selfCheck} style={({pressed})=>[s.link, pressed && {backgroundColor:p.selectBg}]}>
        <Text style={[s.linkText,{color:p.forceText}]}>Self-check a question</Text>
      </Pressable>
    </Frame>;
  }
  if (stage === 'checked') {
    return <Frame key="checked" center stillContent footer={<MainButton label="Explore the signs" onPress={()=>{setFlipped(false);change('axis');}}/>}>
      <View style={s.verdict} accessibilityLiveRegion="polite">
        <Mark kind={right?'ok':'bad'} color={right?p.okText:p.badText} size={22}/>
        <Text accessibilityRole="header" style={[s.verdictText,{color:p.ink}]}>{right?'Correct':'Not quite'}</Text>
      </View>
      <VelocityPair/>
      <Body>**At exit.** The cart covers less ground in the same time, so its velocity arrow is shorter.</Body>
    </Frame>;
  }
  return <Frame key="predict" center stillContent footer={<MainButton label="Check" disabled={!picked}
    onPress={()=>{ if (!picked) return; right ? feedback.right() : feedback.wrong(); change('checked'); }}/>}>
    <Prompt>The cart moves right and slows down. Which velocity arrow should be shorter?</Prompt>
    <MotionPrint variant="predict" example/>
    <OptionList grid={compact}>
      {(['At entry','At exit'] as const).map(label=><OptionCard key={label} compact={compact} label={label}
        state={picked === label?'selected':'idle'} onPress={()=>{setPicked(label);feedback.pick();}}/>)}
    </OptionList>
  </Frame>;
}

const s = StyleSheet.create({
  verdict:{flexDirection:'row',alignItems:'center',gap:10},
  verdictText:{fontFamily:font.display,fontSize:28,lineHeight:34},
  link:{minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:6,borderRadius:12},
  linkText:{fontFamily:font.bodySemi,fontSize:17,lineHeight:22,textAlign:'center'},
});
