import { useState } from 'react';
import { keepUnitsIn } from '@/content/units';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { feedback } from '@/ui/feedback';
import { Rise } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';
import { trialComparison, type Trial, type TrialKind } from './compare-trials';

export function TrialRevision({ kind, onNext, nextLabel }: {
  kind: TrialKind; onNext: () => void; nextLabel: string;
}) {
  const { palette: p } = useTheme();
  const trial = trialComparison(kind);
  const [picked, setPicked] = useState<string>();
  const [observed, setObserved] = useState(false);
  const [original, setOriginal] = useState(false);
  const showingChange = observed && !original;
  const selection = trial.choices.find(([id]) => id === picked);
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
    <TrialPicture key="picture" kind={kind} trial={trial} changed={showingChange} />
    {!observed || !selection ? <View key="choice" style={styles.group}>
      <Body>{keepUnitsIn(trial.prompt)}</Body>
      <View style={styles.options}>
        {trial.choices.map(([id, label]) => <ToolButton key={id} label={label}
          selected={id === picked} onPress={() => { feedback.pick(); setPicked(id); }} />)}
      </View>
    </View> : <Rise key="result" style={styles.group}>
      <Text accessibilityLiveRegion="polite" style={[styles.verdict, { color: p.ink }]}>
        {correct ? 'Your prediction fits' : 'You chose: ' + selection[1]}
      </Text>
      <Body>{keepUnitsIn(trial.explain(selection[0]))}</Body>
      <View style={styles.options}>
        <ToolButton label={original ? 'Show change' : 'Show original'}
          onPress={() => { feedback.pick(); setOriginal(!original); }} />
      </View>
    </Rise>}
  </Frame>;
}

function TrialPicture({ kind, trial, changed }: { kind: TrialKind; trial: Trial; changed: boolean }) {
  const { palette: p, dark } = useTheme();
  const current = changed ? trial.changed : trial.base;
  const { blue, teal } = motionTrace[dark ? 'dark' : 'light'];
  const primary = blue.edge, contrast = teal.edge;
  const width = 300, height = 144;
  const number = ({x,y,text,colour=p.ink}: {x:number;y:number;text:string;colour?:string}) =>
    <SvgText x={x} y={y} fill={colour} fontFamily={font.bodyBold} fontSize={19} textAnchor="middle">{text}</SvgText>;
  return <View style={[styles.paper, { backgroundColor: p.paper }]} accessible
    accessibilityRole="image" accessibilityLabel={current.caption + '. ' + current.reading}>
    <Svg width="100%" height={height} viewBox={'0 0 '+width+' '+height} aria-hidden>
      {kind === 'speed' ? <>
        {/* Keep one time scale: a stop adds a block, never shrinks the two moving legs. */}
        <Rect x={18} y={55} width={84} height={38} rx={10} fill={primary} />
        {changed && <Rect x={106} y={55} width={84} height={38} rx={10} fill="none"
          stroke={p.muted} strokeWidth={2} strokeDasharray="5 4" />}
        <Rect x={changed ? 194 : 106} y={55} width={84} height={38} rx={10} fill={contrast} />
        {number({x:150,y:34,text:'36 m in ' + current.reading})}
        {number({x:60,y:80,text:'4 s',colour:p.page})}
        {changed && number({x:148,y:80,text:'4 s'})}
        {number({x:changed ? 236 : 148,y:80,text:'4 s',colour:p.page})}
        {number({x:60,y:121,text:'12 m',colour:primary})}
        {changed && number({x:148,y:121,text:'Wait'})}
        {number({x:changed ? 236 : 148,y:121,text:'24 m',colour:contrast})}
      </> : kind === 'route' ? <>
        <Path d="M34 110V33H266V110" fill="none" stroke={changed ? p.line : primary} strokeWidth={4} strokeDasharray="8 6" />
        {changed && <Path d="M34 110V71H266V110" fill="none" stroke={primary} strokeWidth={4} />}
        <Line x1={34} x2={266} y1={110} y2={110} stroke={contrast} strokeWidth={4} />
        <Path d="m254 101 12 9-12 9" fill="none" stroke={contrast} strokeWidth={3} />
        <Circle cx={34} cy={110} r={5} fill={p.ink} /><Circle cx={266} cy={110} r={5} fill={p.ink} />
        {number({x:150,y:changed ? 60 : 21,text:current.reading,colour:primary})}
        {number({x:150,y:134,text:'12 m east',colour:contrast})}
      </> : kind === 'slope' ? <>
        <Path d="M36 17v101h246" fill="none" stroke={p.muted} strokeWidth={2} />
        <Path d="M36 28H156V118" fill="none" stroke={p.lineStrong} strokeWidth={2} strokeDasharray="4 5" />
        <Line x1={36} x2={156} y1={100} y2={28} stroke={primary} strokeWidth={4} strokeDasharray={changed ? '6 5' : undefined} />
        {changed && <>
          <Path d="M156 28H276V118" fill="none" stroke={p.lineStrong} strokeWidth={2} strokeDasharray="4 5" />
          <Line x1={36} x2={276} y1={100} y2={28} stroke={contrast} strokeWidth={4} />
        </>}
        {number({x:18,y:34,text:'10'})}{number({x:21,y:105,text:'2'})}
        {number({x:156,y:140,text:'4 s'})}{changed && number({x:270,y:140,text:'8 s'})}
        {number({x:62,y:19,text:'x (m)'})}
        {number({x:227,y:94,text:current.reading,colour:changed ? contrast : primary})}
      </> : <>
        <Line x1={22} x2={282} y1={71} y2={71} stroke={p.muted} strokeWidth={2} />
        <Line x1={22} x2={22} y1={17} y2={127} stroke={p.muted} strokeWidth={2} />
        <Polygon points="22,71 86,19 150,71" stroke={primary} strokeWidth={3} fill={blue.fill} />
        <Polygon points={'150,71 214,'+(changed?123:97)+' 278,71'} stroke={contrast} strokeWidth={3} fill={teal.fill} />
        {number({x:246,y:24,text:'v (m/s)'})}
        {number({x:86,y:65,text:'+8 m'})}
        {number({x:214,y:changed ? 91 : 122,text:changed ? '−8 m' : '−4 m'})}
        {number({x:147,y:139,text:'4 s'})}{number({x:270,y:139,text:'8 s'})}
      </>}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  paper: { borderRadius: radius.m },
  group: { gap: 8 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  verdict: { fontFamily: font.bodyBold, fontSize: 18, lineHeight: 23 },
});
