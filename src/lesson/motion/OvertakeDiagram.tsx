import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';

const chartWidth = 300;
const chartHeight = 94;
// The schematic uses a shared ground reference. Both objects move right between snapshots.
const snapshots = [
  { title: 'Start: front reaches cyclist', rear: 32, front: 120, cyclist: 120 },
  { title: 'End: rear clears cyclist', rear: 164, front: 252, cyclist: 164 },
] as const;

export function OvertakeDiagram() {
  const { dark, palette: p } = useTheme();
  const { blue } = dark ? motionTrace.dark : motionTrace.light;
  return <View style={[styles.panel, { backgroundColor: p.paper, borderColor: p.paperLine }]}
    accessible accessibilityRole="image"
    accessibilityLabel="Ground view, east to the right, not to scale. At the start the cyclist is beside the front of the train. At the end both have moved east and the cyclist is beside the rear of the train.">
    <View aria-hidden style={styles.content}>
      <Text style={[styles.caption, { color: p.muted }]}>Ground view · east → · not to scale</Text>
      {snapshots.map(({ title, rear, front, cyclist }) => (
        <View key={title}>
          <Text style={[styles.title, { color: p.ink }]}>{title}</Text>
          <View style={styles.drawing}>
            <Svg width="100%" height="100%" viewBox={`0 0 ${chartWidth} ${chartHeight}`} aria-hidden>
              <Line x1={6} y1={47} x2={294} y2={47} stroke={p.lineStrong} strokeWidth={2} />
              <Line x1={6} y1={72} x2={294} y2={72} stroke={p.paperLine} strokeWidth={2} />
              <Rect x={rear} y={24} width={front - rear} height={23} rx={2} fill={blue.fill}
                stroke={blue.edge} strokeWidth={2} />
              <Path d={`M${front - 20} 31h9l5 8h-14Z`} fill={blue.edge} />
              <Line x1={cyclist} y1={48} x2={cyclist} y2={64} stroke={p.ink} strokeWidth={1.5} strokeDasharray="3 3" />
              <Circle cx={cyclist} cy={72} r={5} fill={p.paper} stroke={p.ink} strokeWidth={2} />
              <SvgText x={rear} y={17} fill={p.ink} textAnchor="middle" fontSize={16} fontFamily={font.bodySemi}>Rear</SvgText>
              <SvgText x={front} y={17} fill={p.ink} textAnchor="middle" fontSize={16} fontFamily={font.bodySemi}>Front</SvgText>
              <SvgText x={(front + rear) / 2 - 4} y={41} fill={p.ink} textAnchor="middle" fontSize={15} fontFamily={font.bodySemi}>Train</SvgText>
              <SvgText x={cyclist} y={92} fill={p.ink} textAnchor="middle" fontSize={16} fontFamily={font.bodySemi}>Cyclist</SvgText>
            </Svg>
          </View>
        </View>
      ))}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderRadius: radius.m, padding: 8 },
  content: { gap: 8 },
  caption: { fontFamily: font.body, fontSize: 14, lineHeight: 19 },
  title: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22 },
  drawing: { width: '100%', aspectRatio: chartWidth / chartHeight },
});
