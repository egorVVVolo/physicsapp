// The same diagram is used for a question, its worked explanation and the saved attempt.
// Only a correct answer or an explicit solution reveal may add the second layer of evidence.
import { Pressable, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import type { FreshItem } from './fresh-bank';
import { FreshPlot } from './FreshPlot';

type Mode = FreshItem['representation'];
type Props = { item: FreshItem; checked: boolean; selected?: string; rejected?: string; onSelect?: (id: string) => void };

const diagrams = {
  timeline: [106, 'Moving speed 6 metres per second. Average including the wait 4 metres per second.'],
  route: [124, 'A camera starts at the 5 metre mark, turns at 13 metres and finishes at 9 metres.'],
  'lap-clock': [106, 'Cumulative clock. End of lap 1: 35 seconds. Lap 2: 1 minute 12 seconds. Lap 3: 1 minute 55 seconds.'],
  intervals: [148, 'Velocity graph. A: 0 to 3 seconds, plus 2 metres per second. B: 3 to 5 seconds, minus 1 metre per second.'],
  belt: [122, 'The belt moves right at 1.5 metres per second for 4 seconds, then left at 2 metres per second for 3 seconds.'],
  'unknown-width': [156, 'Velocity rises linearly from zero to 3 metres per second in 4 seconds. It then steps to minus 2 metres per second for an unknown time. The second width is not to scale.'],
  'return-time': [150, 'Velocity falls along a straight line from plus 4 metres per second at zero seconds to minus 6 metres per second at 5 seconds.'],
  strobe: [110, 'Successive positions from right to left, at equal time intervals. The gaps shrink with every flash.'],
  opposing: [118, 'A is on the left moving right. B is on the right moving left.'],
  reversal: [150, 'Velocity rises along a straight line from minus 6 metres per second at zero seconds to plus 4 metres per second at 5 seconds.'],
} as const;

function isDiagram(mode: Mode): mode is keyof typeof diagrams {
  return mode !== 'word' && mode !== 'reasoning';
}

export function hasFreshDiagram(item: FreshItem) {
  return !!item.visual || isDiagram(item.representation);
}

// This snapshot contains distances, not a reconstruction of how the swimmers
// sped up. The same 20 s divisor preserves the 24:21 ratio on the second read.
export function swimComparison(item: FreshItem, solved: boolean, maxHeight = 144) {
  if (item.id !== 'pace-whistle') return;
  return (room: number) => room >= 104
    ? <SwimLanes solved={solved} height={Math.min(maxHeight, room - 1)} /> : null;
}

function SwimLanes({ solved, height }: { solved: boolean; height: number }) {
  const { palette: p, dark } = useTheme();
  const { teal, blue } = motionTrace[dark ? 'dark' : 'light'];
  function lane(name: string, y: number, metres: number, paint: typeof teal) {
    const end = 51 + 6 * metres;
    return <G transform={`translate(0 ${y})`}>
      <Text x={41} y={7} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={20}>{name}</Text>
      <Rect x={51} y={-17} width={end - 51} height={34} fill={paint.fill} opacity={0.45} />
      <Path d={`M51 0 H${end}`} stroke={paint.edge} strokeWidth={3} />
      <Circle cx={end} cy={0} r={7} fill={p.page} stroke={paint.edge} strokeWidth={4} />
      <Text x={252} y={7} textAnchor="middle" fill={paint.edge} fontFamily={font.bodySemi} fontSize={19}>
        {solved ? metres / 20 + ' m/s' : metres + ' m'}
      </Text>
    </G>;
  }
  return <View style={{ height }} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    testID={solved ? 'swim-averages' : 'swim-distances'}>
    <Svg width="100%" height="100%" viewBox="0 0 300 108">
      {lane('Jo', 29, 24, blue)}{lane('Sam', 79, 21, teal)}
      <Path d="M51 8 V100" stroke={p.draw} strokeWidth={4} />
      <Path d="M51 54 H204" stroke={p.muted} strokeWidth={2} strokeDasharray="5 6" />
      {solved && <Path d="M177 12 V70" stroke={p.muted} strokeWidth={2} strokeDasharray="5 5" />}
    </Svg>
  </View>;
}

export function FreshDiagram({ item, checked, selected, rejected, onSelect }: Props) {
  const { palette: p, dark, material } = useTheme();
  if (item.visual) return <FreshPlot visual={item.visual} reveal={checked} />;
  const mode = item.representation;
  if (!isDiagram(mode)) return null;
  const [height, description] = diagrams[mode];
  const { blue, teal } = motionTrace[dark ? 'dark' : 'light'];
  const ink = p.ink;
  const txt = (x: number, y: number, text: string, fill = ink, bold = false, size = 16) =>
    <Text x={x} y={y} fill={fill} fontFamily={bold ? font.bodyBold : font.bodyMedium} fontSize={size} textAnchor="middle">{text}</Text>;
  const rule = (x1: number, y1: number, x2: number, y2: number, color = p.lineStrong, width = 1.5, dashed = false) =>
    <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={width} strokeDasharray={dashed ? '5 4' : undefined} />;
  const arrow = (x1: number, y: number, x2: number, color = blue.edge) => {
    const n = Math.sign(x2 - x1);
    return <G>
      {rule(x1, y, x2 - n * 8, y, color, 3)}
      <Path d={'M' + x2 + ' ' + y + 'l' + (-n * 11) + ' -6v12Z'} fill={color} />
    </G>;
  };
  const dot = (x: number, y: number, color = blue.edge) =>
    <Circle cx={x} cy={y} r={4.5} fill={p.page} stroke={color} strokeWidth={2.5} />;
  const axes = (zero: number, end: number) => <G>
    {rule(42, 24, 42, end, p.muted)}
    {rule(42, zero, 261, zero, p.muted)}
    {txt(37, 16, 'v (m/s)', p.muted)}
    {txt(280, zero + 5, 't (s)', p.muted)}
    {txt(26, zero + 5, '0', p.muted)}
  </G>;

  let scene, revealed = '';
  switch (mode) {
    case 'timeline':
      scene = <G>
        <Path d="M22 55H90L78 72H36Z" fill={blue.fill} stroke={blue.edge} strokeWidth={2.5} strokeLinejoin="round"/>
        <Path d="M38 54V34H72L79 54M47 34V25H56V34" fill={p.page} stroke={p.draw} strokeWidth={2} strokeLinejoin="round"/>
        {[46, 56, 66].map(x => <Rect key={x} x={x-3} y={40} width={6} height={7} rx={1} fill={p.draw}/>)}
        <Path d="M14 79q7 -5 14 0t14 0t14 0t14 0t14 0t14 0" fill="none" stroke={teal.edge} strokeWidth={2.5}/>
        {rule(111, 53, 294, 53, p.line)}
        {txt(153, 35, 'Moving', p.muted)}
        {txt(153, 81, 'Whole trip', p.muted)}
        {txt(249, 35, checked ? '30 s' : '6 m/s', blue.edge, true, 20)}
        {txt(249, 81, checked ? '45 s' : '4 m/s', teal.edge, true, 20)}
      </G>;
      if (checked) revealed = ' Moving time 30 seconds; total time 45 seconds.';
      break;
    case 'route':
      scene = <G>
        {[30, 150, 270].map(x => <G key={x}>
          {rule(x, 30, x, 94, p.lineStrong, 1.5, true)}
          {txt(x, 114, x === 30 ? '5 m' : x === 150 ? '9 m' : '13 m', p.muted)}
        </G>)}
        {txt(30, 20, 'Start')}{txt(270, 20, 'Turn')}{txt(150, 62, 'Finish')}
        {arrow(30, 38, 270)}{dot(30, 38)}
        {rule(270, 38, 270, 78, p.muted, 2)}
        {arrow(270, 78, 150, teal.edge)}{dot(270, 78, teal.edge)}
        {checked && <G>{txt(150, 22, '8 m', blue.edge, true)}{txt(216, 63, '4 m', teal.edge, true)}</G>}
      </G>;
      if (checked) revealed = ' First leg 8 metres. Second leg 4 metres.';
      break;
    case 'lap-clock':
      scene = <G>
        {txt(150, 16, 'Elapsed time (min : s)', p.muted)}
        {rule(9, 60, 291, 60, p.line)}
        {['0:35', '1:12', '1:55'].map((time, i) => <G key={time}>
          {txt(52 + i * 98, 49, 'Lap ' + (i + 1), p.muted)}
          {txt(52 + i * 98, 88, time, checked && i !== 1 ? blue.edge : ink, true, 22)}
          {checked && i !== 1 && rule(24+i*98, 94, 80+i*98, 94, blue.edge, 2)}
        </G>)}
      </G>;
      if (checked) revealed = ' The interval is between the first and last readings.';
      break;
    case 'intervals': {
      const first = checked || selected === 'a', second = checked || selected === 'b';
      scene = <G>
        {first && <Rect x={42} y={34} width={126} height={44} fill={blue.fill}/>}
        {second && <Rect x={168} y={78} width={84} height={22} fill={checked ? teal.fill : blue.fill}/>}
        {axes(78, 125)}
        {rule(42, 100, 168, 100, p.lineStrong, 1, true)}
        {rule(168, 34, 168, 125, p.lineStrong, 1.5, true)}
        {rule(252, 100, 252, 125, p.lineStrong, 1, true)}
        {rule(42, 34, 168, 34, blue.edge, first ? 5 : 3)}
        {rule(168, 100, 252, 100, checked ? teal.edge : blue.edge, second ? 5 : 3)}
        {txt(23, 39, '+2')}{txt(23, 105, '−1')}
        {txt(42, 141, '0')}{txt(168, 141, '3')}{txt(252, 141, '5')}
        {txt(105, 61, checked ? 'A  +6 m' : 'A', ink, true, 17)}
        {txt(210, 121, checked ? 'B  −2 m' : 'B', ink, true, 17)}
      </G>;
      if (checked) revealed = ' A adds 6 metres. B takes the trolley back 2 metres.';
      break;
    }
    case 'belt':
      scene = <G>
        {txt(150, 21, '1.5 m/s for 4 s', blue.edge, true, 18)}
        {rule(32, 35, 32, 86, p.lineStrong, 1.5, true)}
        {rule(268, 35, 268, 86, p.lineStrong, 1.5, true)}
        {arrow(32, 39, checked ? 268 : 104)}
        {dot(32, 39)}
        {arrow(268, 80, checked ? 32 : 172, teal.edge)}
        {dot(268, 80, teal.edge)}
        {txt(150, 116, '2 m/s for 3 s', teal.edge, true, 18)}
        {txt(150, 65, checked ? 'Displacement' : 'Velocity', p.muted)}
      </G>;
      if (checked) revealed = ' The signed displacements are equal and opposite.';
      break;
    case 'unknown-width':
      scene = <G>
        {checked && <Path d="M42 84L174 30V84Z" fill={blue.fill}/>}
        {checked && <Rect x={174} y={84} width={84} height={36} fill={teal.fill}/>}
        {axes(84, 125)}
        {rule(42, 30, 174, 30, p.lineStrong, 1, true)}
        {rule(42, 120, 174, 120, p.lineStrong, 1, true)}
        {rule(174, 30, 174, 134, p.muted, 1.5, true)}
        {rule(42, 84, 174, 30, blue.edge, 3)}
        {rule(174, 120, 206, 120, blue.edge, 3)}
        {rule(226, 120, 258, 120, blue.edge, 3)}
        <Rect x={208} y={81} width={16} height={6} fill={p.page}/>
        <Path d="M208 90l6 -12M217 90l6 -12M208 126l6 -12M217 126l6 -12" stroke={p.draw} strokeWidth={2}/>
        {txt(23, 35, '+3')}{txt(23, 125, '−2')}
        {txt(42, 147, '0')}{txt(163, 147, '4')}
        <Path d="M177 126v5h81v-5" fill="none" stroke={p.muted} strokeWidth={1.5}/>
        {txt(218, 150, 'Δt = ?', ink, true)}
        {txt(233, 27, 'Return', p.muted)}{txt(233, 47, 'not to scale', p.muted)}
      </G>;
      if (checked) revealed = ' The positive triangle is partly cancelled by the negative region.';
      break;
    case 'return-time':
    case 'reversal': {
      const away = mode === 'return-time';
      const first = away ? 30 : 130, last = away ? 130 : 30;
      const cross = away ? 126 : 168;
      scene = <G>
        {[0, 1, 2, 3, 4, 5].map(t => <G key={t}>
          {rule(42 + 42*t, 26, 42 + 42*t, 130, p.line, 1)}
          {txt(42 + 42*t, 146, String(t), p.muted)}
        </G>)}
        {rule(42, 30, 252, 30, p.lineStrong, 1, true)}
        {rule(42, 130, 252, 130, p.lineStrong, 1, true)}
        {checked && away && <G><Path d="M42 30V70H126Z" fill={blue.fill}/><Path d="M126 70H210V110Z" fill={teal.fill}/></G>}
        {axes(70, 130)}
        {txt(23, 35, '+4')}{txt(23, 135, '−6')}
        {rule(42, first, 252, last, blue.edge, 3.5)}
        {dot(42, first)}{dot(252, last)}
        {checked && dot(cross, 70, teal.edge)}
        {checked && away && rule(210, 70, 210, 110, teal.edge, 2)}
      </G>;
      if (checked) revealed = away ? ' Two equal triangular areas cancel at 4 seconds.' : ' The velocity crosses zero at 3 seconds.';
      break;
    }
    case 'strobe': {
      // Equal changes in spacing: 110, 75, 40. Velocity still points left at the fourth flash.
      const marks = [268, 158, 83, 43];
      scene = <G>
        {arrow(218, 16, 280, p.draw)}{txt(207, 21, '+', p.muted, true, 20)}
        {rule(16, 54, 285, 54, p.lineStrong, 2)}
        {marks.map((x, i) => <G key={x}>
          <Circle cx={x} cy={54} r={12} fill={blue.fill} stroke={blue.edge} strokeWidth={2}/>
          <Circle cx={x - 3} cy={50} r={3.5} fill={p.page}/>
          {txt(x, 89, String(i + 1), ink, true, 17)}
          {checked && i > 0 && arrow(marks[i-1] - 4, 32, x + 4, teal.edge)}
        </G>)}
      </G>;
      break;
    }
    case 'opposing':
      scene = <G>
        {rule(12, 86, 288, 86, p.lineStrong, 2)}
        {[47, 253].map((x, i) => <G key={x}>
          <Rect x={x-31} y={46} width={62} height={30} rx={5} fill={i ? teal.fill : blue.fill} stroke={p.draw} strokeWidth={2}/>
          {txt(x, 67, i ? 'B' : 'A', ink, true, 18)}
          {[-18,18].map(dx => <Circle key={dx} cx={x+dx} cy={79} r={6} fill={material.metal} stroke={p.draw} strokeWidth={2}/>)}
          {arrow(x, 30, i ? 166 : 134, i ? teal.edge : blue.edge)}
          {txt(x, 18, 'v', p.muted)}
          {checked && arrow(x + (i ? -49 : 49), 103, x, p.draw)}
          {checked && txt(x + (i ? -62 : 62), 108, 'a', p.muted)}
        </G>)}
      </G>;
      if (checked) revealed = ' A accelerates left; B accelerates right.';
      break;
  }

  return <View style={{ width:'100%', maxWidth:318, aspectRatio:300 / height, alignSelf:'center' }}>
    <View accessible accessibilityRole="image" accessibilityLabel={description + revealed} style={{width:'100%',height:'100%'}}>
      <Svg width="100%" height="100%" viewBox={'0 0 300 ' + height} aria-hidden>
        {scene}
      </Svg>
    </View>
    {mode === 'intervals' && onSelect && !checked && ['a','b'].map((id, i) => <Pressable key={id}
      accessibilityRole="button" disabled={rejected === id} accessibilityState={{selected: selected === id, disabled: rejected === id}}
      accessibilityLabel={i ? 'Select stretch B, 3 to 5 seconds' : 'Select stretch A, 0 to 3 seconds'}
      onPress={() => onSelect(id)}
      style={{ position:'absolute', left:i ? '56%' : '14%', width:i ? '28%' : '42%', top:'14%', height:'72%', minHeight:44 }} />)}
  </View>;
}
