import Svg, { Ellipse, Path } from 'react-native-svg';
import type { LevelColor } from '@/theme/tokens';

/** The same ungraded topic token in Learn and the practice picker. */
export function TopicDisc({ tone }: { tone: LevelColor }) {
  return (
    <Svg width={32} height={28} viewBox="0 0 32 28" accessible={false}>
      <Path d="M1 11h30v6a15 9 0 0 1-30 0Z" fill={tone.side} />
      <Ellipse cx={16} cy={11} rx={15} ry={9} fill={tone.face} />
      <Ellipse cx={16} cy={11} rx={11} ry={6} fill="none" stroke={tone.inner} strokeWidth={1.4} />
    </Svg>
  );
}
