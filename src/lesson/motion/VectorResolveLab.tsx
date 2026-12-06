import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { forceExample } from '@/physics/vector-lesson';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

type Axis = 'east' | 'north';
type Prediction = Axis | 'same' | 'change';
const { magnitude, components, references } = forceExample;
const numberLabel = (value: number) => Number(value.toFixed(2)).toString();
const east = numberLabel(components.east);
const north = numberLabel(components.north);

export function VectorResolveLab({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const relabel = screen.id === 'relabel';
  const [picked, setPicked] = useState<Prediction>();
  const [wrong, setWrong] = useState<Prediction>();
  const [predicted, setPredicted] = useState(false);
  const [compared, setCompared] = useState(false);
  const [reference, setReference] = useState<Axis>('east');
  const revealed = relabel ? compared : predicted;
  const angle = references.find(item => item.from === reference)!.degrees;
  const choices: [Prediction, string][] = relabel ? [['same', 'Stay the same'], ['change', 'Change']] : [['east', 'East component'], ['north', 'North component']];
  const result = relabel
    ? 'Only the marked angle moved. The arrow and both of its perpendicular parts stayed put.'
    : 'The east leg touches the 30° angle. It is adjacent, so use cosine for east and sine for the opposite north leg.';

  function choose(choice: Prediction) {
    setPicked(choice);
    setWrong(undefined);
    feedback.pick();
  }

  function check() {
    if (!picked) return;
    if (picked === (relabel ? 'same' : 'east')) {
      setPredicted(true);
      feedback.right();
    } else {
      setWrong(picked);
      feedback.wrong();
    }
  }

  function markFrom(axis: Axis) {
    setReference(axis);
    if (axis === 'north') setCompared(true);
    feedback.pick();
  }

  const footer = revealed
    ? { label: 'Continue', onPress: onNext }
    : predicted
      ? { label: 'Mark angle from north', onPress: () => markFrom('north') }
      : { label: 'Check prediction', onPress: check, disabled: picked === undefined || wrong === picked };

  return <Frame footer={<MainButton {...footer} />}>
    <View style={styles.scene}>
      <Title>{screen.title}</Title>
      <Body style={{ color: p.muted }}>{screen.body}</Body>
      <ForceDiagram reference={reference} reveal={revealed} />
      {!predicted && <View style={styles.block}>
        <Body>{relabel
          ? 'If we measure the angle from north instead, what happens to the components?'
          : 'Which component is adjacent to the marked angle?'}</Body>
        <View style={styles.controls}>
          {choices.map(([choice, label]) => <ToolButton key={choice} label={label} selected={picked === choice} onPress={() => choose(choice)} />)}
        </View>
        {wrong && <View accessibilityLiveRegion="polite">
          <Body style={{ color: p.badText }}>{relabel
            ? 'Picture holding the arrow still. If just the starting axis of the angle moves, do the tip and its dashed guides move?'
            : 'Follow the little angle arc from the force arrow to an axis. The adjacent leg is on the axis the arc touches.'}</Body>
        </View>}
      </View>}
      {relabel && predicted && !compared && <View accessibilityLiveRegion="polite">
        <Body>Good prediction. Now mark the angle from north and compare the dashed guides.</Body>
      </View>}
      {revealed && <View style={styles.block}>
        {relabel && <View style={styles.controls}>
          <ToolButton label="Angle from east" selected={reference === 'east'} onPress={() => markFrom('east')} />
          <ToolButton label="Angle from north" selected={reference === 'north'} onPress={() => markFrom('north')} />
        </View>}
        <View style={[styles.readout, { backgroundColor: p.paper, borderColor: p.line }]} accessibilityLiveRegion="polite">
          <Body style={styles.strong}>{`East: ${magnitude} ${reference === 'east' ? 'cos' : 'sin'} ${angle}° ≈ ${east} N`}</Body>
          <Body style={styles.strong}>{`North: ${magnitude} ${reference === 'north' ? 'cos' : 'sin'} ${angle}° = ${north} N`}</Body>
          <Body>{`${result} These are parts of one force, not two extra forces.`}</Body>
        </View>
      </View>}
    </View>
  </Frame>;
}

const width = 288;
const height = 201;
const ox = 49;
const oy = 158;
const scale = 17;
const tx = ox + scale * components.east;
const ty = oy - scale * components.north;
const r = 51;
const tipAngle = Math.atan2(components.north, components.east);
const dx = ox + r * Math.cos(tipAngle);
const dy = oy - r * Math.sin(tipAngle);
const arrowBackX = tx - 12 * Math.cos(tipAngle);
const arrowBackY = ty + 12 * Math.sin(tipAngle);
const wingX = 5 * Math.sin(tipAngle);
const wingY = 5 * Math.cos(tipAngle);

function ForceDiagram({ reference, reveal }: { reference: Axis; reveal: boolean }) {
  const { palette: p } = useTheme();
  const fromEast = reference === 'east';
  const degrees = references.find(item => item.from === reference)!.degrees;
  const labelAngle = fromEast ? tipAngle / 2 : (Math.PI / 2 + tipAngle) / 2;
  const labelRadius = 75;
  const arc = fromEast
    ? `M ${dx} ${dy} A ${r} ${r} 0 0 1 ${ox + r} ${oy}`
    : `M ${ox} ${oy - r} A ${r} ${r} 0 0 1 ${dx} ${dy}`;

  return <View style={[styles.sheet, { backgroundColor: p.paper, borderColor: p.line }]} accessible accessibilityRole="image"
    accessibilityLabel={`Equal-scale force diagram. One 12 newton arrow starts at the intersection of the east and north axes, pointing ${degrees} degrees ${fromEast ? 'north of east' : 'east of north'}. The marked arc touches the ${reference} axis. Dashed guides join the arrow tip to both axes.${reveal ? ` Its parts are ${east} newtons east and ${north} newtons north.` : ''}`}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} aria-hidden={true}>
      <Path d={`M ${ox} 38 V ${oy} H 266 M ${ox - 4} 44 L ${ox} 38 L ${ox + 4} 44 M 260 ${oy - 4} L 266 ${oy} L 260 ${oy + 4}`}
        fill="none" stroke={p.muted} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={`M ${ox} ${ty} H ${tx} V ${oy}`} fill="none" stroke={p.faint} strokeWidth={1.2} strokeDasharray="4 4" />
      {reveal && <>
        <Line x1={ox} y1={oy} x2={tx} y2={oy} stroke={fromEast ? p.force : p.muted} strokeWidth={fromEast ? 3.2 : 2.2} />
        <Line x1={ox} y1={oy} x2={ox} y2={ty} stroke={!fromEast ? p.force : p.muted} strokeWidth={!fromEast ? 3.2 : 2.2} />
      </>}
      <Path d={arc} fill="none" stroke={p.force} strokeWidth={2} />
      <Line x1={ox} y1={oy} x2={tx} y2={ty} stroke={p.force} strokeWidth={3.5} />
      <Path d={`M ${tx} ${ty} L ${arrowBackX - wingX} ${arrowBackY - wingY} L ${arrowBackX + wingX} ${arrowBackY + wingY} Z`} fill={p.force} />
      <Circle cx={ox} cy={oy} r={3.1} fill={p.draw} />
      <SvgText x={ox + labelRadius * Math.cos(labelAngle)} y={oy - labelRadius * Math.sin(labelAngle) + 4}
        textAnchor="middle" fill={p.forceText} fontFamily={font.monoBold} fontSize={17}>{degrees}°</SvgText>
      <SvgText x={ox + 104} y={oy - 85} textAnchor="middle" fill={p.forceText} fontFamily={font.monoBold} fontSize={17}>{magnitude} N</SvgText>
      <SvgText x={width - 13} y={oy + 22} textAnchor="end" fill={p.ink} fontFamily={font.monoBold} fontSize={17}>East</SvgText>
      <SvgText x={ox + 11} y={42} fill={p.ink} fontFamily={font.monoBold} fontSize={17}>North</SvgText>
      {reveal && <>
        <SvgText x={(ox + tx) / 2} y={oy + 22} textAnchor="middle" fill={p.ink} fontFamily={font.mono} fontSize={16}>{east} N</SvgText>
        <SvgText x={ox - 6} y={(oy + ty) / 2} textAnchor="end" fill={p.ink} fontFamily={font.mono} fontSize={16}>{north} N</SvgText>
      </>}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  scene: { gap: 14 },
  block: { gap: 8 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sheet: { width: '100%', maxWidth: 620, aspectRatio: width / height, alignSelf: 'center', borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
  readout: { borderWidth: 1, borderRadius: radius.m, padding: 12, gap: 5 },
  strong: { fontFamily: font.bodySemi },
});
