import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { motionTrace } from '@/theme/tokens';

// Readings and conditions also appear as ordinary text. The sketch adds
// visual causality (where the balls move, what stays submerged, what doubles).
export function LabSketch({ id, result, compact = false }: { id: string; result: boolean; compact?: boolean }) {
  const { palette: p, dark } = useTheme();
  const trace = dark ? motionTrace.dark : motionTrace.light;
  const colors = [trace.blue, trace.teal];
  if (id === 'sticky-or-springy') return <Svg width="100%" height={compact ? 65 : 91} viewBox="0 0 280 92" aria-hidden>
    {[false, true].map((rebound, i) => <G key={i} x={12} y={i * 43 + 22}>
      <Line x1={0} x2={246} y1={0} y2={0} stroke={p.paperLine} strokeWidth={1} strokeDasharray="3 4" />
      <Path d="M236 -16v32m0-31 13 7m-13 0 13 7m-13 0 13 7m-13 0 13 7" fill="none"
        stroke={p.muted} strokeWidth={1.4} />
      <Path d="M44 0H142m-7-5 7 5-7 5" fill="none" stroke={colors[i].edge}
        strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" opacity={result ? 0.4 : 1} />
      {result ? <>
        <Circle cx={226} cy={0} r={9} fill={colors[i].fill} stroke={colors[i].edge} strokeWidth={1.8} />
        {rebound
          ? <Path d="M209 -10H146m7-5-7 5 7 5" fill="none" stroke={colors[i].edge}
              strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
          : <Path d="M215 -12l-3-3m3 27-3 3" fill="none" stroke={colors[i].edge} strokeWidth={2} strokeLinecap="round" />}
      </> : <Circle cx={27} cy={0} r={9} fill={colors[i].fill} stroke={colors[i].edge} strokeWidth={1.8} />}
    </G>)}
  </Svg>;

  if (id === 'deeper-dive') return <Svg width="100%" height={compact ? 70 : 104} viewBox="0 0 280 104" aria-hidden>
    {[22, 38].map((depth, i) => <G key={depth} x={i * 122 + 27} y={3}>
      <Rect x={0} y={15} width={103} height={82} rx={2} fill={p.selectBg} />
      <Path d="M0 5v84q0 8 8 8h87q8 0 8-8V5" fill="none" stroke={p.draw} strokeWidth={1.4} />
      <Path d="M0 15q8-2 17 0t17 0t17 0t17 0t17 0t18 0" fill="none" stroke={p.force} strokeWidth={1.4} />
      <Rect x={37} y={depth} width={29} height={29} rx={2} fill={colors[i].fill} stroke={colors[i].edge} strokeWidth={1.8} />
      <Path d={`M29 15v${depth - 15}m-4 0h8M25 15h8`} fill="none" stroke={p.muted} strokeWidth={1.2} />
      {result && <Path d={`M52 ${depth + 17}v-35m-6 7 6-7 6 7`} fill="none" stroke={p.force} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />}
    </G>)}
  </Svg>;

  if (id === 'double-stretch') return <Svg width="100%" height={compact ? 70 : 98} viewBox="0 0 280 98" aria-hidden>
    {[159, 220].map((end, i) => {
      const coil = Array.from({ length: 10 }, (_, n) => `${39 + (end - 52) * (n + 1) / 10} ${n % 2 ? 6 : -6}`).join(' L');
      return <G key={end} x={11} y={i * 48 + 14}>
        <Path d="M32 -10v20m0-18-8 4m8 2-8 4m8 2-8 4" fill="none" stroke={p.draw} strokeWidth={1.4} />
        <Line x1={98} x2={98} y1={-12} y2={25} stroke={p.muted} strokeWidth={1.1} strokeDasharray="2 3" />
        <Path d={`M32 0h7L${coil}L${end} 0`} fill="none" stroke={colors[i].edge} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <Path d={`M98 22H${end}m-5-4 5 4-5 4M103 18l-5 4 5 4`} fill="none" stroke={colors[i].edge} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
        {result && <Circle cx={end} cy={0} r={4} fill={colors[i].edge} />}
      </G>;
    })}
  </Svg>;
  return null;
}
