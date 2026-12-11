import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Body, Title } from '@/lesson/text';
import { gradeLift, type LiftDirection, type LiftRecord } from '@/practice/lift-transfer';
import { liftTransfer } from '@/session/storage';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Folio, LeafLink, useLeafSize } from '@/ui/Folio';
import { MainButton } from '@/ui/parts';

function Shaft() {
  const { palette:p } = useTheme();
  return <View style={s.shaft} accessible accessibilityLabel="A lift beside an axis marked positive upwards" accessibilityRole="image">
    <Svg width="100%" height="100%" viewBox="0 0 230 84" aria-hidden accessible={false}>
      <Path d="M56 77V8H148V77 M64 77V8 M140 77V8" fill="none" stroke={p.lineStrong} strokeWidth={2}/>
      <Line x1={102} x2={102} y1={8} y2={26} stroke={p.muted} strokeWidth={1.5}/>
      <Rect x={72} y={26} width={60} height={46} rx={4} fill={p.selectBg} stroke={p.select} strokeWidth={1.5}/>
      <Path d="M102 32v34 M80 66h44" fill="none" stroke={p.select} strokeWidth={1}/>
      <Path d="M171 72V17m-4 5 4-6 4 6" fill="none" stroke={p.ink} strokeWidth={1.5} />
      <SvgText x={182} y={24} fontFamily={font.mono} fontSize={15} fill={p.ink}>+y</SvgText>
    </Svg>
  </View>;
}

const problem = 'A lift moves downwards at 5.0 m/s. Over the next 4.0 m it slows at a constant 2.0 m/s². Take upwards as positive.';
const back = () => router.canGoBack() ? router.back() : router.replace('/revise');

export default function BrakingLift() {
  const { palette:p } = useTheme();
  const { short } = useLeafSize();
  const [record, setRecord] = useState<LiftRecord | null | undefined>();
  const [direction, setDirection] = useState<LiftDirection | null>(null);
  const [value, setValue] = useState('');
  const [page, setPage] = useState(0);
  const [why, setWhy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const field = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    let current = true;
    liftTransfer.open().then(r => { if (current) setRecord(r); }).catch(() => {
      if (current) { setRecord(null); setError('Could not load the check from this device.'); }
    });
    return () => { current = false; };
  }, []);

  async function check() {
    if (pending.current) return;
    if (!direction) { setPage(0); setError('Choose an acceleration direction first.'); return; }
    const marks = gradeLift(direction,value);
    if (!marks) { setError('Enter a signed number for the final velocity.'); field.current?.focus(); return; }
    pending.current = true;
    setBusy(true);
    Keyboard.dismiss();
    setError('');
    try {
      const saved = await liftTransfer.check(marks);
      if (!saved?.first) throw Error('Check not saved');
      setRecord(saved);
      setValue('');
    } catch { setError('Could not save your check. Your answers are still here; try again.'); }
    finally { pending.current = false; setBusy(false); }
  }
  async function reveal() {
    if (pending.current) return;
    pending.current = true;
    try {
      const saved = await liftTransfer.reveal();
      if (!saved?.solutionSeen) throw Error('Solution state not saved');
      setError('');
      setRecord(saved);
      setWhy(true);
    } catch { setError('Could not open the solution. Try again.'); }
    finally { pending.current = false; }
  }

  if (!record) return <Folio title="Motion transfer check" back={back}>
    <Body>{record === undefined ? 'Loading your check…' : error || 'This check opens in Practice → Review past work, 48 hours after you check the braking cart in Motion.'}</Body>
  </Folio>;

  if (record.first) {
    const { direction:up, velocity } = record.first;
    const score = Number(up) + Number(velocity === 'correct');
    const hint = !up ? 'Sketch the velocity arrow now and a moment later. Which way does its change point?'
      : velocity === 'sign' ? 'Your magnitude works. Does your sign describe the lift’s direction on this axis?'
      : velocity === 'magnitude' ? 'Write displacement with its sign before substituting. Does your result describe a smaller speed?'
      : 'Its velocity is still downward, but it has moved closer to zero.';
    return <Folio title={why ? 'Why?' : 'First check'} back={why ? () => setWhy(false) : back}
      footer={<MainButton label={why ? 'Back to results' : 'Done'} onPress={why ? () => setWhy(false) : back} />}>
      {why ? <View style={s.copy}>
        <Title>Still moving down</Title>
        <Body>Downward velocity gets closer to zero, so the acceleration points up.</Body>
        <Text style={[s.equation,{color:p.ink}]}>v² = u² + 2aΔy</Text>
        <Text style={[s.equation,{color:p.ink}]}>v² = (−5)² + 2(+2)(−4) = 9</Text>
        <Body>Take the negative root: the lift hasn’t reversed, so v = −3.0 m/s.</Body>
      </View> : <>
        <Title>{`${score} / 2`}</Title>
        <View style={[s.receipt,{borderColor:p.line}]}>
          <Text style={[s.label,{color:p.ink}]}>Acceleration direction · {up ? '1 / 1' : '0 / 1'}</Text>
          <Text style={[s.label,{color:p.ink}]}>Signed velocity · {velocity === 'correct' ? '1 / 1' : '0 / 1'}</Text>
        </View>
        <Body>{hint}</Body>
        <LeafLink label="Why?" onPress={() => void reveal()} />
        {!!error && <Body>{error}</Body>}
      </>}
    </Folio>;
  }
  const hasDirection = !short || page === 0;
  const hasVelocity = !short || page === 1;
  return <Folio title="Motion transfer check" back={short && page === 1 ? () => { setError(''); setPage(0); } : back}
    footer={<MainButton label={hasVelocity ? 'Check both' : 'Next'} disabled={busy} onPress={hasVelocity ? () => void check() : () => {
      if (!direction) { setError('Choose an acceleration direction first.'); return; }
      setError('');
      setPage(1);
    }} />}>
    <View style={s.copy}>
      {!hasVelocity || !short ? <Shaft /> : null}
      <Body>{problem}</Body>
    </View>
    {hasDirection && <View style={s.group}>
      <Text style={[s.label,{color:p.ink}]}>Which way does the acceleration point?</Text>
      <View style={s.options} accessibilityRole="radiogroup">
        {(['up','down'] as const).map(d => {
          const selected = direction === d;
          return <Pressable key={d} accessibilityRole="radio" accessibilityState={{checked:selected}} aria-checked={selected} onPress={() => {setDirection(d);setError('');}}
            style={({pressed})=>[s.option,{borderColor:selected?p.select:p.lineStrong,backgroundColor:selected||pressed?p.selectBg:p.page}]}>
            <Text style={[s.label,{color:p.ink}]}>{d === 'up' ? 'Upward' : 'Downward'}</Text>
          </Pressable>;
        })}
      </View>
    </View>}
    {hasVelocity && <View style={s.group}>
      <Text style={[s.label,{color:p.ink}]}>What is its signed final velocity?</Text>
      <View style={s.options}>
        <TextInput ref={field} accessibilityLabel="Signed final velocity" autoCorrect={false} autoCapitalize="none"
          value={value} onChangeText={v => {setValue(v);setError('');}} maxLength={14}
          style={[s.input,{color:p.ink,borderColor:p.lineStrong,backgroundColor:p.paper}]} />
        <Text style={[s.label,{color:p.muted}]}>m/s</Text>
      </View>
      {short && <LeafLink label="Back to direction" onPress={() => {setError('');setPage(0);}} />}
    </View>}
    {!!error && <Text accessibilityLiveRegion="polite" style={[s.label,{color:p.bad}]}>{error}</Text>}
  </Folio>;
}

const s = StyleSheet.create({
  copy:{gap:10},
  group:{gap:6},
  shaft:{width:'100%',height:94,alignSelf:'center'},
  options:{flexDirection:'row',alignItems:'center',gap:10},
  label:{fontFamily:font.bodySemi,fontSize:17,lineHeight:22},
  option:{flex:1,minHeight:44,borderWidth:1,borderRadius:12,alignItems:'center',justifyContent:'center',paddingHorizontal:6},
  input:{flex:1,minHeight:46,borderWidth:1,borderRadius:12,paddingHorizontal:12,fontFamily:font.body,fontSize:19},
  receipt:{paddingVertical:12,borderTopWidth:1,borderBottomWidth:1,gap:6},
  equation:{fontFamily:font.display,fontSize:24,lineHeight:30},
});
