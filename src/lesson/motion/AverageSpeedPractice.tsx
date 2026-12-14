import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { photoTrial } from '@/physics/average-speed';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Body, Prompt } from '../text';

export function AverageSpeedPaper({ prompt }: { prompt: string }) {
  const { palette: p } = useTheme();
  const phone = useWindowDimensions().width <= 520;
  const origin = 26;
  const scale = 282.5;
  const x = (metres: number) => origin + scale * metres;
  const frameLabels = photoTrial.positionsMetres.map((position, i) => 'Frame ' + 'PQR'[i] + ' at ' + position.toFixed(1) + ' metres');
  return (
    <View style={[styles.paper, phone && styles.compact, { borderColor: p.lineStrong }]}>
      {phone ? <View style={styles.headingRow}>
        <Text accessibilityRole="header" accessibilityLabel="Find the average speed from P to R"
          style={[styles.paperHeading, styles.compactHeading, { color: p.ink }]}>Average speed: P to R</Text>
        <Text style={[styles.mark, { color: p.ink }]} accessibilityLabel="1 mark">(1)</Text>
      </View> : <Text accessibilityRole="header" style={[styles.paperHeading, { color: p.ink }]}>Exam practice</Text>}
      <Body style={styles.examText}>{phone ? `Moving right · ${photoTrial.intervalSeconds} s per gap.`
        : 'The glider moves to the right. Consecutive frames are ' + photoTrial.intervalSeconds + ' s apart.'}</Body>
      <View style={styles.diagram} accessible accessibilityRole="image"
        accessibilityLabel={'Ruler in metres. ' + frameLabels.join(', ')}>
        <Svg width="100%" height="100%" viewBox="0 0 360 142" aria-hidden>
          <Line x1={x(0)} x2={x(1)} y1={97} y2={97} stroke={p.ink} strokeWidth={1.4} />
          {Array.from({ length: 11 }, (_, i) => {
            const metres = i / 10;
            const major = i % 2 === 0;
            const measured = photoTrial.positionsMetres.some(position => position === metres);
            return (
              <G key={i}>
                <Line x1={x(metres)} x2={x(metres)} y1={97} y2={major ? 108 : 103} stroke={p.ink} strokeWidth={major ? 1.4 : 0.8} />
                {major && <SvgText x={x(metres)} y={128} textAnchor="middle" fill={p.ink} fontFamily={measured ? font.bodyBold : font.body} fontSize={measured ? 25 : 18}>{metres.toFixed(1)}</SvgText>}
              </G>
            );
          })}
          <SvgText x={330} y={128} fill={p.ink} fontFamily={font.body} fontSize={17}>m</SvgText>
          {photoTrial.positionsMetres.map((position, i) => (
            <G key={position} x={x(position)}>
              <SvgText x={0} y={31} textAnchor="middle" fill={p.ink} fontFamily={font.bodyBold} fontSize={25}>{'PQR'[i]}</SvgText>
              <Path d="M-19 57H19L14 47H-13ZM-19 57V64H19V57M-15 64V68M15 64V68" fill={p.page} stroke={p.ink} strokeWidth={2.2} strokeLinejoin="round" />
              <Line x1={0} x2={0} y1={64} y2={97} stroke={p.ink} strokeWidth={1.1} strokeDasharray="3 3" />
            </G>
          ))}
        </Svg>
      </View>
      {!phone && <View style={styles.question}>
        <Prompt>{prompt}</Prompt>
        <Text style={[styles.mark, { color: p.ink }]} accessibilityLabel="1 mark">(1)</Text>
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { borderWidth: 1, borderRadius: 4, padding: 9, gap: 11 },
  compact: { gap: 8 },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  compactHeading: { flexShrink: 1 },
  paperHeading: { fontFamily: font.bodyBold, fontSize: 20, lineHeight: 26 },
  examText: { fontSize: 17, lineHeight: 24 },
  diagram: { width: '100%', aspectRatio: 360 / 142 },
  question: { gap: 2 },
  mark: { alignSelf: 'flex-end', fontFamily: font.bodySemi, fontSize: 16, lineHeight: 23 },
});
