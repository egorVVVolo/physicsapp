import { useId, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Line, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';

const AnimatedGroup = Animated.createAnimatedComponent(G);
const web = Platform.OS === 'web';
const railStart = 39;
const railScale = 23.5;
const ruler = [0, 2, 4, 6, 8, 10, 12];

export function PositionRail({ position, restingAt, snapshotTime, compact = false }: {
  position: SharedValue<number>; restingAt: number | null; snapshotTime?: number | null; compact?: boolean;
}) {
  const { dark } = useTheme();
  const name = 'position-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const props = useAnimatedProps<{ transform?: string; matrix?: number[] }>(() => {
    const x = railStart + position.get() * railScale;
    return web ? { transform: 'translate(' + x + ' 0)' } : { matrix: [1, 0, 0, 1, x, 0] };
  });
  const [initialX] = useState(() => railStart + (restingAt ?? 0) * railScale);
  const ink = dark ? '#DDEBF4' : '#18354A';
  const focus = dark ? '#FFD19A' : '#78320B';
  const structure = dark ? '#6A8DA5' : '#7CA2B7';
  const ground = dark ? '#263A4D' : '#BBD3DF';
  const railLabel = restingAt === null ? 'Watch the position marker on the rail.'
    : 'The carrier’s position marker is at ' + restingAt + ' metres on the rail.';
  const snapshot = typeof snapshotTime === 'number' ? 'Snapshot at ' + snapshotTime + ' seconds. ' : '';

  // In the short version, trade empty wall above the rail for answer space.
  // Don't shrink the scale or let the clock cover the car at its rightmost stop.
  const clockX = compact ? 304 : 247;
  const clockW = compact ? 50 : 95;
  const clockY = compact ? 26 : 2;
  return (
    <View style={[styles.rail, compact && styles.compact]} accessible accessibilityRole="image" accessibilityLabel={snapshot + railLabel}>
      <Svg width="100%" height="100%" viewBox={compact ? '0 24 360 104' : '0 0 360 128'} aria-hidden>
        <Defs>
          <LinearGradient id={name + 'wall'} x1="0%" y1="0%" x2="70%" y2="100%">
            <Stop offset="0%" stopColor={dark ? '#304B65' : '#EDF6F7'} />
            <Stop offset="100%" stopColor={dark ? '#162B41' : '#ABC9DF'} />
          </LinearGradient>
          <LinearGradient id={name + 'chassis'} x1="0%" y1="0%" x2="10%" y2="100%">
            <Stop offset="0%" stopColor="#FDC886" />
            <Stop offset="100%" stopColor="#DC7335" />
          </LinearGradient>
        </Defs>
        <Rect width={360} height={128} fill={'url(#' + name + 'wall)'} />
        <Path d="M0 81H360V128H0Z" fill={ground} />
        <Path d="M17 0V80M343 0V80M108 0V80M251 0V80M0 20H360M0 68H360" fill="none"
          stroke={structure} strokeWidth={0.75} opacity={0.5} />
        <Path d="M109 24H250M109 27H250M269 25h55M269 30h55" stroke={dark ? '#8DB0CA' : '#FFFFFF'} strokeWidth={1.2} opacity={0.65} />
        {snapshotTime !== undefined && (!compact || snapshotTime !== null) && <G>
          <Rect x={clockX} y={clockY} width={clockW} height={25} rx={8} fill={dark ? '#182C41' : '#EDF6FC'} opacity={0.95} />
          <SvgText x={clockX + clockW / 2} y={clockY + 21} textAnchor="middle" fill={ink} fontFamily={font.bodyBold} fontSize={24}>
            {snapshotTime === null ? '…' : `${snapshotTime} s`}
          </SvgText>
        </G>}
        <Path d="M22 76H338L327 85H33Z" fill={dark ? '#7292A7' : '#DDECF4'} stroke={structure} strokeWidth={1} />
        <Rect x={33} y={84} width={294} height={5} rx={2} fill={dark ? '#355169' : '#5C7D92'} />
        <Path d="M39 98H337m-9 -6 9 6-9 6" fill="none" stroke={ink} strokeWidth={2.6} />
        {ruler.map(value => {
          const x = railStart + value * railScale;
          return <G key={value}>
            {value === restingAt && <Rect x={x - 13} y={101} width={26} height={24} rx={6} fill={dark ? '#4A3529' : '#FFF0D7'} />}
            <Line x1={x} y1={94} x2={x} y2={103} stroke={ink} strokeWidth={1.2} />
            <SvgText x={x} y={120} fill={value === restingAt ? focus : ink} textAnchor="middle" fontFamily={value === restingAt ? font.bodyBold : font.bodySemi} fontSize={20}>{value === 12 ? '12 m' : value}</SvgText>
          </G>;
        })}
        <AnimatedGroup animatedProps={props} transform={'translate(' + initialX + ' 0)'}>
          <G transform="translate(0 76) scale(1.22) translate(0 -76)">
            <Ellipse cx={3} cy={76} rx={25} ry={5} fill="#243747" opacity={0.24} />
            <Circle cx={-13} cy={70} r={6} fill="#263747" />
            <Circle cx={15} cy={70} r={6} fill="#263747" />
            <Circle cx={-13} cy={70} r={2.2} fill="#BACDDB" />
            <Circle cx={15} cy={70} r={2.2} fill="#BACDDB" />
            <Path d="M-24 58-17 48H17L25 56 24 68H-25Z" fill={'url(#' + name + 'chassis)'} stroke="#874727" strokeWidth={1.3} strokeLinejoin="round" />
            <Path d="M-24 58H24M-18 50h34" stroke="#FFE2B4" strokeWidth={1.2} opacity={0.85} />
            <Path d="M-13 48-9 37h15l8 11Z" fill="#A0C6D9" stroke="#36536B" strokeWidth={1.3} strokeLinejoin="round" />
            <Path d="M-7 39h10l4 4H-9Z" fill="#E6F6FE" opacity={0.82} />
            <Rect x={16} y={59} width={7} height={3} rx={1.2} fill="#FFF0CF" />
            <Rect x={-23} y={60} width={4} height={3} rx={1} fill="#9D3A27" />
          </G>
          <Path d="M0 74V88m-4 0h8l-4 7Z" fill={ink} stroke={ink} strokeWidth={1.6} strokeLinejoin="round" />
        </AnimatedGroup>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { width: '100%', aspectRatio: 360 / 128, overflow: 'hidden', borderRadius: radius.m },
  compact: { aspectRatio: 360 / 104 },
});
