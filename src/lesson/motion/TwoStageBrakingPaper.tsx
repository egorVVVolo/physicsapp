import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { twoStageStop } from '@/content/motion/two-stage-braking';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';

const { initial, firstDuration, firstAcceleration, secondAcceleration } = twoStageStop;
const signed = (n: number) => '−' + Math.abs(n);
const alt = `Braking sequence, not to scale. The car starts at ${initial} metres per second. It slows at ${signed(firstAcceleration)} metres per second squared for ${firstDuration} seconds, then at ${signed(secondAcceleration)} metres per second squared until rest.`;

/** A sequence diagram, not a velocity–time graph. It gives no answer or implied scale. */
export function TwoStageBrakingPaper() {
  const { dark, palette: p } = useTheme();
  const colors = dark ? motionTrace.dark : motionTrace.light;
  return <View style={[styles.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}
    accessible accessibilityRole="image" accessibilityLabel={alt}>
    <View aria-hidden>
      <Text style={[styles.caption, { color: p.muted }]}>Braking sequence · not to scale</Text>
      <Svg width="100%" height={96} viewBox="0 0 322 98" aria-hidden>
        <Line x1={15} y1={63} x2={307} y2={63} stroke={p.paperLine} strokeWidth={8} strokeLinecap="round" />
        <Line x1={15} y1={63} x2={161} y2={63} stroke={colors.blue.edge} strokeWidth={2.5} />
        <Line x1={161} y1={63} x2={307} y2={63} stroke={colors.teal.edge} strokeDasharray="5 4" strokeWidth={2.5} />
        <Path d="m31 41h7l5-8h14l8 8h7v10H30v-7Z" stroke={colors.blue.edge} strokeWidth="1.7" fill={colors.blue.fill} />
        <Path d="M43 40l4-5h8l6 5Z" fill={colors.blue.edge} />
        <Circle cx={39} cy={51} r={4} fill={p.paper} stroke={p.ink} strokeWidth={1.6} />
        <Circle cx={62} cy={51} r={4} fill={p.paper} stroke={p.ink} strokeWidth={1.6} />
        <Path d="M85 44h34l-6-4m6 4-6 4" fill="none" stroke={p.muted} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        <SvgText x={84} y={24} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={18}>
          {`${signed(firstAcceleration)} m/s²`}
        </SvgText>
        <SvgText x={238} y={24} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={18}>
          {`${signed(secondAcceleration)} m/s²`}
        </SvgText>
        <Line x1={161} y1={47} x2={161} y2={73} stroke={p.lineStrong} strokeWidth={1} strokeDasharray="2 2" />
        <Circle cx={15} cy={63} r={4} fill={p.paper} stroke={p.ink} strokeWidth={1.6} />
        <Circle cx={161} cy={63} r={5} fill={p.paper} stroke={p.ink} strokeWidth={1.8} />
        <Path d="M307 56v14" stroke={p.ink} strokeWidth={3} strokeLinecap="round" />
        <SvgText x={10} y={89} fill={p.ink} fontFamily={font.body} fontSize={17}>{`${initial} m/s`}</SvgText>
        <SvgText x={161} y={89} textAnchor="middle" fill={p.ink} fontFamily={font.body} fontSize={17}>{`Switch at ${firstDuration} s`}</SvgText>
        <SvgText x={312} y={89} textAnchor="end" fill={p.ink} fontFamily={font.body} fontSize={17}>Rest</SvgText>
      </Svg>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  paper: { borderWidth: 1, borderRadius: radius.m, paddingHorizontal: 10, paddingVertical: 8 },
  caption: { fontFamily: font.body, fontSize: 14, lineHeight: 19 },
});
