import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G as SvgGroup, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { angleExperiment, complementaryFlights, extraDropEvidence, sampleComplementary } from '@/physics/projectile-lesson';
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
  const ledge = screen.id === 'ledge';
  // This counterfactual is only available after the learner saw both landings.
  // Never score the original prediction against the substituted surface.
  const [levelPreview, setLevelPreview] = useState(false);
  const depth = ledge && !levelPreview ? 4 : 0;
  const [picked, setPicked] = useState<Pick>();
  const [phase, setPhase] = useState<Phase>(0);
  const [hasSeenBoth, setHasSeenBoth] = useState(false);
  const [explained, setExplained] = useState(false);
  const [calculation, setCalculation] = useState(false);
  const { shallow, steep } = complementaryFlights(depth);
  const time = [0, shallow.landingTime, steep.landingTime][phase];
  const sample = sampleComplementary(time, depth);
  const compared = !explained && phase === 2;
  const replaying = !explained && hasSeenBoth && phase !== 2;
  const predictionFeedback = levelPreview ? 'Only the landing height changed.' : depth === 0
    ? picked === 'same' ? 'Correct prediction.' : 'Not quite. They land at the same spot.'
    : picked === 'same' ? 'Not quite. The ground is lower.'
      : picked === '60' ? 'Not quite. 60° lands closer.'
        : 'Correct prediction.';

  function show(next: Phase) {
    setPhase(next);
    if (next === 2) setHasSeenBoth(true);
    feedback.pick();
  }

  const footer = hasSeenBoth
    ? explained
      ? calculation ? { label: 'Hide calculation', onPress: () => setCalculation(false) } : { label: 'Continue', onPress: onNext }
      : { label: 'Read the explanation', onPress: () => { setLevelPreview(false); setPhase(2); setExplained(true); } }
    : phase === 1
      ? { label: 'Step to the next landing', onPress: () => show(2) }
      : { label: 'Step to the first landing', onPress: () => show(1), disabled: picked === undefined };

  return <Frame scrollToTop={calculation ? 4 : explained ? 3 : phase} footer={<MainButton {...footer} />}>
    <View style={styles.block}>
      <Title>{calculation ? 'Calculate the range' : explained ? depth === 0 ? 'Why ranges match' : 'The extra 4 m'
        : compared ? 'Both landed' : replaying ? 'Flight replay' : screen.title}</Title>
      {phase === 0 && !hasSeenBoth && <Body style={styles.question}>{screen.body}</Body>}
    </View>
    {compared ? (
      <View style={[styles.landingSheet, { backgroundColor: p.paper, borderColor: p.line }]}>
        <FlightDiagram depth={depth} phase={phase} time={time} inset />
        <View style={[styles.landingReadings, { borderTopColor: p.line }]} accessibilityLiveRegion="polite">
          {[shallow, steep].map(flight => (
            <Text key={flight.angle} style={[styles.landingReading, { color: p.ink }]}>
              <Text style={[styles.strong, { color: flight === shallow ? p.forceText : p.ink }]}>{flight.angle}°</Text>
              {keepUnits(`  ${fmt(flight.range)} m · ${fmt(flight.landingTime)} s`)}
            </Text>
          ))}
        </View>
      </View>
    ) : !explained && <FlightDiagram depth={depth} phase={phase} time={time} />}
    {!explained && phase === 0 && !hasSeenBoth && <View style={styles.block}>
      <View style={styles.controls}>
        {choices.map(([choice, label]) => <ToolButton key={choice} label={label} selected={picked === choice} onPress={() => setPicked(choice)} />)}
      </View>
    </View>}
    {replaying && <View style={styles.controls}>
      <ToolButton label="Launch" selected={phase === 0} onPress={() => show(0)} />
      <ToolButton label="First landing" selected={phase === 1} onPress={() => show(1)} />
      <ToolButton label="Both landed" onPress={() => show(2)} />
    </View>}
      {!explained && phase === 1 && <View accessibilityLiveRegion="polite">
        <Body style={styles.strong}>{`Shared clock: ${fmt(time)} s`}</Body>
        <Body>{`30°: landed at ${fmt(shallow.range)} m.`}</Body>
        <Body>{`60°: still in the air at ${fmt(sample.steep.x)} m.`}</Body>
      </View>}
      {compared && <View style={styles.comparisonNote} accessibilityLiveRegion="polite">
        <Body style={styles.strong}>{depth === 0 ? 'Same range, different times' : '30° goes farther, 60° lands later'}</Body>
        <Body style={[styles.comparisonFeedback, { color: p.muted }]}>{predictionFeedback}</Body>
        <View style={styles.controls}>
          <ToolButton label="Replay the flight" onPress={() => show(0)} />
          {ledge && <ToolButton label={levelPreview ? '4 m ledge' : 'Level ground'}
            onPress={() => { feedback.pick(); setLevelPreview(!levelPreview); }} />}
        </View>
      </View>}
      {explained && !calculation && (depth === 0 ? <View style={styles.block}>
        <Body>The launches swap horizontal and vertical speeds. Their product stays the same, so the ranges match.</Body>
        <MathDisplay
          expression={[[ 'Range =', fraction(['2', ux, uy], [g]) ]]}
          spoken="Range equals twice the horizontal launch velocity times the vertical launch velocity, divided by g."/>
      </View> : <>
        <ExtraDropDiagram />
        <Body>Both pass launch height on the way down. The 30° ball is slower downwards and faster sideways, so it travels farther over the last 4 m.</Body>
      </>)}
      {calculation && (depth === 0 ? <>
        <Body>At launch height, vertical displacement is zero.</Body>
        <MathDisplay compact
          expression={[[ '0 =', t, '(', uy, '−', fraction([g, t], '2'), ')' ]]}
          spoken="Zero equals time multiplied by the bracket: vertical launch velocity minus g times time divided by two."/>
        <MathDisplay compact
          expression={[[ t, '= 0' ], [ 'or', t, '=', fraction(['2', uy], [g]) ]]}
          spoken="Time is zero at release, or twice the vertical launch velocity divided by g at landing."/>
        <Body>Multiply the landing time by the horizontal speed.</Body>
      </> : <>
        <Body>Set the vertical displacement to −h: the ground is h below launch.</Body>
        <MathDisplay compact
          expression={[[ '−', h, '=', uy, t], ['−', fraction('1', '2'), variable('gt', undefined, '2')]]}
          spoken="Negative h equals vertical launch velocity times time, minus one half times g times time squared."/>
        <MathDisplay compact
          expression={[[ t, '=', fraction([uy, ' ± ', root([variable('u', 'y', '2'), ' + 2', g, h])], [g]) ]]}
          spoken="Time equals vertical launch velocity plus or minus the square root of vertical launch velocity squared plus two g h, all divided by g."/>
        <View style={[styles.readout, { backgroundColor: p.paper, borderColor: p.line }]} accessibilityLiveRegion="polite">
          <Body>For 30°, keep the root after release:</Body>
          <Body>{keepUnits(`t = −${fmt(Math.abs(shallow.otherRoot))} s: before release.`)}</Body>
          <Body style={styles.strong}>{keepUnits(`t = ${fmt(shallow.landingTime)} s: landing.`)}</Body>
        </View>
        <Body>Multiply the full flight time by the horizontal speed to get the total range.</Body>
      </>)}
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

function FlightDiagram({ depth, phase, time, inset = false }: { depth: 0 | 4; phase: Phase; time: number; inset?: boolean }) {
  const { palette: p } = useTheme();
  const now = sampleComplementary(time, depth);
  const curves = phase === 0 ? [] : (['shallow', 'steep'] as const).map(key => {
    const end = now[key].time;
    const points = Array.from({ length: 31 }, (_, i) => sampleComplementary(end * i / 30, depth)[key]);
    return points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(point.x)} ${y(point.y, depth)}`).join(' ');
  });
  const start = y(0, depth);
  const location = depth === 0 ? 'The start and finish are on the same level.' : 'The launch point is on a ledge 4 metres above the ground.';
  const accessible = phase === 0
    ? `${location} Both balls start there at ${angleExperiment.speed} metres per second, at 30 and 60 degrees above the horizontal.`
    : `${location} At ${fmt(time)} seconds, the 30 degree ball has landed. The 60 degree ball ${now.steep.landed ? 'has also landed' : 'is still in the air'}.`;
  return <View style={[styles.trace, !inset && styles.sheet, { backgroundColor: p.paper, borderColor: p.line }]}
      accessible accessibilityRole="image" accessibilityLabel={accessible}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} aria-hidden={true}>
      {phase !== 0 && <>
        <Line x1={14} y1={17} x2={36} y2={17} stroke={p.force} strokeWidth={4} />
        <SvgText x={43} y={24} fill={p.forceText} fontFamily={font.bodyBold} fontSize={22}>30°</SvgText>
        <Line x1={107} y1={17} x2={132} y2={17} stroke={p.ink} strokeWidth={3.4} strokeDasharray="5 3" />
        <SvgText x={139} y={24} fill={p.ink} fontFamily={font.bodyBold} fontSize={22}>60°</SvgText>
      </>}
      {depth > 0 && phase !== 0 && <SvgText x={width - 11} y={24} textAnchor="end" fill={p.ink}
        fontFamily={font.bodyBold} fontSize={22}>4 m ledge</SvgText>}
      <Rect x={0} y={ground} width={width} height={height - ground} fill={p.drawFill} />
      {depth > 0 && <>
        <Rect x={0} y={start} width={ox} height={ground - start} fill={p.drawFill} />
        <Path d={`M 0 ${start} H ${ox} V ${ground}`} fill="none" stroke={p.muted} strokeWidth={2} />
      </>}
      <Line x1={depth > 0 ? ox : 0} y1={ground} x2={width} y2={ground} stroke={p.muted} strokeWidth={2} />
      <SvgText x={width - 11} y={height - 10} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>Ground</SvgText>
      <SvgText x={ox + 5} y={start + 20} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>Launch</SvgText>
      {phase === 0 ? <>
        {angleExperiment.angles.map((degrees, i) => {
          const a = degrees * Math.PI / 180;
          const dx = Math.cos(a), dy = -Math.sin(a);
          const tipX = ox + 94 * dx, tipY = start + 94 * dy;
          const backX = tipX - 15 * dx, backY = tipY - 15 * dy;
          const color = i === 0 ? p.force : p.ink;
          return <SvgGroup key={degrees}>
            <Line x1={ox} y1={start} x2={backX} y2={backY} stroke={color}
              strokeWidth={4} strokeDasharray={i === 0 ? undefined : '6 4'} />
            <Path d={`M${tipX} ${tipY}L${backX - dy * 6} ${backY + dx * 6}L${backX + dy * 6} ${backY - dx * 6}Z`} fill={color} />
            <SvgText x={tipX + 10} y={tipY + 9} fill={i === 0 ? p.forceText : p.ink}
              fontFamily={font.bodyBold} fontSize={24}>{degrees + '°'}</SvgText>
          </SvgGroup>;
        })}
        <Circle cx={ox} cy={start} r={4} fill={p.ink} />
      </> : <>
        <Path d={curves[0]} stroke={p.force} strokeWidth={4} fill="none" />
        <Path d={curves[1]} stroke={p.ink} strokeWidth={3.4} strokeDasharray="6 4" fill="none" />
        <Circle cx={x(now.shallow.x)} cy={y(now.shallow.y, depth)} r={6} fill={p.force} />
        <Circle cx={x(now.steep.x)} cy={y(now.steep.y, depth)} r={now.steep.landed && depth === 0 ? 3 : 5} fill={p.paper} stroke={p.ink} strokeWidth={2} />
      </>}
    </Svg>
  </View>;
}

function ExtraDropDiagram() {
  const { palette: p } = useTheme();
  const { rangeAtLaunchHeight, shallow, steep } = extraDropEvidence;
  const left = 32, top = 41, ground = 118;
  const x = (range: number) => left + range * 48;
  const y = (height: number) => top - height * (ground - top) / 4;
  const strokes = [
    { key: 'shallow', ...shallow, mark: 30, color: p.force, textColor: p.forceText, row: 142 },
    { key: 'steep', ...steep, mark: 60, color: p.ink, textColor: p.ink, row: 166 },
  ] as const;
  const description = `The extra drop only. Both pass launch height at ${fmt(rangeAtLaunchHeight)} metres horizontally from the start, at different times. The 30 degree ball falls the extra 4 metres in ${fmt(shallow.extraTime)} seconds and travels another ${fmt(shallow.extraRange)} metres. The 60 degree ball falls the extra 4 metres in ${fmt(steep.extraTime)} seconds and travels another ${fmt(steep.extraRange)} metres.`;
  return <View style={[styles.sheet, { aspectRatio: 300 / 181, backgroundColor: p.paper, borderColor: p.line }]}
      accessible accessibilityRole="image" accessibilityLabel={description}>
    <Svg width="100%" height="100%" viewBox="0 0 300 181" aria-hidden={true}>
      <SvgText x={left} y={26} fill={p.ink} fontFamily={font.bodySemi} fontSize={14}>
        {keepUnits(`At launch height · ${fmt(rangeAtLaunchHeight)} m from start`)}
      </SvgText>
      <Path d={`M${left} ${top}H287 M${left} ${ground}H287 M${left} ${top}V${ground}`}
        fill="none" stroke={p.muted} strokeWidth={1} strokeDasharray="3 4" />
      {strokes.map(arc => {
        const endX = x(arc.extraRange);
        const dash = arc.key === 'steep' ? '6 4' : undefined;
        const curve = Array.from({ length: 19 }, (_, i) => {
          const point = sampleComplementary(arc.startTime + arc.extraTime * i / 18, 4)[arc.key];
          return `${i === 0 ? 'M' : 'L'}${x(point.x - rangeAtLaunchHeight)} ${y(point.y)}`;
        }).join(' ');
        return <SvgGroup key={arc.key}>
          <Path d={curve} stroke={arc.color} strokeWidth={3} strokeDasharray={dash} fill="none" />
          <Circle cx={endX} cy={ground} r={4.5} fill={arc.key === 'steep' ? p.paper : arc.color} stroke={arc.color} strokeWidth={2} />
          <Line x1={left} x2={endX} y1={arc.row} y2={arc.row} stroke={arc.color} strokeWidth={2} strokeDasharray={dash} />
          <Line x1={endX} x2={endX} y1={ground + 6} y2={arc.row + 3} stroke={arc.color} strokeWidth={1} strokeDasharray="2 3" />
          <SvgText x={left + 3} y={arc.row - 6} fill={arc.textColor} fontFamily={font.bodyBold} fontSize={15}>
            {keepUnits(`${arc.mark}°  +${fmt(arc.extraRange)} m`)}
          </SvgText>
          <SvgText x={289} y={arc.row - 6} textAnchor="end" fill={arc.textColor} fontFamily={font.bodySemi} fontSize={15}>
            {keepUnits(`${fmt(arc.extraTime)} s extra`)}
          </SvgText>
        </SvgGroup>;
      })}
      <Circle cx={left} cy={top} r={4} fill={p.ink} />
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  question: { fontSize: 18, lineHeight: 24 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  readout: { borderWidth: 1, borderRadius: radius.m, padding: 12, gap: 5 },
  trace: { width: '100%', aspectRatio: width / height },
  sheet: { width: '100%', aspectRatio: width / height, borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
  landingSheet: { borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
  landingReadings: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 5, paddingHorizontal: 12 },
  landingReading: { fontFamily: font.body, fontSize: 17, lineHeight: 21, fontVariant: ['tabular-nums'] },
  comparisonNote: { gap: 5 },
  comparisonFeedback: { fontSize: 16, lineHeight: 21 },
  strong: { fontFamily: font.bodySemi },
});
