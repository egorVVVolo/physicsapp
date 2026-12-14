import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { inspectionTrip } from '@/physics/displacement';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Body } from '../text';

const axisX = (position: number) => 210 + position * 19;
const positions = [
  { label: 'S', coordinate: inspectionTrip.start },
  { label: 'T', coordinate: inspectionTrip.turn },
  { label: 'F', coordinate: inspectionTrip.finish },
];

// Keep the sketch and question independently pageable: a checked verdict can
// leave less than 250pt above it, including in the shared Practice player.
export function displacementPaper(prompt: string, part: 'a' | 'b') {
  return <>
    <TripDiagram part={part} />
    <PartQuestion prompt={prompt} />
  </>;
}

function PartQuestion({ prompt }: { prompt: string }) {
  const { palette: p } = useTheme();
  return <Text accessibilityRole="header" style={[styles.prompt, { color: p.ink }]}>{prompt}</Text>;
}

function TripDiagram({ part }: { part: 'a' | 'b' }) {
  const { palette: p } = useTheme();
  return (
    <View style={[styles.paper, { borderColor: p.paperLine }]}>
      <View style={styles.headingRow}>
        <Text accessibilityRole="header" style={[styles.heading, { color: p.ink }]}>Exam practice ({part})</Text>
        <Text style={[styles.mark, { color: p.muted }]}>1 mark</Text>
      </View>
      <Body style={styles.context}>{'Scanner: S → T → F in ' + inspectionTrip.time + ' s.'}</Body>
      <View style={styles.diagram} accessible accessibilityRole="image"
        accessibilityLabel="Positions in metres with east to the right. S is at plus 4. The scanner goes left to T at minus 8, then right to F at minus 2.">
        <Svg width="100%" height="100%" viewBox="0 0 360 152" aria-hidden>
          <Line x1={34} x2={313} y1={109} y2={109} stroke={p.ink} strokeWidth={1.6} />
          <Path d="M306 103l7 6-7 6" fill="none" stroke={p.ink} strokeWidth={1.6} />
          <SvgText x={316} y={95} fill={p.ink} fontFamily={font.body} fontSize={15}>East</SvgText>
          <Line x1={axisX(0)} x2={axisX(0)} y1={104} y2={115} stroke={p.ink} />
          <SvgText textAnchor="middle" x={axisX(0)} y={138} fill={p.ink} fontFamily={font.body} fontSize={16}>0</SvgText>
          {positions.map(({ label, coordinate }) => (
            <G key={label} x={axisX(coordinate)}>
              <SvgText x={0} y={24} textAnchor="middle" fill={p.ink} fontFamily={font.bodyBold} fontSize={25}>{label}</SvgText>
              <Line x1={0} x2={0} y1={33} y2={110} stroke={p.muted} strokeWidth={1} strokeDasharray="3 4" />
              <Line x1={0} x2={0} y1={104} y2={115} stroke={p.ink} />
              <SvgText x={0} y={138} textAnchor="middle" fill={p.ink} fontFamily={font.bodyBold} fontSize={25}>
                {coordinate < 0 ? '−' + Math.abs(coordinate) : '+' + coordinate}
              </SvgText>
            </G>
          ))}
          <Line x1={axisX(inspectionTrip.start)} x2={axisX(inspectionTrip.turn)} y1={46} y2={46} stroke={p.ink} strokeWidth={3.5} />
          <Path d={'M' + (axisX(inspectionTrip.turn) + 12) + ' 38l-12 8 12 8'} stroke={p.ink} strokeWidth={3.5} fill="none" />
          <Line x1={axisX(inspectionTrip.turn)} x2={axisX(inspectionTrip.finish)} y1={76} y2={76} stroke={p.ink} strokeWidth={3.5} />
          <Path d={'M' + (axisX(inspectionTrip.finish) - 12) + ' 68l12 8-12 8'} stroke={p.ink} strokeWidth={3.5} fill="none" />
          <SvgText x={316} y={138} fill={p.ink} fontFamily={font.body} fontSize={16}>m</SvgText>
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { borderWidth: 1, borderRadius: 4, padding: 12, gap: 8 },
  heading: { fontFamily: font.bodyBold, fontSize: 20, lineHeight: 26 },
  context: { fontSize: 17, lineHeight: 24 },
  diagram: { width: '100%', aspectRatio: 360 / 152 },
  headingRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 6 },
  prompt: { fontFamily: font.displaySemi, fontSize: 19, lineHeight: 25 },
  mark: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 23 },
});
