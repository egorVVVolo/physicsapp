import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { passingFrame, trainPass } from '@/physics/relative-motion';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';

const snapshots = [
  { title: 'Start', ...passingFrame(0) },
  { title: 'End', ...passingFrame(trainPass.duration) },
];
const x = (metres: number) => 142 + metres * 4 / 3;

/** Two pictures on the same ground scale. The dotted registration marks
 * show which end is level with the rider without printing the time. */
export function OvertakeDiagram() {
  const { dark, palette: p } = useTheme();
  const { blue } = dark ? motionTrace.dark : motionTrace.light;
  return <View style={[styles.panel, { backgroundColor: p.paper, borderColor: p.paperLine }]}
    accessible accessibilityRole="image"
    accessibilityLabel="Ground view, east to the right, not to scale. At the start the cyclist is beside the front of the train. At the end both have moved east and the cyclist is beside the rear of the train.">
    <Svg width="100%" height="100%" viewBox="0 0 300 168" aria-hidden>
      <SvgText x={9} y={19} fontFamily={font.bodySemi} fontSize={16} fill={p.muted}>Ground view · east → · not to scale</SvgText>
      {snapshots.map(({ title, rear, front, cyclist }, i) => <G key={title} transform={`translate(0 ${45 + i * 70})`}>
        <Line x1={55} x2={290} y1={22} y2={22} stroke={p.lineStrong} strokeWidth={2} />
        <SvgText x={9} y={17} fill={p.ink} fontFamily={font.bodySemi} fontSize={17}>{title}</SvgText>
        <Rect x={x(rear)} y={0} width={x(front) - x(rear)} height={22} rx={3} fill={blue.fill}
          stroke={blue.edge} strokeWidth={2} />
        <Path d={`M${x(front) - 19} 7h8l5 8h-13Z`} fill={blue.edge} />
        <Line x1={x(cyclist)} y1={22} x2={x(cyclist)} y2={37} stroke={p.ink} strokeWidth={2} strokeDasharray="3 3" />
        <Circle cx={x(cyclist)} cy={37} r={5} fill={p.paper} stroke={p.ink} strokeWidth={2.5} />
        <SvgText x={x(rear)} y={-5} fill={p.ink} textAnchor="middle" fontSize={16} fontFamily={font.bodySemi}>Rear</SvgText>
        <SvgText x={x(front)} y={-5} fill={p.ink} textAnchor="middle" fontSize={16} fontFamily={font.bodySemi}>Front</SvgText>
        <SvgText x={x((front + rear) / 2) - 6} y={17} fill={p.ink} textAnchor="middle" fontSize={16} fontFamily={font.bodySemi}>Train</SvgText>
        <SvgText x={x(cyclist) + (i ? -12 : 12)} y={42} textAnchor={i ? 'end' : 'start'}
          fill={p.ink} fontSize={16} fontFamily={font.bodySemi}>Cyclist</SvgText>
      </G>)}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderRadius: radius.m, width: '100%', aspectRatio: 300 / 168, maxHeight: 250 },
});
