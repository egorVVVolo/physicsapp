// Isolate the body below the paint mark. The ruler and extension from the
// preceding Hooke experiment aren't needed to reason about this force pair.
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { Helix, Mass, Rail } from '@/figures/MaterialsBench';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';

export function MidpointPull({ weight, checked }: { weight: number; checked: boolean }) {
  const { palette: p } = useTheme();
  const { height, width } = useWindowDimensions();
  const small = width <= 520 || height <= 660;
  const load = weight.toFixed(1) + ' N';
  return <View style={[styles.plate, { backgroundColor: p.paper }]}>
    <Svg width="100%" height={small ? 132 : 174} viewBox="0 0 256 124" accessible
      accessibilityRole="image" accessibilityLabel={`Spring at rest. Ignore its mass. At the marked midpoint, upward pull ${checked ? load : 'unknown'}. Hanging weight ${load} downward.`}>
      <Rail x={28} y={5} w={52} h={8}/>
      <Helix x={54} y={13} length={66} turns={8} radius={13}/>
      <Mass x={54} y={84} w={47} h={25}/>
      <Line x1={67} x2={91} y1={47} y2={47} stroke={p.muted} strokeWidth={2}/>
      <Circle cx={64} cy={47} r={4.5} fill={p.force} stroke={p.paper} strokeWidth={1.5}/>
      <SvgText x={99} y={51} fontSize={18} fontFamily={font.bodySemi} fill={p.forceText}>{checked ? 'Pull: '+load : 'Pull at mark: ?'}</SvgText>
      <Line x1={78} x2={91} y1={98} y2={98} stroke={p.muted} strokeWidth={2}/>
      <SvgText x={99} y={102} fontSize={18} fontFamily={font.bodySemi} fill={p.ink}>{'Weight: '+load}</SvgText>
    </Svg>
  </View>;
}
const styles = StyleSheet.create({ plate: { borderRadius: 16, alignSelf: 'stretch' } });
