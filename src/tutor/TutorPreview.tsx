import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Art } from '@/ui/Art';
import { uiIcon } from '@/art/uiIcons';
import { MainButton } from '@/ui/parts';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Frame } from '@/lesson/Frame';
import { Body, Instruction, Title } from '@/lesson/text';
import { MathDisplay } from '@/lesson/MathDisplay';
import { gateEquations } from '@/physics/braking-formula';
import { brakingEquationDisplay } from '@/lesson/motion/BrakingFormula';
import { ToolButton } from '@/lesson/motion/Controls';
import { makeCue, type TutorIntent } from './coach';
import type { TutorAttempt } from './AttemptContext';

type Stage = 'start' | 'write' | 'help' | 'cue';
const copy: Record<TutorIntent,string> = { stuck: 'I’m stuck', why: 'I got it. Why?' };
const sample = 'A cart enters a 4 m braking zone at 8 m/s and slows at 2 m/s². Find its speed at the exit.';

function AxisFigure() {
  const { palette: p } = useTheme();
  return <View style={[styles.axis, { borderBottomColor: p.line }]}
      accessible accessibilityLabel="A trolley moving to the right, the positive direction">
    <Svg width="100%" height={63} viewBox="0 0 280 68">
      <Path d="M22 56h231m-7-5 7 5-7 5" stroke={p.muted} strokeWidth={2} fill="none" strokeLinecap="round" />
      <Rect x={95} y={24} width={57} height={20} rx={5} fill={p.selectBg} stroke={p.ink} strokeWidth={2} />
      <Circle cx={109} cy={48} r={5} fill={p.ink} />
      <Circle cx={139} cy={48} r={5} fill={p.ink} />
      <Path d="M167 35h43m-7-5 7 5-7 5" stroke={p.ink} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    </Svg>
    <Text style={[styles.axisLabel, { color: p.ink }]}>Positive direction</Text>
  </View>;
}

function AttemptSheet({ attempt }: { attempt: TutorAttempt }) {
  const { palette: p } = useTheme();
  const symbols = { u: 'u', s: 'Δx', a: 'a', t: 't' } as const;
  const units = {u:'m/s', s:'m', a:'m/s²', t:'s'} as const;
  const used = gateEquations.find(e => e.id === attempt.equation)?.needs ?? [];
  return <View testID="tutor-formula" style={[styles.sheet, {borderColor:p.line, backgroundColor:p.paper}]}>
    <Instruction>Your working</Instruction>
    {attempt.equation && <MathDisplay {...brakingEquationDisplay[attempt.equation]} compact />}
    <View style={styles.values}>
      {used.filter(key => attempt.values[key]?.trim()).map(key =>
        <Text key={key} style={[styles.value,{color:p.ink}]}>{symbols[key]} = {attempt.values[key]} {units[key]}</Text>)}
    </View>
    {!!attempt.answer.trim() && <Body>{`Submitted: ${attempt.answer}`}</Body>}
  </View>;
}

export function TutorPreview({ attempt, onClose }: { attempt?: TutorAttempt | null; onClose?: () => void }) {
  const {palette:p} = useTheme();
  const [stage,setStage] = useState<Stage>(onClose && attempt ? 'help' : 'start');
  const [question,setQuestion] = useState('');
  const [source,setSource] = useState<'braking'|'homework'>('braking');
  const [intent,setIntent] = useState<TutorIntent>('stuck');
  const cue = makeCue(intent,source,attempt?.status ?? 'unchecked');

  function reset() {
    Keyboard.dismiss();
    setQuestion('');
    setStage('start');
  }
  function showCue(next: TutorIntent) {
    setIntent(next);
    setStage('cue');
  }
  function start(next: 'braking'|'homework') {
    setSource(next);
    if (next === 'braking') setQuestion('');
    setStage(next === 'braking' ? 'help' : 'write');
  }
  const canGoHome = stage !== 'start' && !attempt;
  const footer = stage === 'start'
    ? <MainButton label="Use my own question" onPress={() => start('homework')} />
    : stage === 'write'
    ? <MainButton label="Continue to Tutor" disabled={!question.trim()} onPress={() => { Keyboard.dismiss(); setStage('help'); }} />
    : onClose
    ? <MainButton label="Back to lesson" onPress={onClose} />
    : stage === 'cue'
    ? <MainButton label={source==='homework' ? 'Edit question' : 'Choose another cue'} onPress={() => setStage(source==='homework' ? 'write' : 'help')} />
    : <MainButton label={source==='homework' ? 'Edit question' : 'Back to Tutor'} onPress={() => source==='homework' ? setStage('write') : reset()} />;

  return <SafeAreaView style={[styles.screen,{ backgroundColor:p.page }]} edges={onClose ? ['top','bottom','left','right'] : ['top','left','right']}>
    <View style={[styles.header,{borderBottomColor:p.line}]}>
      <View style={styles.name}>
        <Text accessibilityRole="header" style={[styles.brand,{color:p.ink}]}>Tutor</Text>
        <Text style={[styles.disclosure,{color:p.muted}]}>Scripted preview. No AI or uploads.</Text>
      </View>
      {(onClose || canGoHome) && <Pressable onPress={onClose ?? reset} accessibilityRole="button"
        accessibilityLabel={onClose ? 'Close Tutor' : 'Discard draft'} style={[styles.close,{borderColor:p.line}]}>
        <Art width={20} xml={uiIcon('close')} color={p.ink} />
      </Pressable>}
    </View>
    <Frame key={stage} footer={footer} stillContent>
      {stage === 'start' && <>
        <Title>Work through a tricky step</Title>
        <Body>Bring a Motion question or try the braking example.</Body>
        <AxisFigure />
        <ToolButton label="Try the braking example" onPress={() => start('braking')} />
      </>}
      {stage === 'write' && <>
        <Title>Bring a question</Title>
        <Body>Paste one Motion problem. No names or school details.</Body>
        <TextInput accessibilityLabel="Your Motion question" value={question} onChangeText={setQuestion}
          placeholder="Paste the question and your first step…" placeholderTextColor={p.muted}
          multiline maxLength={700} autoCorrect={false} style={[styles.input,{backgroundColor:p.paper, color:p.ink, borderColor:p.lineStrong}]}/>
        <Body>This preview uses fixed prompts. Your draft isn’t saved or sent.</Body>
      </>}
      {stage === 'help' && <>
        <Title>{source==='braking' ? 'At the braking zone' : 'Choose where to start'}</Title>
        {!attempt && source==='braking' && <Body>{sample}</Body>}
        {attempt && <AttemptSheet attempt={attempt} />}
        {source==='homework' && <Text style={[styles.excerpt,{color:p.ink,borderColor:p.line}]} numberOfLines={3}>{question.trim()}</Text>}
        <View style={styles.actions}>
          <ToolButton label={copy.stuck} onPress={() => showCue('stuck')} />
          <ToolButton label={copy.why} onPress={() => showCue('why')} />
        </View>
      </>}
      {stage === 'cue' && <>
        {source === 'braking' && <AxisFigure />}
        <View testID="tutor-cue" accessibilityLiveRegion="polite" style={styles.cue}>
          <Title>{cue.title}</Title>
          <Body>{cue.body}</Body>
        </View>
        {attempt && <ToolButton label="Show my attempt" onPress={() => setStage('help')} />}
      </>}
    </Frame>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen:{flex:1},
  header:{minHeight:54,borderBottomWidth:StyleSheet.hairlineWidth,paddingHorizontal:18,
    flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  name:{flexShrink:1,paddingVertical:5},
  disclosure:{fontFamily:font.bodyMedium,fontSize:14,lineHeight:19},
  brand:{fontFamily:font.displaySemi,fontSize:23,letterSpacing:-.35},
  close:{width:44,height:44,borderRadius:12,borderWidth:1,alignItems:'center',justifyContent:'center'},
  axis:{alignItems:'center',borderBottomWidth:1,paddingBottom:8},
  axisLabel:{fontFamily:font.bodyMedium,fontSize:15,lineHeight:20},
  sheet:{borderWidth:1,borderRadius:14,padding:12,gap:6},
  values:{flexDirection:'row',flexWrap:'wrap',columnGap:12,rowGap:4},
  value:{fontFamily:font.bodyMedium,fontSize:16},
  actions:{gap:6},
  cue:{gap:8},
  input:{minHeight:102,borderWidth:1.5,borderRadius:12,padding:12,
    fontFamily:font.body,fontSize:18,lineHeight:24,textAlignVertical:'top'},
  excerpt:{fontFamily:font.body,fontSize:17,lineHeight:23,borderBottomWidth:1,paddingBottom:8},
});
