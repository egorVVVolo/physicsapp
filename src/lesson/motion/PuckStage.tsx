import { useId, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Line, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { tripPosition, type Trip } from '@/physics/kinematics';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';

const AnimatedGroup = Animated.createAnimatedComponent(G);
const web = Platform.OS === 'web';
const origin = 54;
const scale = 29;
const marks = [0, 2, 4, 6, 8];

export function PuckStage({ trip, clock, time, running, measuredFrom }: {
  trip: Trip; clock: SharedValue<number>; time: number; running: boolean; measuredFrom?: number;
}) {
  const { dark, palette: p } = useTheme();
  const id = 'puck-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const fill = (name: string) => `url(#${id}${name})`;
  const trace = useAnimatedProps<{ transform?: string; matrix?: number[] }>(() => {
    const x = origin + tripPosition(clock.get(), trip) * scale;
    return web ? { transform: `translate(${x} 0)` } : { matrix: [1, 0, 0, 1, x, 0] };
  });
  const at = tripPosition(time, trip);
  const start = measuredFrom === undefined ? undefined : tripPosition(measuredFrom, trip);
  const [initialX] = useState(() => origin + at * scale);
  const ink = dark ? '#E1E9FD' : '#283F69';
  const edge = dark ? '#6A7EAB' : '#7992C3';
  const emphasis = dark ? '#E9CCFF' : '#5D408E';
  const alt = running ? 'The puck is gliding along the track.' : `At ${time} ${time === 1 ? 'second' : 'seconds'}, the puck is at ${at} metres.` +
    (start !== undefined ? ` The marked movement is from ${start} to ${at} metres.` : '');

  return <View style={styles.scene} accessible accessibilityRole="image" accessibilityLabel={alt}>
    <Svg width="100%" height="100%" viewBox="0 0 360 152" aria-hidden>
      <Defs>
        <LinearGradient id={id + 'bed'} x1="5%" y1="15%" x2="95%" y2="100%">
          <Stop offset="0" stopColor={dark ? '#334871' : '#D8E9FC'} />
          <Stop offset="1" stopColor={dark ? '#1F2648' : '#C1C9EF'} />
        </LinearGradient>
        <RadialGradient id={id + 'shine'} cx="75%" cy="22%" r="72%">
          <Stop offset="0" stopColor={dark ? '#7C70CC' : '#F6E5FF'} stopOpacity={dark ? 0.65 : 0.9} />
          <Stop offset="1" stopColor="#C8B2FF" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={id + 'rim'} x1="10%" y1="0%" x2="80%" y2="95%">
          <Stop offset="0" stopColor="#99A9EE" />
          <Stop offset="0.52" stopColor="#465BA8" />
          <Stop offset="1" stopColor="#242C64" />
        </LinearGradient>
        <RadialGradient id={id + 'top'} cx="34%" cy="22%" r="86%">
          <Stop offset="0" stopColor="#E6D6FF" />
          <Stop offset="0.48" stopColor="#9DA8EC" />
          <Stop offset="1" stopColor="#455EAC" />
        </RadialGradient>
      </Defs>
      <Rect width={360} height={152} fill={fill('bed')} />
      <Rect width={360} height={152} fill={fill('shine')} />
      <Path d="M0 13H360M0 101H360M0 142H360" stroke={edge} opacity={0.45} />
      <Path d="M18 45H342L331 95H29Z" fill={dark ? '#344469' : '#DBE5F8'} stroke={edge} strokeWidth={0.9} />
      <Path d="M20 46H340M30 93H330" fill="none" stroke={dark ? '#8698CF' : '#FFFFFF'} strokeWidth={1.5} opacity={0.8} />
      <Path d="M40 77H320" stroke={edge} strokeWidth={1} strokeDasharray="2 5" />
      <Line x1={origin} y1={51} x2={origin} y2={111} stroke={emphasis} strokeWidth={1.8} strokeDasharray="4 4" />
      <Path d="M41 113H318m-7 -4 7 4-7 4" fill="none" stroke={ink} strokeWidth={1.2} />
      {marks.map(value => {
        const x = origin + value * scale;
        return <G key={value}>
          <Line x1={x} x2={x} y1={107} y2={118} stroke={value === 0 ? emphasis : ink} strokeWidth={1.25} />
          <SvgText x={x} y={134} textAnchor="middle" fill={value === 0 ? emphasis : ink} fontFamily={font.bodySemi} fontSize={19}>{value}</SvgText>
        </G>;
      })}
      <SvgText x={323} y={134} fill={ink} fontFamily={font.bodySemi} fontSize={18}>m</SvgText>
      <SvgText x={318} y={31} textAnchor="end" fill={ink} fontFamily={font.bodySemi} fontSize={20}>{running ? '…' : `${time} s`}</SvgText>
      {start !== undefined && <Path d={`M${origin + start * scale} 43V34H${origin + at * scale}v9`}
        fill="none" stroke={p.okText} strokeWidth={2.8} strokeLinecap="round" />}
      <AnimatedGroup transform={`translate(${initialX} 0)`} animatedProps={trace}>
        <G transform="translate(0 90) scale(1.2) translate(0 -90)">
          <Ellipse cx={3} cy={83} rx={25} ry={10} fill="#243273" opacity={0.25} />
          <Ellipse cy={75} rx={23.5} ry={17} fill={fill('rim')} stroke="#40467E" strokeWidth={1.2} />
          <Ellipse cy={68} rx={23.5} ry={16.5} fill={fill('top')} stroke="#D3D7FF" strokeWidth={1.1} />
          <Ellipse cy={68} rx={16.5} ry={11.5} fill="none" stroke="#E6DEFF" strokeWidth={0.8} opacity={0.72} />
          <Path d="M-15 60Q-6 55 5 57" fill="none" stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" opacity={0.75} />
          <Circle cy={68} r={3.5} fill="#E7EDFF" stroke="#5266A9" strokeWidth={1} />
        </G>
        <Path d="M0 95v10m-4 -1h8l-4 6Z" fill={ink} stroke={ink} strokeWidth={1.2} />
      </AnimatedGroup>
    </Svg>
  </View>;
}

const styles = StyleSheet.create({ scene: { width: '100%', aspectRatio: 360 / 152, overflow: 'hidden', borderRadius: radius.m } });
