import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text } from 'react-native-svg';
import { font, type Palette } from '@/theme/tokens';
import { lessonTransferArt } from './LessonTransferArt';

// These are optional visual readings of the question or its explanation, never
// the only copy of a value. On short screens Why? keeps the full worked figure.
export function quickCheckDiagram(id: string, solved: boolean, p: Palette) {
  const edge = { stroke: p.draw, strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  const guide = { ...edge, stroke: p.muted, strokeWidth: 2, strokeDasharray: '5 5' };
  const label = (x: number, y: number, words: string, color = p.ink) =>
    <Text x={x} y={y} textAnchor="middle" fill={color} fontFamily={font.bodySemi} fontSize={20}>{words}</Text>;
  function arrow(x: number, y: number, dx: number, dy: number, color = p.draw) {
    return <G transform={`translate(${x} ${y}) rotate(${Math.atan2(dy, dx) * 180 / Math.PI})`}>
      <Path {...edge} d={`M0 0 H${Math.hypot(dx, dy)} m-9 -7 l9 7 -9 7`} stroke={color} strokeWidth={4} />
    </G>;
  }
  function cart(x: number, incoming: boolean) {
    return <G transform={`translate(${x} 0)`}>
      {label(0, 23, solved ? (incoming ? '+6 kg m/s' : '−2 kg m/s') : (incoming ? '+3 m/s' : '−1 m/s'))}
      {incoming ? arrow(-45, 39, 90, 0) : arrow(15, 39, -30, 0)}
      <Rect x={-34} y={55} width={68} height={38} rx={6} {...edge} fill={p.drawFill} />
      {label(0, 81, '2 kg')}
      {[-21, 21].map(cx => <Circle key={cx} cx={cx} cy={99} r={7} {...edge} fill={p.page} strokeWidth={4} />)}
      <Path d="M-59 108 H70 V50 M70 76 h-5 l-3 -10 -4 20 -4 -20 -4 20 -4 -10 h-4" {...edge} />
      {label(0, 135, incoming ? 'Before' : 'After', p.muted)}
    </G>;
  }
  function spring(x: number, end: number) {
    const turn = (end - 30) / 10;
    return <Path {...edge} d={`M${x} 10 v10 l-10 0 ${Array.from({ length: 10 },
      (_, i) => `l${i % 2 ? -20 : 20} ${turn}`).join(' ')} h10 V${end}`} />;
  }
  function draw() {
    switch (id) {
      case 'gradient': return <>
        {/* The line crosses v = 0 at t = 5 s; its slope triangle spans 2–6 s. */}
        <Path d="M50 8 V128 M44 96 H284" {...edge} stroke={p.muted} />
        <Path d="M50 27 H106 V96 M50 119 H218 V96" {...guide} />
        {label(23, 33, '+6')}{label(29, 99, '0')}{label(23, 127, '−2')}
        {label(80, 19, 'm/s')}{label(106, 138, '2 s')}{label(218, 138, '6 s')}
        {solved && <>
          <Path d="M106 27 H218 V119 Z" fill={p.selectBg} />
          <Path d="M106 27 H218 V119" {...edge} />
          {label(162, 20, '4 s')}{label(259, 75, '−8 m/s')}
        </>}
        <Path d="M106 27 L218 119" {...edge} stroke={p.force} strokeWidth={4} />
        <Circle cx={106} cy={27} r={5} fill={p.force} />
        <Circle cx={218} cy={119} r={5} fill={p.force} />
      </>;
      case 'curved': return <>
        <Path d="M42 11 V109 H284" {...edge} />
        {label(22, 27, 'v')}{label(248, 135, 'Time')}
        {solved && <Path d="M42 90 Q144 -36 261 42 Z" fill={p.force} opacity={0.23} />}
        <Path d="M42 90 L261 42" {...guide} />
        <Path d="M42 90 Q144 -36 261 42" {...edge} stroke={p.force} strokeWidth={4} />
        {solved && <>
          <Path d="M138 45 L163 79" {...edge} stroke={p.forceText} strokeWidth={2} />
          {label(193, 98, 'Missed area', p.forceText)}
        </>}
      </>;
      case 'camera': return <>
        <Rect x={15} y={15} width={36} height={26} rx={5} {...edge} fill={p.drawFill} />
        <Path d="M51 24 l12 -6 v20 l-12 -6 Z M26 42 l-4 9 M43 42 l4 9" {...edge} fill={p.drawFillDark} />
        <Circle cx={45} cy={67} r={6} fill={p.draw} />
        <Path d="M54 87 L40 77 L32 93 L20 93 M32 93 L45 99 L43 111 M40 77 L26 75 L19 82"
          {...edge} strokeWidth={4} />
        {arrow(78, 28, 135, 0)}{arrow(78, 85, 81, 0)}
        {label(253, 35, '5 m/s')}{label(199, 92, '3 m/s')}
        {solved && <>
          <Path d="M159 95 V123 M213 37 V75 M213 99 V123" {...guide} />
          {arrow(213, 123, -54, 0)}{label(91, 130, '2 m/s west')}
        </>}
      </>;
      case 'route':
      case 'head-tail': {
        const route = id === 'route';
        const start = route ? 100 : 55;
        const end = route ? 172 : 245;
        return <>
          {arrow(start, 111, 172 - start, 0)}{arrow(172, 111, end - 172, -96)}
          {label((start + 172) / 2, 136, route ? '6 m' : 'A')}
          {label((172 + end) / 2 + 37, 74, route ? '8 m' : 'B')}
          {solved && <>
            {arrow(start, 111, end - start, -96, p.select)}
            {label(route ? 88 : 95, 51, route ? '10 m' : 'A + B', p.forceText)}
          </>}
          <Circle cx={start} cy={111} r={5} fill={p.draw} />
        </>;
      }
      case 'wall': return <>
        <Path d="M226 9 V124 H36" {...edge} strokeWidth={4} />
        <G transform="translate(85 118) rotate(-36)">
          <Path d="M0 -6 H170 M0 6 H170" {...edge} strokeWidth={4} />
          {Array.from({ length: 8 }, (_, i) => <Path key={i} d={`M${14 + i * 20} -6 v12`} {...edge} />)}
        </G>
        {solved && <>
          {arrow(226, 17, -80, 0, p.force)}{label(108, 24, 'Push', p.forceText)}
          {arrow(85, 124, 80, 0, p.force)}{label(181, 108, 'Friction', p.forceText)}
        </>}
      </>;
      case 'rebound': return <>{cart(66, true)}{cart(218, false)}</>;
      case 'beam': return <>
        <Rect x={30} y={62} width={240} height={12} rx={3} {...edge} fill={p.drawFill} />
        <Path d="M30 74 l-14 19 h28 Z M270 74 l-14 19 h28 Z" {...edge} fill={p.drawFillDark} />
        <Rect x={56} y={23} width={68} height={39} rx={4} {...edge} fill={p.drawFillDark} />
        {label(90, 50, '60 N')}
        <Path d="M30 100 v12 M90 79 v33 M270 100 v12 M30 106 H270" {...edge} stroke={p.muted} strokeWidth={2} />
        {label(60, 135, '1 m')}{label(180, 135, '3 m')}
        {solved && <>
          {arrow(270, 62, 0, -37, p.force)}
          {label(230, 29, '15 N', p.forceText)}
        </>}
      </>;
      case 'work': return <>
        <Path d="M69 43 V32 q0 -24 22 -24 t22 24 V43" {...edge} strokeWidth={4} />
        <Rect x={55} y={41} width={72} height={43} rx={7} {...edge} fill={p.drawFill} />
        {arrow(91, 62, 163, 0)}{arrow(91, 62, 0, 69, p.force)}
        {label(201, 49, '5 m')}{label(46, 125, '30 N', p.forceText)}
        {solved && <>
          <Path d="M107 62 V78 H91" {...edge} />
          {label(139, 103, '90°')}
        </>}
      </>;
      case 'submerged': return solved ? <>
        <Rect x={96} y={19} width={100} height={100} rx={2} {...edge} fill={p.drawFill} />
        <Rect x={36} y={59} width={228} height={76} fill={p.force} opacity={0.19} />
        <Path d="M36 59 H264" stroke={p.force} strokeWidth={3} />
        {label(146, 47, '40%')}{label(146, 96, '60%', p.forceText)}
      </> : <>
        <Rect x={38} y={15} width={78} height={78} rx={3} {...edge} fill={p.drawFill} />
        <Path d="M38 40 q18 -10 39 1 t39 0 M38 72 q20 7 39 0 t39 0" {...edge} stroke={p.muted} />
        <Rect x={184} y={15} width={78} height={78} fill={p.selectBg} />
        <Path d="M184 7 V93 H262 V7" {...edge} />
        <Path d="M185 15 H261" stroke={p.force} strokeWidth={3} />
        {label(77, 125, '600 kg/m³')}{label(223, 125, '1000 kg/m³')}
      </>;
      case 'parallel': {
        const bottom = solved ? 78 : 102;
        return <>
          <Path d="M58 10 H230" {...edge} strokeWidth={4} />
          <Path d="M65 54 H215" {...guide} />
          {solved ? <>{spring(97, bottom)}{spring(170, bottom)}
            {label(51, 41, '4 N')}{label(214, 41, '4 N')}</> : spring(134, bottom)}
          <Rect x={77} y={bottom} width={114} height={34} rx={5} {...edge} fill={p.drawFill} />
          {label(134, bottom + 24, '8 N')}
          <Path d={`M209 54 h12 M215 54 V${bottom} M209 ${bottom} h12`} {...edge} />
          {label(255, (54 + bottom) / 2 + 7, solved ? '2 cm' : '4 cm')}
        </>;
      }
      case 'spring-energy': return <>
        {solved && <>
          <Path d="M67 106 L243 18 V106 Z" fill={p.selectBg} />
          <Path d="M67 62 H243" {...guide} />
          {label(32, 69, '25 N')}
        </>}
        <Path d="M67 9 V106 H274" {...edge} />
        <Path d="M67 18 H243 V106" {...guide} />
        <Path d="M67 106 L243 18" {...edge} stroke={p.force} strokeWidth={4} />
        <Circle cx={243} cy={18} r={5} fill={p.force} />
        {label(32, 25, '50 N')}{label(49, 114, '0')}{label(243, 134, '20 mm')}
      </>;
      default: return lessonTransferArt(id, solved, p);
    }
  }
  const figure = draw();
  if (!figure) return;
  return (height = 144) => <View testID={solved ? 'quick-check-worked' : 'quick-check-givens'} style={{ height }}
    aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width="100%" height="100%" viewBox="0 0 300 144">{figure}</Svg>
  </View>;
}
