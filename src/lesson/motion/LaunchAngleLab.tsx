import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { angleExperiment, complementaryFlights, sampleComplementary } from '@/physics/projectile-lesson';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { fraction, root, variable } from '../math';
import { MathDisplay } from '../MathDisplay';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

type Pick = '30' | 'same' | '60';
type Phase = 0 | 1 | 2;
const choices: [Pick, string][] = [['30', '30°'], ['same', 'Same range'], ['60', '60°']];
const fmt = (n: number) => n.toFixed(2);

const ux = variable('u', 'x');
const uy = variable('u', 'y');
const t = variable('t');
const g = variable('g');
const h = variable('h');

export function LaunchAngleLab({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const depth = screen.id === 'ledge' ? 4 : 0;
  const [picked, setPicked] = useState<Pick>();
  const [phase, setPhase] = useState<Phase>(0);
  const [hasSeenBoth, setHasSeenBoth] = useState(false);
  const [explained, setExplained] = useState(false);
  const [calculation, setCalculation] = useState(false);
  const { shallow, steep } = complementaryFlights(depth);
  const time = [0, shallow.landingTime, steep.landingTime][phase];
  const sample = sampleComplementary(time, depth);
  const result = depth === 0
    ? 'The launches swap horizontal and vertical speeds. Their product stays the same, so the ranges match.'
    : '60° lands later. 30° goes farther because it is faster sideways.';

  function show(next: Phase) {
    setPhase(next);
    if (next === 2) setHasSeenBoth(true);
    feedback.pick();
  }

  const footer = hasSeenBoth
    ? explained
      ? calculation ? { label: 'Hide calculation', onPress: () => setCalculation(false) } : { label: 'Continue', onPress: onNext }
      : { label: 'Read the explanation', onPress: () => { setPhase(2); setExplained(true); } }
    : phase === 1
      ? { label: 'Step to the next landing', onPress: () => show(2) }
      : { label: 'Step to the first landing', onPress: () => show(1), disabled: picked === undefined };

  return <Frame scrollToTop={explained ? calculation ? undefined : 3 : phase} endInView={calculation ? 2 : undefined} footer={<MainButton {...footer} />}>
    <View style={styles.block}>
      <Title>{calculation ? 'Calculate the range' : explained ? depth === 0 ? 'Why ranges match' : 'Time to land' : screen.title}</Title>
      {phase === 0 && !hasSeenBoth && <Body style={{ color: p.muted }}>{screen.body}</Body>}
    </View>
    {!explained && <View style={styles.block}>
      <FlightDiagram depth={depth} phase={phase} time={time} />
      {phase === 0 && !hasSeenBoth && <View style={styles.block}>
        <Body>Which ball will land farther from the launch point?</Body>
        <View style={styles.controls}>
          {choices.map(([choice, label]) => <ToolButton key={choice} label={label} selected={picked === choice} onPress={() => setPicked(choice)} />)}
        </View>
      </View>}
      {hasSeenBoth && !explained && <View style={styles.controls}>
        <ToolButton label="Launch" selected={phase === 0} onPress={() => show(0)} />
        <ToolButton label="First landing" selected={phase === 1} onPress={() => show(1)} />
        <ToolButton label="Both landed" selected={phase === 2} onPress={() => show(2)} />
      </View>}
    </View>}
      {phase === 1 && !hasSeenBoth && <View accessibilityLiveRegion="polite">
        <Body style={styles.strong}>{`Shared clock: ${fmt(time)} s`}</Body>
        <Body>{`30°: landed at ${fmt(shallow.range)} m.`}</Body>
        <Body>{`60°: still in the air at ${fmt(sample.steep.x)} m.`}</Body>
      </View>}
      {hasSeenBoth && !explained && <View style={styles.block}>
        <View style={[styles.readout, { backgroundColor: p.paper, borderColor: p.line }]} accessibilityLiveRegion="polite">
          <Body style={styles.strong}>{depth === 0 ? 'Same range, different times' : '30° goes farther, 60° lands later'}</Body>
          <Body>{picked === (depth === 0 ? 'same' : '30')
            ? 'The landing points match your prediction.'
            : picked === 'same'
              ? 'You predicted equal range, but the 30° ball lands farther.'
              : `You predicted ${picked}° would land farther, but ${depth === 0 ? 'the balls land at the same spot' : 'the 30° ball lands farther'}.`}</Body>
          <Body>{`30°: ${fmt(shallow.range)} m in ${fmt(shallow.landingTime)} s. 60°: ${fmt(steep.range)} m in ${fmt(steep.landingTime)} s.`}</Body>
        </View>
      </View>}
      {explained && !calculation && <View style={styles.block}>
        <Body>{result}</Body>
        {depth === 0 ? <MathDisplay
          expression={[[ 'Range =', fraction(['2', ux, uy], [g]) ]]}
          spoken="Range equals twice the horizontal launch velocity times the vertical launch velocity, divided by g."/>
          : <MathDisplay
            expression={[[`−${depth} m =`, uy, t], ['−', fraction('1', '2'), variable('gt', undefined, '2')]]}
            spoken={`Negative ${depth} metres equals vertical launch velocity times time, minus one half times g times time squared.`}/>}
        {depth !== 0 && <Body>Use the time after release.</Body>}
      </View>}
        {calculation && <View style={[styles.readout, { backgroundColor: p.paper, borderColor: p.line }]} accessibilityLiveRegion="polite">
          {depth === 0 ? <>
            <Body>At launch height, vertical displacement is zero.</Body>
            <MathDisplay compact
              expression={[[ '0 =', t, '(', uy, '−', fraction([g, t], '2'), ')' ]]}
              spoken="Zero equals time multiplied by the bracket: vertical launch velocity minus g times time divided by two."/>
            <MathDisplay compact
              expression={[[ t, '= 0' ], [ 'or', t, '=', fraction(['2', uy], [g]) ]]}
              spoken="Time is zero at release, or twice the vertical launch velocity divided by g at landing."/>
            <Body>Multiply the landing time by the horizontal speed.</Body>
          </> : <>
            <Body>If the ground is h below launch, set the vertical displacement to −h.</Body>
            <MathDisplay compact
              expression={[[ t, '=', fraction([uy, ' ± ', root([variable('u', 'y', '2'), ' + 2', g, h])], [g]) ]]}
              spoken="Time equals vertical launch velocity plus or minus the square root of vertical launch velocity squared plus two g h, all divided by g."/>
            <Body>For the 30° launch, that gives two times:</Body>
            <Body>{keepUnits(`t = −${fmt(Math.abs(shallow.otherRoot))} s: before release.`)}</Body>
            <Body style={styles.strong}>{keepUnits(`t = ${fmt(shallow.landingTime)} s: use this for landing.`)}</Body>
            <Body>Multiply that time by the horizontal speed to get the range.</Body>
          </>}
        </View>}
      {explained && !calculation && <View style={styles.controls}>
        <ToolButton label="Show calculation" onPress={() => setCalculation(true)} />
      </View>}
  </Frame>;
}

const width = 300;
const height = 190;
const ox = 38;
const ground = 159;
const scale = 13;
const x = (metres: number) => ox + scale * metres;
const y = (metres: number, depth: number) => ground - scale * (metres + depth);

function FlightDiagram({ depth, phase, time }: { depth: 0 | 4; phase: Phase; time: number }) {
  const { palette: p } = useTheme();
  const now = sampleComplementary(time, depth);
  const curves = (['shallow', 'steep'] as const).map(key => {
    const end = now[key].time;
    const points = Array.from({ length: 31 }, (_, i) => sampleComplementary(end * i / 30, depth)[key]);
    return points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(point.x)} ${y(point.y, depth)}`).join(' ');
  });
  const start = y(0, depth);
  const location = depth === 0 ? 'The start and finish are on the same level.' : 'The launch point is on a ledge 4 metres above the ground.';
  const accessible = phase === 0
    ? `${location} Both balls start there at ${angleExperiment.speed} metres per second, at 30 and 60 degrees above the horizontal.`
    : `${location} At ${fmt(time)} seconds, the 30 degree ball has landed. The 60 degree ball ${now.steep.landed ? 'has also landed' : 'is still in the air'}.`;
  return <View style={[styles.sheet, { backgroundColor: p.paper, borderColor: p.line }]} accessible accessibilityRole="image" accessibilityLabel={accessible}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} aria-hidden={true}>
      <Line x1={14} y1={16} x2={36} y2={16} stroke={p.force} strokeWidth={3} />
      <SvgText x={42} y={21} fill={p.forceText} fontFamily={font.bodyBold} fontSize={16}>30°</SvgText>
      <Line x1={110} y1={16} x2={132} y2={16} stroke={p.ink} strokeWidth={2.5} strokeDasharray="5 3" />
      <SvgText x={138} y={21} fill={p.ink} fontFamily={font.bodyBold} fontSize={16}>60°</SvgText>
      <Rect x={0} y={ground} width={width} height={height - ground} fill={p.drawFill} />
      {depth > 0 && <>
        <Rect x={0} y={start} width={ox} height={ground - start} fill={p.drawFill} />
        <Path d={`M 0 ${start} H ${ox} V ${ground}`} fill="none" stroke={p.muted} strokeWidth={2} />
        <SvgText x={ox - 3} y={ground - 18} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>4 m</SvgText>
      </>}
      <Line x1={depth > 0 ? ox : 0} y1={ground} x2={width} y2={ground} stroke={p.muted} strokeWidth={2} />
      <SvgText x={width - 11} y={height - 10} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>Ground</SvgText>
      <SvgText x={ox + 5} y={start + 20} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>Launch</SvgText>
      {phase === 0 ? <>
        <Line x1={ox} y1={start} x2={ox + 34 * Math.cos(Math.PI / 6)} y2={start - 34 * Math.sin(Math.PI / 6)} stroke={p.force} strokeWidth={3} />
        <Line x1={ox} y1={start} x2={ox + 34 * Math.cos(Math.PI / 3)} y2={start - 34 * Math.sin(Math.PI / 3)} stroke={p.ink} strokeWidth={2.5} strokeDasharray="5 4" />
        <SvgText x={ox + 37} y={start - 12} fill={p.forceText} fontFamily={font.bodyBold} fontSize={16}>30°</SvgText>
        <SvgText x={ox + 16} y={start - 36} fill={p.ink} fontFamily={font.bodyBold} fontSize={16}>60°</SvgText>
        <Circle cx={ox} cy={start} r={4} fill={p.ink} />
      </> : <>
        <Path d={curves[0]} stroke={p.force} strokeWidth={3} fill="none" />
        <Path d={curves[1]} stroke={p.ink} strokeWidth={2.5} strokeDasharray="6 4" fill="none" />
        <Circle cx={x(now.shallow.x)} cy={y(now.shallow.y, depth)} r={6} fill={p.force} />
        <Circle cx={x(now.steep.x)} cy={y(now.steep.y, depth)} r={now.steep.landed && depth === 0 ? 3 : 5} fill={p.paper} stroke={p.ink} strokeWidth={2} />
      </>}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  readout: { borderWidth: 1, borderRadius: radius.m, padding: 12, gap: 5 },
  sheet: { width: '100%', aspectRatio: width / height, borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
  strong: { fontFamily: font.bodySemi },
});
