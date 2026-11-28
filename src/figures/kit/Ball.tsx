// A ball, flat: `shaded` (a plain ball, one flat fill and an outline), `steel` (a dark disc with a paper highlight),
// `cricket` (pale, with a seam) or `bowling` (dark, three finger holes).
import { Circle, G as Group, Path } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';

export function Ball({ x, y, r, look = 'shaded', tone = 'A' }: { x: number; y: number; r: number; look?: 'shaded' | 'steel' | 'cricket' | 'bowling'; /** Style 3: which body tone a plain or a steel ball has. */ tone?: 'A' | 'B' | 'metal' }) {
  const { soft, stroke } = useTheme();
  if (look === 'shaded' || look === 'steel') return <Circle cx={x} cy={y} r={r} fill={soft[tone].fill} stroke={soft[tone].edge} strokeWidth={2} />;
  // the cricket ball has the first body tone, the bowling ball the second
  const body = soft[look === 'cricket' ? 'A' : 'B'];
  const detail = body.edge;
  return (
    <Group>
      <Circle cx={x} cy={y} r={r} fill={body.fill} stroke={body.edge} strokeWidth={2} />
      {look === 'cricket' ? (
        <Path d={`M${x - r * 0.35},${y - r * 0.9} Q${x + r * 0.25},${y} ${x - r * 0.35},${y + r * 0.9}`} fill="none" stroke={detail} strokeWidth={stroke.thin} />
      ) : (
        <Group>
          <Circle cx={x - 6} cy={y - 8} r={2.6} fill={detail} />
          <Circle cx={x + 2} cy={y - 10} r={2.6} fill={detail} />
          <Circle cx={x - 1} cy={y - 1} r={3} fill={detail} />
        </Group>
      )}
    </Group>
  );
}
