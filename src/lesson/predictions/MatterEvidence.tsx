import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import type { Fig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { type Palette } from '@/theme/tokens';
import { EvidencePlate, EvidenceRows } from './PredictionPlate';
import { matterSetup } from './matter-data';

type Sketch = NonNullable<ReturnType<typeof matterSetup>>['sketch'];

export function MatterEvidence({ lessonId, fig, room }: { lessonId: string; fig: Fig; room: number }) {
  const { palette: p } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const data = matterSetup(lessonId, fig);
  if (!data) return null;
  // At large type the facts earn the space. Never make the values in the small diagram the only readable copy.
  const sketchRoom = data.rows.length >= 3 ? 93 : data.rows.length === 2 ? 72 : 58;
  const showSketch = fontScale <= 1.25 && width >= 302 && room >= sketchRoom;
  // In a narrow tube comparison keep each diameter with its speed.
  const big = showSketch && room >= 112 && (data.sketch.kind !== 'balls' || width >= 360);
  return <EvidencePlate summary={data.spoken}>
    <View testID={'prediction-evidence-' + lessonId} style={showSketch && styles.scene}>
      {showSketch && <Svg viewBox="0 0 84 64" width={big ? 98 : 69} height={big ? 74 : 53} aria-hidden>
        <Apparatus sketch={data.sketch} p={p} />
      </Svg>}
      <View style={showSketch ? styles.facts : undefined}>
        <EvidenceRows rows={data.rows} />
      </View>
    </View>
  </EvidencePlate>;
}

const inkLine = { fill: 'none', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function zig(cx: number, top: number, bottom: number, coils: number) {
  const n = 2 * coils;
  return 'M' + cx + ' ' + top + Array.from({ length: n - 1 }, (_, i) =>
    'L' + (cx + (i % 2 ? -5 : 5)) + ' ' + (top + (i + 1) / n * (bottom - top))).join('') + 'L' + cx + ' ' + bottom;
}

function Apparatus({ sketch, p }: { sketch: Sketch; p: Palette }) {
  switch (sketch.kind) {
    case 'tank': {
      const line = Math.max(14, 55 - 2.2 * sketch.level);
      return <>
        <Rect x={10} y={line} width={59} height={55 - line} fill={p.force} opacity={0.14} />
        <Path d="M10 10V55H69V10" {...inkLine} stroke={p.draw} />
        <Path d={'M23 ' + (line - 4) + 'h31l-6 11H29Z'} fill={p.drawFillDark} stroke={p.draw} strokeWidth={1.6} />
        <Rect x={34} y={line - 16} width={13} height={12} rx={1.5} fill={p.drawFill} stroke={p.ink} strokeWidth={1.7} />
        <Line x1={8} y1={line} x2={78} y2={line} stroke={p.force} strokeWidth={1.8} strokeDasharray="3 3" />
        <Path d={'M73 ' + line + 'h6 M77 13V53'} {...inkLine} stroke={p.muted} />
      </>;
    }
    case 'balls': {
      const size = 9 / Math.max(sketch.small, sketch.large);
      return <>
        <Path d="M9 8v39a12 12 0 0 0 24 0V8 M49 8v39a12 12 0 0 0 24 0V8" {...inkLine} stroke={p.draw} />
        <Path d="M10 20h22v28a11 11 0 0 1 -22 0Z M50 20h22v28a11 11 0 0 1 -22 0Z" fill={p.force} opacity={0.13} />
        <Line x1={8} y1={28} x2={75} y2={28} stroke={p.muted} strokeWidth={1.4} strokeDasharray="3 4" />
        <Circle cx={21} cy={28} r={sketch.small * size} fill={p.drawFillDark} stroke={p.ink} strokeWidth={1.8} />
        <Circle cx={61} cy={28} r={sketch.large * size} fill={p.drawFillDark} stroke={p.ink} strokeWidth={1.8} />
      </>;
    }
    case 'spring': {
      const unit = 37 / Math.max(sketch.whole, sketch.half);
      const whole = 10 + sketch.whole * unit, half = 10 + sketch.half * unit;
      return <>
        <Path d="M10 8h64" {...inkLine} stroke={p.muted} />
        <Path d={zig(25, 8, whole, 4)} {...inkLine} stroke={p.force} />
        <Path d={zig(58, 8, half, 2)} {...inkLine} stroke={p.ink} />
        <Rect x={16} y={whole} width={18} height={12} rx={3} fill={p.force} />
        <Rect x={49} y={47} width={18} height={12} rx={3} fill={p.drawFillDark} stroke={p.ink} strokeWidth={1.3} />
        <Path d="M45 60h26" {...inkLine} stroke={p.muted} />
      </>;
    }
    case 'wire': {
      const width = 8 / Math.max(sketch.a.d, sketch.b.d);
      const len = 27 / Math.max(sketch.a.L, sketch.b.L);
      const pair = [{ x: 23, ...sketch.a }, { x: 60, ...sketch.b }];
      return <>
        <Path d="M9 9h65" {...inkLine} stroke={p.muted} />
        {pair.map(({ x, L, d }, i) =>
          <G key={x}>
            <Line x1={x} y1={9} x2={x} y2={9 + L * len} stroke={i === 0 ? p.force : p.ink} strokeWidth={2.5} />
            <Circle cx={x} cy={52} r={d * width}
              fill={i === 0 ? p.force : p.drawFillDark} stroke={i === 0 ? p.force : p.ink} strokeWidth={1.6} />
          </G>)}
      </>;
    }
    case 'copper': {
      const x = (reach: number) => 11 + reach * 58 / Math.max(sketch.reach, sketch.elbowStrain, 1);
      const y = (load: number) => 55 - load * 41 / Math.max(sketch.load, sketch.elbowStress, 1);
      const cx = x(sketch.reach), cy = y(sketch.load);
      return <>
        <Path d="M11 9v46h64" {...inkLine} stroke={p.muted} />
        <Path d={'M11 ' + cy + 'H' + cx + 'V55'} {...inkLine} stroke={p.muted} strokeDasharray="3 4" />
        <Path d={'M11 55' + (sketch.reach > sketch.elbowStrain ? 'L' + x(sketch.elbowStrain) + ' ' + y(sketch.elbowStress) : '') +
          'L' + cx + ' ' + cy} {...inkLine} stroke={p.force} strokeWidth={2.5} />
        <Circle cx={cx} cy={cy} r={3.5} fill={p.force} stroke={p.paper} strokeWidth={1} />
      </>;
    }
    case 'compression': {
      const hinge = 64;
      const unit = 29 / Math.max(sketch.from, sketch.to);
      return <>
        <Path d="M8 7v51 M8 25h65 M8 52h65" {...inkLine} stroke={p.muted} />
        {[sketch.from, sketch.to].map((at, i) => {
          const cy = 19 + 27 * i;
          const end = hinge - at * unit;
          const len = end - 10;
          const springs = Array.from({ length: 7 }, (_, j) => 'L' + (10 + (j + 1) * len / 8) + ' ' + (cy + (j % 2 ? 4 : -4))).join('');
          return <G key={i}>
            <Path d={'M10 ' + cy + springs + 'L' + end + ' ' + cy} {...inkLine} stroke={p.ink} />
            <Circle cx={end + 6} cy={cy} r={5} fill={p.force} />
            <Line x1={hinge + 5} y1={cy} x2={end + 12} y2={cy} stroke={p.muted} strokeWidth={1.4} strokeDasharray="2 4" />
          </G>;
        })}
      </>;
    }
  }
}
const styles = StyleSheet.create({
  scene: { flexDirection: 'row', alignItems: 'center', paddingLeft: 8 },
  facts: { flex: 1, minWidth: 0 },
});
