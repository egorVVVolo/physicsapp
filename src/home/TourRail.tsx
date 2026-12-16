import { View } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, levelColors } from '@/theme/tokens';

const stations = [
  { x: 23, color: courseBlue },
  { x: 70, color: levelColors.forces },
  { x: 117, color: levelColors.fluids },
] as const;

/** A position in this tour, never in the course. Shape and lift identify the
 * visible stop even without the course colours or a running animation. */
export function TourRail({ stop, compact = false }: { stop: 0 | 1 | 2 | 3; compact?: boolean }) {
  const { level, palette: p } = useTheme();
  return <View testID="app-tour-progress" accessible accessibilityRole="progressbar"
    accessibilityLabel="App tour" accessibilityValue={{ min: 0, max: 3, now: stop, text: stop ? `Step ${stop} of 3` : 'Three stops' }}
    style={{ alignSelf: 'flex-start' }}>
    <Svg width={compact ? 76 : 140} height={compact ? 25 : 32} viewBox="0 0 140 32" aria-hidden>
      <Path d="M22 18 Q43 2 70 18 T118 18" fill="none" stroke={p.muted} strokeWidth={1.4} strokeDasharray="2 4" />
      {stations.map(({ x, color }, i) => {
        const c = level(color ?? courseBlue);
        const here = i + 1 === stop;
        return <G key={x} transform={`translate(${x} ${here ? 14 : 18})`}>
          {here && <Ellipse cy={10} rx={16} ry={4} fill={c.soft} />}
          <Path d={here ? 'M-12 0v5c0 3 6 6 12 6s12-3 12-6V0Z' : 'M-7 0v2c0 2 3 3 7 3s7-1 7-3V0Z'} fill={c.side} />
          <Ellipse rx={here ? 12 : 7} ry={here ? 6 : 3.5} cy={0} fill={c.face} />
          <Ellipse rx={here ? 7.5 : 3.4} ry={here ? 3.25 : 1.65} cy={0} fill={c.inner} />
          {here && <Path d="M-1.6-2 2 0l-3.6 2Z" fill={c.side} />}
        </G>;
      })}
    </Svg>
  </View>;
}
