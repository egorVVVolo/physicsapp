import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { forceExample, vectorFromAngle, type AngleReference } from '@/physics/vector-lesson';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

type Prediction = AngleReference | 'same' | 'change';
const { magnitude, references } = forceExample;
const numberLabel = (value: number) => Number(value.toFixed(2)).toString();
const turns = [references[0].degrees, 45, 60] as const;
type Turn = typeof turns[number];
const equalLengths = ({ east, north }: ReturnType<typeof vectorFromAngle>) => Math.abs(east - north) < 1e-8;
const reading = (value: number) => `${Math.abs(value - Math.round(value)) < 1e-10 ? '=' : '≈'} ${numberLabel(value)} N`;

export function VectorResolveLab({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const relabel = screen.id === 'relabel';
  const [picked, setPicked] = useState<Prediction>();
  const [wrong, setWrong] = useState<Prediction>();
  const [predicted, setPredicted] = useState(false);
  const [balanced, setBalanced] = useState(false);
  const [compared, setCompared] = useState(false);
  const [reference, setReference] = useState<AngleReference>('east');
  const [direction, setDirection] = useState<Turn>(turns[0]);
  const revealed = relabel ? compared : predicted;
  const angle = reference === 'east' ? direction : 90 - direction;
  const components = vectorFromAngle(magnitude, direction);
  const choices: [Prediction, string][] = relabel ? [['same', 'Stay the same'], ['change', 'Change']] : [['east', 'East'], ['north', 'North']];
  const result = relabel
    ? `Cosine now gives ${reference}. Both lengths stay fixed.`
    : equalLengths(components) ? 'Halfway between the axes, the projections match.'
    : direction === 60 ? balanced ? 'The lengths swap from 30°. The pull is still 12 N.'
      : 'North is longer now. Find the angle where they match.'
    : balanced ? 'Back at 30°, east is longer. The pull stays 12 N.'
    : 'East is longer. Turn the pull to make both parts equal.';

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

  function markFrom(axis: AngleReference) {
    setReference(axis);
    if (axis === 'north') setCompared(true);
    feedback.pick();
  }

  const footer = revealed
    ? { label: 'Continue', onPress: onNext, disabled: !relabel && !balanced }
    : predicted
      ? { label: 'Mark angle from north', onPress: () => markFrom('north') }
      : { label: 'Check prediction', onPress: check, disabled: picked === undefined || wrong === picked };

  // Keep the vector and its prediction together. The labels already give 12 N,
  // both axes and the reference angle; a second paragraph repeating them wastes
  // the space needed by the two choices on a small phone.
  const title = revealed ? (relabel ? 'Same pull, new arc' : 'Turn the pull')
    : relabel ? 'The original pull' : 'One pull, two parts';
  const ask = relabel ? 'Measure from north instead. Do the two components change?'
    : 'Which component is 12 cos 30° in newtons?';
  const cue = wrong ? (relabel
    ? 'The pull stays fixed. Would either dashed guide move?'
    : 'Cosine gives the adjacent side. Which axis touches the 30° arc?') : ask;
  return <Frame scrollToTop={revealed ? 2 : predicted ? 1 : 0} footer={<MainButton {...footer} resultStatus={predicted ? 'correct' : wrong ? 'incorrect' : undefined} />}>
    <Title>{title}</Title>
    <View style={styles.block}>
      <ForceDiagram reference={reference} angle={angle} reveal={revealed} components={components} />
      {revealed && <View style={styles.controls}>
        {relabel ? <>
          <ToolButton label="From east" selected={reference === 'east'} toggle onPress={() => markFrom('east')}/>
          <ToolButton label="From north" selected={reference === 'north'} toggle onPress={() => markFrom('north')}/>
        </> : turns.map(value => <ToolButton key={value} label={value + '°'} selected={direction === value} toggle
          onPress={() => {
            setDirection(value);
            if (!balanced && equalLengths(vectorFromAngle(magnitude, value))) {
              setBalanced(true);
              feedback.right();
            } else feedback.pick();
          }} />)}
      </View>}
    </View>
    {!predicted && <View style={styles.block}>
      {cue && <Body accessibilityLiveRegion="polite" style={{color:wrong ? p.badText : p.ink}}>{cue}</Body>}
      <View style={styles.controls}>
        {choices.map(([choice,label]) => <ToolButton key={choice} label={label} selected={picked === choice} onPress={() => choose(choice)}/>)}
      </View>
    </View>}
    {relabel && predicted && !compared &&
      <Body accessibilityLiveRegion="polite">Keep the force still. Now measure its angle from north.</Body>}
    {revealed && <View style={styles.block} accessibilityLiveRegion="polite">
      <Body style={styles.strong}>{`East  ${magnitude} ${reference === 'east' ? 'cos' : 'sin'} ${angle}° ${reading(components.east)}`}</Body>
      <Body style={styles.strong}>{`North  ${magnitude} ${reference === 'north' ? 'cos' : 'sin'} ${angle}° ${reading(components.north)}`}</Body>
      <Body style={styles.explanation}>{result}</Body>
    </View>}
  </Frame>;
}

const width = 288;
const height = 190;
const ox = 68;
const oy = 155;
const scale = 12.5;
const r = 42;

function ForceDiagram({ reference, angle: degrees, components, reveal }: {
  reference: AngleReference; angle: number; components: typeof forceExample.components; reveal: boolean;
}) {
  const { palette: p } = useTheme();
  const east = numberLabel(components.east);
  const north = numberLabel(components.north);
  const tx = ox + scale * components.east;
  const ty = oy - scale * components.north;
  const tipAngle = Math.atan2(components.north, components.east);
  const dx = ox + r * Math.cos(tipAngle);
  const dy = oy - r * Math.sin(tipAngle);
  const arrowBackX = tx - 15 * Math.cos(tipAngle);
  const arrowBackY = ty + 15 * Math.sin(tipAngle);
  const wingX = 6.5 * Math.sin(tipAngle);
  const wingY = 6.5 * Math.cos(tipAngle);
  const fromEast = reference === 'east';
  // The left gutter fits the 6 N reading, not both a decimal and its unit.
  // Put the longer value above the horizontal projection guide, away from the arc.
  const northAboveGuide = north.length > 1;
  const labelAngle = fromEast ? tipAngle / 2 : (Math.PI / 2 + tipAngle) / 2;
  const labelRadius = 67;
  const arc = fromEast
    ? `M ${dx} ${dy} A ${r} ${r} 0 0 1 ${ox + r} ${oy}`
    : `M ${ox} ${oy - r} A ${r} ${r} 0 0 1 ${dx} ${dy}`;

  return <View style={[styles.sheet, { backgroundColor: p.paper, borderColor: p.line }]} accessible accessibilityRole="image"
    accessibilityLabel={`Equal-scale force diagram. One ${magnitude} newton arrow starts at the intersection of the east and north axes, pointing ${degrees} degrees ${fromEast ? 'north of east' : 'east of north'}. The marked arc touches the ${reference} axis. Dashed guides join the arrow tip to both axes.${reveal ? ` Its parts are ${east} newtons east and ${north} newtons north.` : ''}`}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} aria-hidden={true}>
      <Path d={`M ${ox} 10 V ${oy} H 266 M ${ox - 4} 16 L ${ox} 10 L ${ox + 4} 16 M 260 ${oy - 4} L 266 ${oy} L 260 ${oy + 4}`}
        fill="none" stroke={p.muted} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={`M ${ox} ${ty} H ${tx} V ${oy}`} fill="none" stroke={p.faint} strokeWidth={1.2} strokeDasharray="4 4" />
      {reveal && <>
        <Line x1={ox} y1={oy} x2={tx} y2={oy} stroke={fromEast ? p.force : p.muted} strokeWidth={fromEast ? 4.4 : 2.7} />
        <Line x1={ox} y1={oy} x2={ox} y2={ty} stroke={!fromEast ? p.force : p.muted} strokeWidth={!fromEast ? 4.4 : 2.7} />
        {equalLengths(components) && <Path
          d={`M ${(ox + tx) / 2} ${oy - 7} v 14 M ${ox - 7} ${(oy + ty) / 2} h 14`}
          stroke={p.ink} strokeWidth={2.5} strokeLinecap="round" fill="none" />}
      </>}
      <Path d={arc} fill="none" stroke={p.force} strokeWidth={2} />
      <Line x1={ox} y1={oy} x2={tx} y2={ty} stroke={p.force} strokeWidth={4.6} />
      <Path d={`M ${tx} ${ty} L ${arrowBackX - wingX} ${arrowBackY - wingY} L ${arrowBackX + wingX} ${arrowBackY + wingY} Z`} fill={p.force} />
      <Circle cx={ox} cy={oy} r={3.1} fill={p.draw} />
      <SvgText x={ox + labelRadius * Math.cos(labelAngle)} y={oy - labelRadius * Math.sin(labelAngle) + 4}
        textAnchor="middle" fill={p.forceText} fontFamily={font.bodyBold} fontSize={22}>{degrees}°</SvgText>
      <SvgText x={tx + 10} y={ty + 4} fill={p.forceText} fontFamily={font.bodyBold} fontSize={23}>{magnitude} N</SvgText>
      <SvgText x={width - 13} y={oy + 22} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={19}>East</SvgText>
      <SvgText x={ox - 10} y={24} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={19}>North</SvgText>
      {reveal && <>
        <SvgText x={(ox + tx) / 2} y={oy + 22} textAnchor="middle" fill={p.ink} fontFamily={font.bodyBold} fontSize={21}>{east} N</SvgText>
        <SvgText x={northAboveGuide ? ox + 7 : ox - 6} y={northAboveGuide ? Math.max(23, ty - 8) : (oy + ty) / 2}
          textAnchor={northAboveGuide ? 'start' : 'end'} fill={p.ink} fontFamily={font.bodyBold} fontSize={20}>{north} N</SvgText>
      </>}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sheet: { width: '100%', maxWidth: 620, aspectRatio: width / height, alignSelf: 'center', borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
  strong: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 21, fontVariant: ['tabular-nums'] },
  explanation: { fontSize: 17, lineHeight: 23 },
});
