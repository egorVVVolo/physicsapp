import { memo } from 'react';
import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { useRig } from './Studio';

export const Canopy = memo(function Canopy({ x, y, width, length }: { x: number; y: number; width: number; length: number }) {
  const { p, enamel, shade, rim, gold, light } = useRig();
  return (
    <G transform={`translate(${x} ${y})`}>
      <Path d={[-1, -0.5, 0, 0.5, 1].map(side => `M${side * width / 2} 0 L${side * 8} ${length}`).join('')} stroke={p.muted} strokeWidth={1.3} />
      <G transform={`scale(${width / 120} ${Math.max(width / 120, 0.52)})`}>
        <Path d="M-60 1 C-56 -32 -28 -44 0 -44 Q52 -44 60 1 Q44 12 0 11 Q-43 11 -60 1" fill={shade} />
        <Path d="M-60 2 Q-50 -43 0 -44 Q50 -43 60 2 Q44 -9 30 1 Q14 -10 0 0 Q-16 -10 -30 1 Q-44 -9 -60 2Z" fill={enamel} />
        <Path d="M-60 2 Q-49 -43 0 -44 Q-29 -40 -30 1 Q-44 -9 -60 2Z" fill={gold} />
        <Path d="M0 -44 Q29 -40 30 1 Q44 -9 60 2 Q49 -43 0 -44Z" fill={gold} />
        <Path d="M-30 1 Q-29 -40 0 -44 Q-9 -32 0 0 Q-16 -10 -30 1Z" fill={rim} />
        <Path d="M-48 -20 Q-36 -38 -11 -40" stroke={light} strokeWidth={2.2} opacity={0.76} strokeLinecap="round" fill="none" />
        <Ellipse cy={-43} rx={8} ry={2} fill={shade} />
      </G>
    </G>
  );
});

/** Harness at the origin. The limbs track the change in posture, not the
 * relative speed. Nobody can infer the answer to the tuck graph from a trail. */
export const Diver = memo(function Diver({ x, y, scale = 1, suspension = 0, tucked }: {
  x: number; y: number; scale?: number; suspension?: number; tucked?: boolean;
}) {
  const { m, enamel, shade, rim, light, gold, black, aqua, sea } = useRig();
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      {[-1, 1].map(side => {
        const elbow = tucked ? 15 : 30 - 12 * suspension;
        const hand = tucked ? 2 : 43 - 27 * suspension;
        const reach = tucked ? 14 : -25 - 2 * suspension;
        const knee = tucked ? 19 : 23 - 15 * suspension;
        const shin = tucked ? 8 : 35 - 25 * suspension;
        const foot = tucked ? 31 : 17 + 27 * suspension;
        return (
          <G key={side} transform={`scale(${side} 1)`} strokeLinecap="round" strokeLinejoin="round" fill="none">
            <Path d={`M6 9 L${knee} ${tucked ? 5 : 27} L${shin} ${foot}`} stroke={shade} strokeWidth={12} />
            <Path d={`M6 9 L${knee} ${tucked ? 5 : 27} L${shin} ${foot}`} stroke={enamel} strokeWidth={8} />
            <Path d={`M${shin} ${foot} l5 -1`} stroke={black} strokeWidth={9} />
            <Path d={`M7 -10 L${elbow} -4 L${hand} ${reach}`} stroke={sea} strokeWidth={10} />
            <Path d={`M7 -12 L${elbow} -6 L${hand} ${reach}`} stroke={aqua} strokeWidth={6} />
            <Circle cx={hand} cy={reach} r={5} fill={black} />
          </G>
        );
      })}
      <Rect x={-15} y={-18} width={30} height={36} rx={9} fill={shade} />
      <Rect x={-12} y={-16} width={24} height={30} rx={9} fill={enamel} />
      <Path d="M-11 -12 L10 12 M11 -12 L-10 12" stroke={gold} strokeWidth={3} />
      <Rect x={-4} y={-3} width={8} height={6} rx={1} fill={black} />
      <Path d="M-12 -20 Q-21 -23 -16 -37 Q-8 -44 -3 -35 L-1 -24Z" fill={m.hairA} />
      <Circle cy={-23} r={14} fill={gold} stroke={shade} strokeWidth={1.5} />
      <Rect x={-11} y={-29} width={22} height={14} rx={7} fill={black} />
      <Path d="M-8 -22 Q-7 -26 -1 -26" fill="none" stroke={light} strokeWidth={2} strokeLinecap="round" />
      <Path d="M-4 -9 H4" stroke={rim} strokeWidth={3} />
    </G>
  );
});

/** Each added case contributes another lip, not a larger frontal area. */
export const CakeCase = memo(function CakeCase({ count }: { count: number }) {
  const { enamel, shade, rim, light, gold, brass } = useRig();
  return (
    <G>
      <Path d="M-61 -20 L-42 23 Q0 37 42 23 L61 -20Z" fill={enamel} />
      {Array.from({ length: 10 }, (_, i) => {
        const u = i * 12 - 60;
        const y = 31 - 8 * Math.pow(u / 60, 2);
        return <Path key={u} d={`M${u} -18 h7 L${(u + 5) * 0.7} ${y} H${u * 0.7}Z`} fill={i < 5 ? rim : shade} />;
      })}
      {Array.from({ length: count }, (_, i) => (
        <Ellipse key={i} cy={-17 - i * 5} rx={61} ry={12} fill={brass} stroke={shade} strokeWidth={1.2} />
      ))}
      <Ellipse cy={-18 - (count - 1) * 5} rx={60} ry={11} fill={gold} stroke={light} strokeWidth={2} />
      <Ellipse cy={-18 - (count - 1) * 5} rx={52} ry={7.5} fill={brass} />
    </G>
  );
});
