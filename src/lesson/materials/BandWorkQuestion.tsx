// Display only. The question player owns attempt limits, shuffled order and grades.
import { View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { bandForce } from '@/physics/elastic';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import { Prompt } from '../text';
import type { ReactNode } from 'react';

export const bandMethods: Record<string, string> = {
  half: '½ F × x', right: 'Counting squares', full: 'F × x', gradient: 'Slope × x',
};

const gx = (cm: number) => 32 + 11 * cm;
const gy = (n: number) => 103 - 10 * n;
const trace = Array.from({ length: 101 }, (_, i) =>
  (i === 0 ? 'M' : 'L') + gx(i / 5) + ',' + gy(bandForce(i / 500))).join('');
const verticals = Array.from({ length: 10 }, (_, i) => 'M' + gx((i + 1) * 2) + ',23V103').join('');
const horizontals = Array.from({ length: 8 }, (_, i) => 'M32,' + gy(i + 1) + 'H252').join('');

export function BandWorkQuestion({ children }: { children: ReactNode }) {
  const { palette: p, dark } = useTheme();
  const { height, width } = useWindowDimensions();
  const color = motionTrace[dark ? 'dark' : 'light'].blue.edge;
  return <View style={{ gap: 6 }}>
    <Prompt compact>Work from 0 to 20 cm?</Prompt>
    <View accessible accessibilityRole="image"
      accessibilityLabel="Rubber-band loading graph. The line is curved, rising from zero force at zero extension to a final force F of 8 newtons at an extension x of 20 centimetres. Grid spacing: 2 centimetres horizontally and 1 newton vertically."
      style={{ backgroundColor: p.paper, borderRadius: 12 }}>
      <Svg aria-hidden width="100%" height={height <= 680 ? 140 : width < 600 ? 170 : 202} viewBox="0 0 280 140">
        <SvgText x={9} y={16} fill={p.label} fontSize={14} fontFamily={font.bodySemi}>Band force (N)</SvgText>
        <SvgText x={252} y={16} textAnchor="end" fill={p.ink} fontSize={14} fontFamily={font.bodySemi}>Final F = 8 N</SvgText>
        <Path d={verticals + horizontals} fill="none" stroke={p.paperLine} strokeWidth={1.2}/>
        <Path d="M32 20V103H255" stroke={p.label} strokeWidth={1.6} fill="none"/>
        <Path d={trace} stroke={color} fill="none" strokeWidth={2.8} strokeLinecap="round"/>
        <Circle cx={252} cy={23} r={3.5} fill={color}/>
        {[0,4,8].map(n => <SvgText key={n} x={26} y={gy(n)+4} textAnchor="end" fill={p.ink} fontSize={13}>{n}</SvgText>)}
        {[0,10,20].map(n => <SvgText key={n} x={gx(n)} y={119} textAnchor="middle" fill={p.ink} fontSize={13}>{n}</SvgText>)}
        <SvgText x={252} y={136} textAnchor="end" fill={p.label} fontSize={14}>Extension, x (cm)</SvgText>
      </Svg>
    </View>
    {children}
  </View>;
}
