import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Art } from '@/ui/Art';
import { uiIcon } from '@/art/uiIcons';
import { MainButton } from '@/ui/parts';
import { ScreenEnter } from '@/ui/motion';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { CONTENT_MAX, Frame } from '@/lesson/Frame';
import { Body, Title } from '@/lesson/text';
import { MathDisplay } from '@/lesson/MathDisplay';
import { gateEquations } from '@/physics/braking-formula';
import { brakingEquationDisplay } from '@/lesson/motion/BrakingFormula';
import { makeCue, type TutorIntent } from './coach';
import { MotionPrint } from './MotionPrint';
import type { TutorAttempt } from './AttemptContext';

type Stage = 'start' | 'write' | 'help' | 'cue';
const copy: Record<TutorIntent,string> = { stuck: 'I’m stuck', why: 'I got it. Why?' };
const sample = 'A cart enters a 4 m braking zone at 8 m/s and slows at 2 m/s². Find its speed at the exit.';

function MarginAction({ label, onPress, icon }: { label: string; onPress: () => void; icon?: 'tap' | 'why' }) {
  const {palette:p} = useTheme();
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
    style={({ pressed }) => [styles.marginAction, {borderColor:p.line, backgroundColor:pressed ? p.selectBg : 'transparent'}]}>
    {icon && <Art width={20} xml={uiIcon(icon)} color={p.select} />}
    <Text style={[styles.actionText, {color:p.ink}]}>{label}</Text>
    <Art width={17} xml={uiIcon('forward')} color={p.muted} />
  </Pressable>;
}

function AttemptSheet({ attempt }: { attempt: TutorAttempt }) {
  const { palette: p } = useTheme();
  const symbols = { u: 'u', s: 'Δx', a: 'a', t: 't' } as const;
  const units = {u:'m/s', s:'m', a:'m/s²', t:'s'} as const;
  const used = gateEquations.find(e => e.id === attempt.equation)?.needs ?? [];
  const values = used.filter(key => attempt.values[key]?.trim());
  return <View testID="tutor-formula" style={[styles.sheet, {borderColor:p.line, backgroundColor:p.paper}]}>
    <Text style={[styles.label,{color:p.muted}]}>Your working</Text>
    {attempt.equation && <MathDisplay {...brakingEquationDisplay[attempt.equation]} />}
    {!!values.length && <View style={[styles.values,{borderTopColor:p.line}]}>
      {values.map(key => <Text key={key} style={[styles.value,{color:p.ink}]}>{symbols[key]} = {attempt.values[key]} {units[key]}</Text>)}
    </View>}
    {!!attempt.answer.trim() && <Text style={[styles.value,{color:p.muted}]}>
      Submitted <Text style={{color:p.ink,fontFamily:font.bodySemi}}>{attempt.answer}</Text>
    </Text>}
  </View>;
}

function PrivateDraft({ children }: { children: string }) {
  const { palette:p } = useTheme();
  return <View style={[styles.draftNote,{borderColor:p.line,backgroundColor:p.paper}]}>
    <Text style={[styles.label,{color:p.muted}]}>Your draft</Text>
    <Text numberOfLines={2} style={[styles.draftText,{color:p.ink}]}>{children}</Text>
  </View>;
}

export function TutorPreview({ attempt, onClose }: { attempt?: TutorAttempt | null; onClose?: () => void }) {
  const {palette:p} = useTheme();
  const [stage,setStage] = useState<Stage>(onClose && attempt ? 'help' : 'start');
  const [question,setQuestion] = useState('');
  const [source,setSource] = useState<'braking'|'homework'>('braking');
  const [intent,setIntent] = useState<TutorIntent>('stuck');
  const cue = makeCue(intent,source,attempt?.status ?? 'unchecked');
  const axisExercise = source==='braking' && intent==='why' && (!attempt || attempt.status==='correct');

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
    ? <View style={styles.landingActions}>
      <MarginAction label="Try the braking example" onPress={() => start('braking')} />
      <MainButton label="Use my own question" onPress={() => start('homework')} />
    </View>
    : stage === 'write'
    ? <MainButton label="Continue to Tutor" disabled={!question.trim()} onPress={() => { Keyboard.dismiss(); setStage('help'); }} />
    : onClose
    ? <MainButton label="Back to lesson" onPress={onClose} />
    : stage === 'cue'
    ? <MainButton label={source==='homework' ? 'Edit question' : 'Choose another cue'} onPress={() => setStage(source==='homework' ? 'write' : 'help')} />
    : <MainButton label={source==='homework' ? 'Edit question' : 'Back to Tutor'} onPress={() => source==='homework' ? setStage('write') : reset()} />;

  return <SafeAreaView style={[styles.screen,{ backgroundColor:p.page }]} edges={onClose ? ['top','bottom','left','right'] : ['top','left','right']}>
    <View style={[styles.header,{borderBottomColor:p.line}]}>
      <View style={styles.headerInner}>
        <View style={styles.name}>
          <Text accessibilityRole="header" style={[styles.brand,{color:p.ink}]}>Tutor</Text>
          <Text style={[styles.disclosure,{color:p.muted}]}>Scripted preview. No AI or uploads.</Text>
        </View>
        {(onClose || canGoHome) && <Pressable onPress={onClose ?? reset} accessibilityRole="button"
          accessibilityLabel={onClose ? 'Close Tutor' : 'Discard draft'} style={({pressed})=>[styles.close,{borderColor:p.line,backgroundColor:pressed?p.selectBg:p.paper}]}>
          <Art width={18} xml={uiIcon('close')} color={p.ink} />
        </Pressable>}
      </View>
    </View>
    <ScreenEnter key={stage} axis="y" from={6} style={styles.stage} still={stage==='start'}>
      <Frame footer={footer} center={stage==='start'} stillContent>
        {stage === 'start' && <>
          <View style={styles.intro}>
            <Text accessibilityRole="header" style={[styles.heroTitle,{color:p.ink}]}>Make it click.</Text>
            <Text style={[styles.heroDescription,{color:p.muted}]}>A hint for the step you’re on.</Text>
          </View>
          <MotionPrint />
        </>}
        {stage === 'write' && <>
          <Title>Bring a question</Title>
          <View style={[styles.composer,{borderColor:p.lineStrong,backgroundColor:p.paper}]}>
            <Text style={[styles.label,{color:p.muted}]}>Your private draft</Text>
            <TextInput accessibilityLabel="Your Motion question" value={question} onChangeText={setQuestion}
              placeholder="Paste one Motion problem and any working." placeholderTextColor={p.muted}
              selectionColor={p.select} multiline maxLength={700} autoCorrect={false} style={[styles.input,{color:p.ink}]}/>
          </View>
          <Text style={[styles.note,{color:p.muted}]}>Leave out names and school details. This draft isn’t saved or sent.</Text>
        </>}
        {stage === 'help' && <>
          <Title>{source==='braking' ? (attempt ? 'Look at your step' : 'At the braking zone') : 'Pick a starting point'}</Title>
          {!attempt && source==='braking' && <Body>{sample}</Body>}
          {attempt && <AttemptSheet attempt={attempt} />}
          {source==='homework' && <PrivateDraft>{question.trim()}</PrivateDraft>}
          <View style={styles.actions}>
            <MarginAction icon="tap" label={copy.stuck} onPress={() => showCue('stuck')} />
            <MarginAction icon="why" label={copy.why} onPress={() => showCue('why')} />
          </View>
        </>}
        {stage === 'cue' && <>
          <View testID="tutor-cue" accessibilityLiveRegion="polite" style={styles.cue}>
            <Title>{axisExercise ? 'Flip the axis' : cue.title}</Title>
            <Body>{axisExercise ? 'Reverse the axis. The signs flip; the cart still slows.' : cue.body}</Body>
          </View>
          {source === 'braking' && <MotionPrint variant={axisExercise ? 'why' : 'stuck'} />}
          {source === 'homework' && <PrivateDraft>{question.trim()}</PrivateDraft>}
          {attempt && <MarginAction label="Show my attempt" onPress={() => setStage('help')} />}
        </>}
      </Frame>
    </ScreenEnter>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen:{flex:1},
  stage:{flex:1,minHeight:0,overflow:'hidden'},
  header:{borderBottomWidth:StyleSheet.hairlineWidth,paddingHorizontal:16},
  headerInner:{minHeight:57,width:'100%',maxWidth:CONTENT_MAX,alignSelf:'center',
    flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},
  name:{flexShrink:1,paddingVertical:6},
  disclosure:{fontFamily:font.bodyMedium,fontSize:14,lineHeight:19},
  brand:{fontFamily:font.displaySemi,fontSize:22,letterSpacing:-.35},
  close:{width:44,height:44,borderRadius:22,borderWidth:1,alignItems:'center',justifyContent:'center'},
  intro:{gap:2,paddingTop:8},
  heroTitle:{fontFamily:font.display,fontSize:39,lineHeight:43,letterSpacing:-1.25},
  heroDescription:{fontFamily:font.body,fontSize:18,lineHeight:24},
  label:{fontFamily:font.bodySemi,fontSize:15,lineHeight:21},
  note:{fontFamily:font.body,fontSize:16,lineHeight:22},
  sheet:{borderWidth:1,borderRadius:14,padding:12,gap:6},
  values:{flexDirection:'row',flexWrap:'wrap',columnGap:12,rowGap:4,borderTopWidth:1,paddingTop:7},
  value:{fontFamily:font.bodyMedium,fontSize:16,lineHeight:21},
  actions:{gap:0},
  landingActions:{gap:8},
  marginAction:{minHeight:48,paddingHorizontal:4,paddingVertical:6,borderBottomWidth:1,
    flexDirection:'row',alignItems:'center',gap:10},
  actionText:{fontFamily:font.displaySemi,fontSize:18,lineHeight:23,flex:1},
  cue:{gap:6},
  composer:{borderWidth:1,borderRadius:14,paddingTop:10,paddingHorizontal:12},
  input:{minHeight:114,paddingHorizontal:0,paddingVertical:8,
    fontFamily:font.body,fontSize:19,lineHeight:25,textAlignVertical:'top'},
  draftNote:{borderWidth:1,borderRadius:14,padding:12,gap:4},
  draftText:{fontFamily:font.body,fontSize:17,lineHeight:23},
});
