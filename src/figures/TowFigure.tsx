// One horizontal force acts from the road at a driven tyre. The tow bar joins two
// separate masses; neither its internal tension nor the resulting acceleration is given.
import { Circle, G, Line, Path, Rect } from 'react-native-svg';
import type { TowFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { STILL } from './anim';
import { ForceArrow, Hatch, MonoLabel } from './draw';
import { Car } from './kit';

export const TOW_VB = { w: 340, h: 140 };
export function describeTow(fig: TowFig) {
  return `The car (${fig.car} kg) is connected by a tow bar to the trailer (${fig.trailer} kg) behind it. The road exerts a forward force of ${fig.drive} N on the car.`;
}
export function TowFigure({ fig }: { fig: TowFig }) {
  const { palette: p, soft, material, stroke } = useTheme();
  const road = 101;
  return (
    <G>
      <Hatch x1={18} x2={322} y={road} color={p.draw} />
      <Rect x={34} y={62} width={81} height={23} rx={3} fill={soft.B.fill} stroke={soft.B.edge} strokeWidth={stroke.body} />
      <Path d="M37 67 H112 M38 85 V89 H115 L153 92 H169" stroke={p.draw} fill="none" strokeWidth={stroke.body} strokeLinejoin="round" />
      <Circle cx={72} cy={92} r={9} fill={material.rubber} stroke={p.draw} strokeWidth={stroke.thin} />
      <Circle cx={72} cy={92} r={4.5} fill={material.metal} />
      <Car front={240} y={road} id="" roll={0} clock={STILL} />
      <MonoLabel x={75} y={47} text={`${fig.trailer} kg`} color={p.ink} size={12} />
      <MonoLabel x={202} y={47} text={`${fig.car} kg`} color={p.ink} size={12} />
      <Line x1={143} y1={94} x2={143} y2={115} stroke={p.label} strokeWidth={stroke.thin} />
      <MonoLabel x={143} y={128} text="tow bar" color={p.label} size={10} />
      <ForceArrow x1={223} y1={road} x2={309} y2={road} color={p.force} />
      <MonoLabel x={307} y={87} text={`${fig.drive} N`} color={p.forceText} size={12} anchor="end" />
    </G>
  );
}
