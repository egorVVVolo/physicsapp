import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { routeDrawing } from '@/physics/vector-lesson';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { Body } from '../text';
import { ToolButton } from './Controls';
import { Arrow } from './plot';

const options = ['Length', 'Angle', 'Both'] as const;
const scales = [1, 2] as const;
type Scale = typeof scales[number];

// The assessment uses 1 cm for 1 m. Here the number on the ruler no longer
// matches the number on the ground, so a learner has to reason about the scale.
export function RouteScaleProbe() {
  const [picked, setPicked] = useState<typeof options[number]>();
  const [scale, setScale] = useState<Scale>(1);
  const verdict = picked === 'Length' ? 'Correct.' : 'Not quite.';
  return <View style={styles.block}>
    <Body style={styles.prompt} accessibilityLiveRegion="polite">
      {picked ? verdict + ' Only the paper length halves. The direction stays fixed.'
        : 'Redraw at 1 cm for 2 m instead of 1 cm for 1 m. What halves on paper?'}
    </Body>
    <PaperRoute scale={scale} />
    <View style={styles.row}>
      {picked ? scales.map(value =>
        <ToolButton key={value} label={`1 cm for ${value} m`} selected={value === scale} toggle
          onPress={() => { feedback.pick(); setScale(value); }} />)
        : options.map(label => <ToolButton key={label} label={label}
          onPress={() => { feedback.pick(); setPicked(label); setScale(2); }} />)}
    </View>
  </View>;
}

const square = 24, ox = 135, oy = 133;
const grid = [0,1,2,3,4,5,6].map(i => 13 + square * i);

function PaperRoute({ scale }: { scale: Scale }) {
  const { palette: p } = useTheme();
  const { end, join, headingDegrees, magnitude } = routeDrawing(scale);
  const x = (east: number) => ox + square * east, y = (north: number) => oy - square * north;
  const angle = headingDegrees! * Math.PI / 180;
  const heading = Math.round(headingDegrees!) + '°';
  const length = magnitude.toFixed(2) + ' cm';
  const label = `Scaled route. Each paper centimetre represents ${scale} ${scale === 1 ? 'metre' : 'metres'}. From the start, the direct arrow is ${length} at ${heading} anticlockwise from east.`;
  return <View style={[styles.diagram, {backgroundColor:p.paper}]} accessible accessibilityRole="image" accessibilityLabel={label}>
    <Svg width="100%" height="100%" viewBox="0 0 288 168" aria-hidden>
      {grid.map(y => <Line key={'y'+y} x1={15} x2={159} y1={y} y2={y} stroke={p.paperLine}/>)}
      {grid.map(y => <Line key={'x'+y} x1={y+2} x2={y+2} y1={13} y2={157} stroke={p.paperLine}/>)}
      <Path d={`M${ox} ${oy} H265 m-6 -4 l6 4 -6 4`} stroke={p.muted} strokeWidth={1.5} fill="none" />
      <Arrow x={ox} y={oy} toX={x(join.east)} toY={y(join.north)} color={p.muted} />
      <Arrow x={x(join.east)} y={y(join.north)} toX={x(end.east)} toY={y(end.north)} color={p.muted} />
      <Arrow x={ox} y={oy} toX={x(end.east)} toY={y(end.north)} color={p.force} />
      <Path d={`M${ox+28} ${oy} A28 28 0 0 0 ${ox+28*Math.cos(angle)} ${oy-28*Math.sin(angle)}`}
        fill="none" stroke={p.force} strokeWidth={2} />
      <Circle cx={ox} cy={oy} r={3.5} fill={p.ink}/>
      <SvgText x={222} y={32} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>On paper</SvgText>
      <SvgText x={222} y={56} textAnchor="middle" fill={p.forceText} fontFamily={font.bodyBold} fontSize={18}>{length}</SvgText>
      <SvgText x={170} y={124} fill={p.forceText} fontFamily={font.bodyBold} fontSize={17}>{heading}</SvgText>
      <SvgText x={ox} y={153} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>Start</SvgText>
      <SvgText x={264} y={153} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>East</SvgText>
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  block: { gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  prompt: { fontFamily: font.bodyBold },
  diagram: { width: '100%', maxWidth: 420, aspectRatio: 288 / 168, alignSelf: 'center', borderRadius: radius.m },
});
