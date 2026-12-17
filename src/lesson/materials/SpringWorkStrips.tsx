// A 1 cm strip on the loading line, then a transfer to a different spring.
// All choices are local exploration, not scored lesson or assessment state.
import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import type { ExploreScreen, LauncherFig } from '@/content/types';
import { springEnergy } from '@/physics/elastic';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton, VerdictButton } from '@/ui/parts';
import { Slider } from '@/ui/Slider';
import { Frame } from '../Frame';
import { ToolButton } from '../motion/Controls';
import { Body, Prompt } from '../text';

const CM = 0.01;
const transferK = 200; // Original transfer task: 2 newtons per centimetre
const work = (k: number, x: number) => springEnergy(k, x * CM);
const slice = (k: number, a: number, b: number) => work(k, b) - work(k, a);

function StripPlot({ k, end, compare, checked }: { k: number; end: number; compare: boolean; checked: boolean }) {
  const { palette: p, dark } = useTheme();
  const colors = motionTrace[dark ? 'dark' : 'light'];
  const { width, height } = useWindowDimensions();
  const x = (n: number) => 34 + 35 * n;
  const y = (n: number) => 102 - n * 12; // force = k × n centimetres
  const strip = (a: number,b: number) => `M${x(a)},102 L${x(a)},${y(a)} L${x(b)},${y(b)} L${x(b)},102 Z`;
  const start = Math.max(0, end - 1);
  const desc = compare ? `Force increases from 6 to 8 newtons over 3 to 4 centimetres, then from 8 to 10 newtons over 4 to 5 centimetres.` :
    `Spring compressed ${end} centimetres. Force ${k * CM * end} newtons. Marked interval ${start} to ${end} centimetres. Total work ${work(k,end).toFixed(3)} J. Last centimetre ${slice(k,start,end).toFixed(3)} J.`;
  return <View style={[s.plot, { backgroundColor: p.paper }]} accessible accessibilityRole="image" accessibilityLabel={desc}>
    <Svg aria-hidden width="100%" height={(width <= 370 || height < 640 ? 130 : width < 600 ? 155 : 192) + (compare ? 0 : 24)} viewBox={compare ? '0 0 280 130' : '0 0 280 154'}>
      <SvgText x={9} y={17} fill={p.label} fontFamily={font.bodySemi} fontSize={13}>Force / N</SvgText>
      <SvgText x={246} y={17} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={14}>{k * CM} N per cm</SvgText>
      {[2,4,6].map(n => <Line key={n} x1={x(0)} x2={x(6)} y1={y(n)} y2={y(n)} stroke={p.paperLine} strokeDasharray="3 3" />)}
      {compare ? <>
        <Path d={strip(3,4)} fill={checked ? colors.blue.fill : 'none'} stroke={colors.blue.edge} strokeWidth={2} strokeDasharray="4 2" />
        <Path d={strip(4,5)} fill={checked ? colors.teal.fill : 'none'} stroke={colors.teal.edge} strokeWidth={2} />
      </> : <Path d={strip(start,end)} fill={colors.teal.fill} stroke={colors.teal.edge} strokeWidth={2} />}
      <Path d={`M${x(0)},${y(6)}V102H${x(6)+5}`} fill="none" stroke={p.label} strokeWidth={1.5} />
      <Path d={`M${x(0)},102 L${x(6)},${y(6)}`} fill="none" stroke={p.ink} strokeWidth={2.25} />
      {!compare && <Circle cx={x(end)} cy={y(end)} r={4.5} fill={colors.teal.edge} />}
      {[0,2,4,6].map(n => <SvgText key={n} x={x(0)-5} y={y(n)+4} textAnchor="end" fill={p.label} fontSize={13}>{n*k*CM}</SvgText>)}
      {[0,3,4,5,6].map(n => <SvgText key={n} x={x(n)} y={119} textAnchor="middle" fill={p.ink} fontSize={13}>{n}</SvgText>)}
      <SvgText x={260} y={119} fill={p.label} fontSize={13}>cm</SvgText>
      {!compare && <>
        <SvgText testID="material-reading" x={4} y={148} fill={p.ink} fontFamily={font.bodySemi} fontSize={18}>Total {work(k,end).toFixed(3)} J</SvgText>
        <SvgText testID="material-reading" x={276} y={148} textAnchor="end" fill={colors.teal.edge} fontFamily={font.bodySemi} fontSize={18}>Last cm {slice(k,start,end).toFixed(3)} J</SvgText>
      </>}
    </Svg>
  </View>;
}

export function SpringWorkStrips({ screen, onNext }: { screen: ExploreScreen; onNext: () => void }) {
  const [stage, show] = useState<'measure'|'predict'|'checked'|'why'>('measure');
  const [end, setEnd] = useState(screen.slider.start ?? 3);
  const [moved, setMoved] = useState(false);
  const [pick, choose] = useState<string | null>(null);
  const measure = stage === 'measure', checked = stage === 'checked';
  const k = measure ? (screen.fig as LauncherFig).k : transferK;
  const correct = !!screen.question.options.find(option => option.id === pick)?.correct;
  const status = checked ? correct ? 'correct' : 'incorrect' : undefined;
  const result = () => {
    if (!pick) return;
    if (correct) feedback.right(); else feedback.wrong();
    show('checked');
  };
  return <Frame settleOnOpen stillContent nextPartStatus={status} scrollToTop={stage === 'why' ? 1 : 0} footer={
    checked ? <VerdictButton label={correct ? 'Why?' : 'Back to the model'} resultStatus={status} onPress={() => {
      if (correct) show('why'); else { choose(null); show('measure'); }
    }} /> : stage === 'why' ? <MainButton label="Continue" onPress={onNext} /> :
    <MainButton label={measure ? 'Go to question' : 'Check strip'} disabled={measure ? !moved : !pick}
      onPress={measure ? () => show('predict') : result} />}>
    {stage === 'why' ? <>
      <View style={s.group}><Prompt compact>Same width, different mean force.</Prompt>
        <StripPlot k={transferK} end={5} compare checked /></View>
      <Body style={s.note}>{screen.question.right}</Body>
    </> : <View style={s.group}>
      <Prompt compact>{measure ? 'Compare the last cm at 4 and 5 cm.' : checked ? correct ? 'The taller strip stores more.' : 'Compare both strip heights.' : 'New spring. Which step takes more work?'}</Prompt>
      <StripPlot k={k} end={end} compare={!measure} checked={checked} />
      {measure ? <>
        <Slider compact label={screen.slider.label} min={screen.slider.min} max={screen.slider.max} step={screen.slider.step} tick={1}
          value={end} format={n=>n + ' cm'} formatEnd={n=>String(n)} onChange={n=>{setEnd(n);setMoved(true);}} />
        <Body style={s.note}>{`Marked strip: ${Math.max(0,end-1)}–${end} cm`}</Body>
      </> : checked ? <Body style={s.note} accessibilityLiveRegion="polite">{correct ?
        `${slice(k,3,4).toFixed(2)} J then ${slice(k,4,5).toFixed(2)} J.` : 'Both steps are 1 cm wide. Which has the greater mean force?'}</Body> :
      <View style={s.row}>{[['twice','3–4 cm'],['right','4–5 cm'],['same','Equal']].map(([id,label])=><View key={id} style={s.cell}>
        <ToolButton label={label} toggle selected={pick===id} onPress={()=>{feedback.pick();choose(id);}} />
      </View>)}</View>}
    </View>}
  </Frame>;
}
const s = StyleSheet.create({
  group: { gap: 6 }, plot: { borderRadius: 13, paddingHorizontal: 2 }, row: { flexDirection: 'row', gap: 4 },
  cell: { flex: 1 }, note: { fontSize: 17, lineHeight: 23, fontFamily: font.bodyMedium },
});
