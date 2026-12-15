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
      {load > 0 && <>
        <Rect x={-27} y={length * 6} width={54} height={34} rx={6} fill={p.selectBg} {...line} />
        {label(0, length * 6 + 24, load + ' N')}
      </>}
    </G>;
  }
  // A shared waterline makes the extra draught visible after the prediction.
  function raft(x: number, loaded: boolean) {
    const top = loaded ? 81 : 68;
    return <G transform={`translate(${x} 0)`}>
      <Rect x={-60} y={top} width={120} height={38} rx={8} fill={p.drawFill} {...line} />
      <Path d={`M-59 ${top + 9} H59`} stroke={p.muted} strokeWidth={2} />
      {loaded && <G transform={`translate(0 ${top})`}>
        <Path d="M-23 -29 C-39 -29 -41 -45 -37 -48 C-33 -34 -19 -45 -14 -38 L4 -38
          L12 -54 Q22 -62 30 -48 L40 -44 Q42 -34 26 -33 L21 -23 L20 -2 H10 L8 -17
          H-10 L-17 -2 H-28 L-22 -15 Z" fill={p.selectBg} {...line} />
        <Path d="M9 -51 Q8 -33 17 -38 L20 -52" fill={p.drawFillDark} {...line} />
        <Circle cx={27} cy={-47} r={2.2} fill={p.ink} />
        <Path d="M7 -37 L23 -31" stroke={p.force} strokeWidth={4} />
      </G>}
      <Rect x={-68} y={97} width={136} height={25} fill={p.force} opacity={0.19} />
      <Path d="M-68 97 H68" stroke={p.force} strokeWidth={3} />
    </G>;
  }
  function drawing() {
    switch (id) {
      case 'glider-return': return <>
        {solved && <>
          <Path d="M52 16 V84 H192 Z M192 84 H262 V118 Z" fill={p.force} opacity={0.18} />
          {label(93, 73, '+4 m', p.forceText)}
          {label(188, 109, '2 s')}
          {label(238, 139, '−1 m', p.forceText)}
          <Path d="M237 122 L248 103" stroke={p.forceText} strokeWidth={2} />
        </>}
        <Path d="M52 6 V133 M43 84 H290" {...line} stroke={p.muted} fill="none" />
        <Path d="M52 118 H262 V84" fill="none" stroke={p.muted} strokeDasharray="4 5" strokeWidth={1.5} />
        <Path d="M52 16 L262 118" fill="none" stroke={p.force} strokeWidth={4} />
        {label(25, 23, '+4')}{label(25, 91, '0')}{label(25, 125, '−2')}
        {label(150, 21, 'v (m/s)')}{label(263, 75, '3 s')}
        {solved && <Circle cx={192} cy={84} r={5} fill={p.force} />}
      </>;
      case 'lift-brakes': return <>
        <Path d="M84 9 V135 H216 V9" {...line} fill="none" stroke={p.muted} />
        <Rect x={112} y={119} width={76} height={15} rx={5} {...line} fill={p.drawFillDark} />
        <Circle cx={150} cy={28} r={14} {...line} fill={p.drawFill} />
        <Path d="M131 73 V50 Q131 44 138 44 H162 Q169 44 169 50 V73 L162 76 V118 H138 V76 Z"
          {...line} fill={p.drawFill} />
        {solved ? <>
          {arrow(150, 70, 38, -90, p.force)}{arrow(150, 70, 56, 90, p.force)}
          <Circle cx={150} cy={70} r={5} fill={p.force} />
          {label(43, 40, 'Push', p.forceText)}{label(258, 126, 'Weight', p.forceText)}
        </> : <>{arrow(248, 92, 63, -90)}{label(248, 119, 'Up')}</>}
      </>;
      case 'carts-cancel': return <>
        <Path d="M4 114 H296" {...line} />
        {cart(solved ? 110 : 61, 1)}{cart(solved ? 190 : 239, 3)}
        {solved ? label(150, 35, '0 m/s', p.forceText) : <>
          {arrow(27, 41, 96, 0)}{arrow(256, 41, 32, 180)}
          {label(61, 25, '6 m/s')}{label(239, 25, '2 m/s')}
        </>}
      </>;
      case 'bike-roll': return <>
        {label(180, 22, solved ? 'Speed' : 'Kinetic energy')}
        {['Start', 'Now'].map((when, i) => <G key={when} transform={`translate(0 ${54 + 58 * i})`}>
          {label(36, 7, when)}
          {solved ? arrow(83, 0, i ? 198 : 66, 0, p.force) :
            Array.from({ length: i ? 9 : 1 }, (_, n) =>
              <Rect key={n} x={83 + n * 23} y={-17} width={19} height={34} rx={4} fill={p.force} />)}
        </G>)}
      </>;
      case 'dog-boards': return solved
        ? <>{raft(75, false)}{raft(225, true)}{label(75, 141, 'Before')}{label(225, 141, '+8 kg', p.forceText)}</>
        : <>{raft(150, true)}{label(245, 50, '8 kg')}</>;
      case 'spring-rest': return solved ? <>
        {spring(64, 8, 0)}{spring(147, 10, 2)}{spring(242, 14, 6)}
        <Path d="M25 10 H34 M29 10 V58 M25 58 H34" {...line} stroke={p.force} fill="none" />
        {label(64, 84, '8 cm', p.forceText)}
      </> : <>
        {spring(86, 10, 2)}{spring(214, 14, 6)}
        {label(34, 52, '10 cm')}{label(266, 52, '14 cm')}
      </>;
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
