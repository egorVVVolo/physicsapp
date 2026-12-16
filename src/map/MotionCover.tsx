// The same flag cart as Home, caught in the middle of a timing run.
// A static position–time drawing, not a second first-use animation.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { levelColors } from '@/theme/tokens';

const W = 372;
const H = 146;
const samples = [72, 152, 232, 312];
const positions = [98, 79, 60, 41];

function Cart({ x, active, body, edge, flag, wheel }: {
  x: number; active?: boolean; body: string; edge: string; flag: string; wheel: string;
}) {
  return <G transform={`translate(${x}, 0)`} opacity={active ? 1 : .28}>
    <Rect x={-23} y={104} width={46} height={16} rx={4} fill={body} stroke={edge} strokeWidth={1.7} />
    <Path d="M-21 118H21" stroke={edge} strokeWidth={3} strokeLinecap="round" />
    <Circle cx={-14} cy={123} r={4.5} fill={wheel} />
    <Circle cx={14} cy={123} r={4.5} fill={wheel} />
    <Path d="M-4 104V91h15v9H-4" fill={flag} stroke={edge} strokeWidth={1.45} strokeLinejoin="round" />
  </G>;
}

export function MotionCover() {
  const { palette: p, dark, level } = useTheme();
  const blue = level(levelColors.motion);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const imageWidth = Math.min(496, room.width, Math.max(0, room.height - 16) * W / H);
  return (
    <View style={styles.space} aria-hidden accessibilityElementsHidden pointerEvents="none"
      importantForAccessibility="no-hide-descendants" onLayout={({ nativeEvent: { layout: { width, height } } }) => {
        setRoom(prev => prev.width === width && prev.height === height ? prev : { width, height });
      }}>
      <View style={styles.center}>
        {imageWidth >= 148 && (
          <Svg testID="learn-motion-cover" width={imageWidth} height={imageWidth * H / W} viewBox={`0 0 ${W} ${H}`}>
            <Rect x={3} y={4} width={366} height={138} rx={15} fill={p.paper} />
            <Path d="M35 113V24m0 89h308" stroke={p.paperLine} strokeWidth={1.2} fill="none" strokeLinecap="round" />
            <Path d="M35 86H343 M35 58H343 M35 30H343" stroke={p.paperLine} strokeWidth={.85} opacity={.5} />
            {samples.map((x, i) => <Path key={x} d={`M${x} ${positions[i]}V129`} stroke={i === 2 ? blue.main : p.paperLine}
              strokeWidth={1.15} strokeDasharray="2 4" opacity={i === 2 ? .72 : .85} />)}
            <Path d="M72 98L152 79L232 60L312 41" fill="none" stroke={blue.main} strokeWidth={2.2} strokeLinecap="round" />
            {samples.map((x, i) => <Circle key={x} cx={x} cy={positions[i]} r={i === 2 ? 5.2 : 3.4}
              fill={i === 2 ? blue.main : p.paper} stroke={i === 2 ? p.paper : blue.main} strokeWidth={1.7} />)}
            <Path d="M29 129H343m-301 5h288" fill="none" stroke={p.draw} strokeWidth={1.5} strokeLinecap="round" opacity={.66} />
            {samples.map((x, i) => <Cart key={x} x={x} active={i === 2} body={blue.inner} edge={blue.lip}
              flag={dark ? '#EDBD64' : '#F4CB66'} wheel={p.draw} />)}
          </Svg>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  space: { flexGrow: 1, minHeight: 18 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
