import { Circle, G, Path, Rect } from 'react-native-svg';
import type { TowFig } from '@/content/types';
import { Cargo, Note, Vector, Rail, Wheel, useRig } from './forces/Studio';

export const TOW_VB = { w: 340, h: 150 };
export function describeTow(fig: TowFig) {
  return `The car (${fig.car} kg) is connected by a tow bar to the trailer (${fig.trailer} kg) behind it. The road exerts a forward force of ${fig.drive} N on the car.`;
}
export function TowFigure({ fig }: { fig: TowFig }) {
  const { p, m, enamel, shade, rim, gold, sea, aqua, black, light } = useRig();
  return (
    <G>
      <Rail x={9} y={109} w={321} />
      <Cargo x={56} y={60} scale={0.64} />
      <Rect x={15} y={68} width={84} height={23} rx={3} fill={sea} />
      <Rect x={14} y={66} width={84} height={19} rx={3} fill={aqua} />
      <Path d="M22 69 H93" stroke={light} strokeWidth={2} opacity={0.55} />
      <Path d="M79 88 H152" stroke={black} strokeWidth={6} />
      <Wheel x={56} y={96} r={13} />
      <Circle cx={138} cy={88} r={5} fill={m.metal} stroke={black} strokeWidth={2} />
      <Path d="M144 86 V57 Q144 47 153 46 H198 Q208 46 215 54 L227 67 L249 71 Q255 73 255 83 V95 H144Z" fill={enamel} />
      <Path d="M147 94 H255 V84 H146Z" fill={shade} />
      <Path d="M154 51 H176 V66 H154Z M182 51 H198 Q205 51 211 58 L218 66 H182Z" fill={black} />
      <Path d="M156 53 H173 L159 64 H156Z M184 53 H201 L191 64 H184Z" fill={rim} />
      <Rect x={247} y={74} width={8} height={7} rx={2} fill={gold} />
      <Path d="M178 72 H186 M148 48 H199" stroke={light} strokeWidth={2} />
      <Wheel x={166} y={95} r={14} />
      <Wheel x={231} y={95} r={14} />
      <Note primary x={56} y={27}>{`${fig.trailer} kg`}</Note>
      <Note primary x={198} y={27}>{`${fig.car} kg`}</Note>
      <Path d="M118 91 V127" stroke={p.muted} strokeWidth={1.6} />
      <Note x={118} y={143} size={19} ink={p.muted}>Tow bar</Note>
      <Vector x1={231} y1={109} x2={324} y2={109} color={p.force} />
      <Note primary x={332} y={76} ink={p.forceText} anchor="end">{`${fig.drive} N`}</Note>
    </G>
  );
}
