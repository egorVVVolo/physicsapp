import { useState } from 'react';
import { keepUnitsIn } from '@/content/units';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { feedback } from '@/ui/feedback';
import { Rise } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';
import { trialComparison, type TrialKind } from './compare-trials';

export function TrialRevision({ kind, onNext, nextLabel }: {
  kind: TrialKind; onNext: () => void; nextLabel: string;
}) {
  const { palette: p } = useTheme();
  const trial = trialComparison(kind);
  const [picked, setPicked] = useState<string>();
  const [observed, setObserved] = useState(false);
  const correct = picked === trial.answer;
  const advance = () => {
    if (observed) return onNext();
    if (!picked) return;
    // A prediction is not a graded submission. The model tests it either way.
    feedback.reveal();
    setObserved(true);
  };
  return <Frame stillContent follow={observed ? 1 : undefined}
    footer={<MainButton label={observed ? nextLabel : trial.action} disabled={!picked} onPress={advance} />}>
    <Title key="title">{trial.title}</Title>
    <TrialPicture key="picture" kind={kind} observed={observed} />
    {!observed ? <View key="choice" style={styles.group}>
      <Body>{keepUnitsIn(trial.prompt)}</Body>
      <View style={styles.options}>
        {trial.choices.map(([id, label]) => <ToolButton key={id} label={label}
          selected={id === picked} onPress={() => { feedback.pick(); setPicked(id); }} />)}
      </View>
    </View> : <Rise key="result" style={styles.group}>
      <Text accessibilityLiveRegion="polite" style={[styles.verdict, { color: p.ink }]}>{correct ? 'Your prediction fits' : 'Compare with your prediction'}</Text>
      <Body>{keepUnitsIn(trial.explain)}</Body>
    </Rise>}
  </Frame>;
}

function TrialPicture({ kind, observed }: { kind: TrialKind; observed: boolean }) {
  const { palette: p, dark } = useTheme();
  const trial = trialComparison(kind);
  const current = observed ? trial.changed : trial.base;
  const primary = dark ? '#9DC0FF' : '#224AA2';
  const contrast = dark ? '#8DE7C0' : '#126447';
  const width = 300, height = 144;
  const number = ({x,y,text,colour=p.ink}: {x:number;y:number;text:string;colour?:string}) =>
    <SvgText x={x} y={y} fill={colour} fontFamily={font.bodyBold} fontSize={18} textAnchor="middle">{text}</SvgText>;
  return <View style={[styles.paper, { backgroundColor: p.paper }]} accessible
    accessibilityRole="image" accessibilityLabel={current.caption + '. ' + current.reading}>
    <Svg width="100%" height={height} viewBox={'0 0 '+width+' '+height} aria-hidden>
      {kind === 'speed' ? <>
        <Rect x={16} y={55} width={268} height={34} rx={15} fill={p.line} />
        <Rect x={16} y={55} width={observed ? 89 : 134} height={34} rx={15} fill={primary} />
        <Rect x={observed ? 195 : 150} y={55} width={observed ? 89 : 134} height={34} rx={15} fill={contrast} />
        {observed && <Path d="M114 59v26m16-26v26m16-26v26m16-26v26m16-26v26" stroke={p.muted} strokeWidth={2} />}
        {number({x:150,y:35,text:current.reading})}
        {number({x:150,y:122,text:observed ? '36 m, with a stop' : '36 m, no stop'})}
      </> : kind === 'route' ? <>
        <Path d="M34 110V33H266V110" fill="none" stroke={observed ? p.line : primary} strokeWidth={4} strokeDasharray="8 6" />
        {observed && <Path d="M34 110V71H266V110" fill="none" stroke={primary} strokeWidth={4} />}
        <Line x1={34} x2={266} y1={110} y2={110} stroke={contrast} strokeWidth={4} />
        <Path d="m254 101 12 9-12 9" fill="none" stroke={contrast} strokeWidth={3} />
        <Circle cx={34} cy={110} r={5} fill={p.ink} /><Circle cx={266} cy={110} r={5} fill={p.ink} />
        {number({x:150,y:observed ? 60 : 21,text:current.reading,colour:primary})}
        {number({x:150,y:134,text:'12 m east',colour:contrast})}
      </> : kind === 'slope' ? <>
        <Path d="M36 17v101h246" fill="none" stroke={p.muted} strokeWidth={2} />
        <Line x1={36} x2={279} y1={25} y2={25} stroke={p.line} strokeWidth={2} strokeDasharray="4 5" />
        <Line x1={36} x2={156} y1={102} y2={25} stroke={primary} strokeWidth={4} strokeDasharray={observed ? '6 5' : undefined} />
        {observed && <Line x1={36} x2={276} y1={102} y2={25} stroke={contrast} strokeWidth={4} />}
        {number({x:18,y:30,text:'10'})}{number({x:21,y:105,text:'2'})}
        {number({x:156,y:140,text:'4 s'})}{observed && number({x:270,y:140,text:'8 s'})}
        {number({x:61,y:16,text:'x (m)'})}
      </> : <>
        <Line x1={22} x2={282} y1={71} y2={71} stroke={p.muted} strokeWidth={2} />
        <Line x1={22} x2={22} y1={17} y2={127} stroke={p.muted} strokeWidth={2} />
        <Polygon points="22,71 80,19 150,71" stroke={primary} strokeWidth={3} fill={primary+'45'} />
        <Polygon points={'150,71 214,'+(observed?123:97)+' 278,71'} stroke={contrast} strokeWidth={3} fill={contrast+'45'} />
        {number({x:246,y:24,text:'v (m/s)'})}
        {number({x:81,y:66,text:'+8 m',colour:primary})}
        {observed && number({x:216,y:90,text:'−8 m',colour:contrast})}
        {number({x:147,y:139,text:'4 s'})}{number({x:270,y:139,text:'8 s'})}
      </>}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  paper: { borderRadius: 16, paddingTop: 6, paddingBottom: 6 },
  group: { gap: 8 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  verdict: { fontFamily: font.bodyBold, fontSize: 18, lineHeight: 23 },
});
