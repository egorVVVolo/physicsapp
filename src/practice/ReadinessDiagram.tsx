import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';

// The question always stands alone. The extra space on a tall screen can show
// the givens; the worked comparison appears only after the last attempt.
export function ReadinessDiagram({ id, solved = false, height = 152 }: {
  id: string; solved?: boolean; height?: number;
}) {
  const { palette: p } = useTheme();
  const line = { stroke: p.draw, strokeWidth: 2.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
  const label = (x: number, y: number, text: string, fill = p.ink) =>
    <Text x={x} y={y} textAnchor="middle" fill={fill} fontFamily={font.bodySemi} fontSize={20}>{text}</Text>;
  const arrow = (x: number, y: number, length: number, angle: number, ink = p.muted) =>
    <G transform={`translate(${x} ${y}) rotate(${angle})`}>
      <Path d={`M0 0 H${length} m-9 -7 l9 7 -9 7`} {...line} fill="none" stroke={ink} strokeWidth={4} />
    </G>;
  function cart(x: number, kg: number) {
    return <G transform={`translate(${x} 95)`}>
      <Rect x={-40} y={-37} width={80} height={37} rx={7} fill={kg === 3 ? p.selectBg : p.drawFill} {...line} />
      {label(0, -12, kg + ' kg')}
      {[-24, 24].map(dx => <Circle key={dx} cx={dx} cy={8} r={8} fill={p.page} {...line} strokeWidth={5} />)}
    </G>;
  }
  function boat(x: number, rise: number) {
    return <G transform={`translate(${x} 0)`}>
      <G transform={`translate(0 ${-rise})`}>
        <Rect x={-29} y={34} width={58} height={30} fill={p.drawFill} {...line} rx={3} />
        <Path d="M-60 61 H60 L37 104 H-37 Z" {...line} fill={p.page} />
        <Path d="M-44 70 H44" stroke={p.muted} strokeWidth={4} />
      </G>
      <Rect x={-67} y={78} width={134} height={36} fill={p.force} opacity={0.19} />
      <Path d="M-67 78 H67" stroke={p.force} strokeWidth={3} />
      {label(0, 137, rise ? 'Seawater' : 'Fresh water')}
    </G>;
  }
  function spring(x: number, length: number, load: number) {
    const dy = (length * 6 - 20) / 12;
    const coils = Array.from({length: 12}, (_, i) => `L${i % 2 ? 14 : -14} ${10 + (i + 0.5) * dy}`).join(' ');
    return <G transform={`translate(${x} 10)`}>
      <Path d={`M-28 0 H28 M0 0 V10 ${coils} L0 ${length * 6 - 10} V${length * 6}`} {...line} fill="none" />
      <Rect x={-27} y={length * 6} width={54} height={34} rx={6} fill={p.selectBg} {...line} />
      {label(0, length * 6 + 24, load + ' N')}
    </G>;
  }
  function drawing() {
    switch (id) {
      case 'puck-turn': return <>
        {solved && <>
          <Path d="M52 48 V126 L208 48 Z M208 48 H260 V22 Z" fill={p.force} opacity={0.16} />
          {label(100, 79, '9 m', p.forceText)}
          {label(208, 73, '3 s')}
        </>}
        <Path d="M52 6 V134 M43 48 H286" fill="none" {...line} stroke={p.muted} />
        <Path d="M52 126 L260 22" fill="none" stroke={p.force} strokeWidth={4} />
        <Path d="M52 22 H260 V48" fill="none" stroke={p.muted} strokeDasharray="4 5" strokeWidth={1.5} />
        {label(24, 28, '+2')}{label(24, 55, '0')}{label(24, 132, '−6')}
        {label(104, 17, 'v (m/s)')}{label(263, 73, '4 s')}
        {solved && <>
          <Circle cx={208} cy={48} r={5} fill={p.force} />
          <Path d="M280 21 L251 39" strokeWidth={2} stroke={p.forceText} />
          {label(278, 17, '1 m', p.forceText)}
        </>}
      </>;
      case 'lowering-crate': return <>
        <Path d="M107 4 H193 M150 4 V35 L107 55 M150 35 L193 55" fill="none" {...line} stroke={p.muted} />
        <Rect x={103} y={55} width={94} height={52} rx={4} {...line} fill={p.drawFill} />
        <Path d="M110 62 L190 100 M110 100 L190 62" fill="none" stroke={p.muted} strokeWidth={3} />
        {solved ? <>
          {arrow(150, 80, 66, -90, p.force)}{arrow(150, 80, 48, 90, p.force)}
          <Circle cx={150} cy={80} r={5} fill={p.force} />
          {label(88, 30, 'Tension', p.forceText)}{label(209, 134, 'Weight', p.forceText)}
        </> : <>{arrow(223, 35, 57, 90)}{label(226, 120, 'Down')}</>}
      </>;
      case 'carts-stick': return <>
        <Path d="M4 114 H296" {...line} />
        {cart(solved ? 110 : 61, 3)}{cart(solved ? 190 : 239, 1)}
        {solved ? <>{arrow(117, 41, 66, 0)}{label(150, 25, '0.5 m/s')}</> : <>
          {arrow(38, 41, 45, 0)}{arrow(281, 41, 90, 180)}
          {label(61, 25, '2 m/s')}{label(239, 25, '4 m/s')}
        </>}
      </>;
      case 'skier-brakes': return <>
        {solved && label(186, 20, 'Kinetic energy')}
        {['8 m/s', '4 m/s'].map((speed, i) => <G key={speed} transform={`translate(0 ${(solved ? 54 : 44) + 57 * i})`}>
          {label(39, 7, speed)}
          {solved ? [0,1,2,3].map(n => <Rect key={n} x={87 + 51 * n} y={-17} width={46} height={34} rx={5}
            stroke={i === 0 || !n ? p.force : p.muted} strokeWidth={2}
            fill={i === 0 || !n ? p.force : p.paper} strokeDasharray={i && n ? '4 4' : undefined} />)
            : arrow(87, 0, i ? 98 : 196, 0)}
        </G>)}
      </>;
      case 'boat-load': return solved ? <>{boat(75, 0)}{boat(225, 6)}{label(150, 18, 'Depth exaggerated', p.muted)}</> : boat(150, 0);
      case 'spring-readings': return <>
        {spring(86, 12, 3)}{spring(214, 14, 7)}
        {solved && <Path d="M114 82 H150 V94 H186" {...line} stroke={p.force} fill="none" strokeDasharray="4 4" />}
        {solved ? label(150, 70, '+2 cm', p.forceText) : <>{label(34, 52, '12 cm')}{label(266, 52, '14 cm')}</>}
      </>;
      default: return null;
    }
  }
  return <View testID={solved ? 'readiness-worked' : 'readiness-givens'} style={{ height }}
    aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width="100%" height="100%" viewBox="0 0 300 144">{drawing()}</Svg>
  </View>;
}
