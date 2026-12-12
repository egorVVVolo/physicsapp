import { useContext, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Polyline } from 'react-native-svg';
import { SheetVisible } from '@/figures/anim';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, stroke } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';
import { dialText, wireScale, wireTrace, type WireReading, type WireTraceProps } from './wire-geometry';

export type { WireReading, WireTraceProps } from './wire-geometry';

type Trace = NonNullable<ReturnType<typeof wireTrace>>;
type Scale = ReturnType<typeof wireScale>;
const dash = [6, 4];
const diamond = 'M0 -4.5 L4.5 0 L0 4.5 L-4.5 0 Z';

function Key({ back, compact = false }: { back: boolean; compact?: boolean }) {
  const { palette: p } = useTheme();
  const width = compact ? 14 : 28;
  return <View style={[s.row, { columnGap: compact ? 2 : 5 }]}>
    <Svg width={width} height={16}>
      <Line x1={0} x2={width} y1={8} y2={8} stroke={back ? p.forceText : p.muted}
        strokeWidth={back ? stroke.force : stroke.body} strokeDasharray={back ? dash : undefined} />
      {back ? <G x={width / 2} y={8}><Path d={diamond} fill={p.forceText} /></G>
        : <Circle cx={width / 2} cy={8} r={4.5} fill={p.paper} stroke={p.muted} strokeWidth={stroke.body} />}
    </Svg>
    <Text style={[s.label, { color: p.ink }]}>{back ? 'Return' : 'Loading'}</Text>
  </View>;
}

// The cursor settles around a *recorded* point. Never animate through made-up measurements.
function Cursor({ index, x, y, live }: { index: number; x: number; y: number; live: boolean }) {
  const { palette: p } = useTheme();
  const previous = useRef(index);
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    if (!live || previous.current === index) return;
    previous.current = index;
    let frame: number;
    let start: number | undefined;
    function tick(now: number) {
      start ??= now;
      const t = Math.min(1, (now - start) / 160);
      setExtra(2.5 * (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, index]);
  return <Circle cx={x} cy={y} r={8 + extra} fill="none" stroke={p.forceText} strokeWidth={stroke.body} />;
}

function Plot({ trace, scale }: { trace: Trace; scale: Scale }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const visible = useContext(SheetVisible);
  const live = visible && !reduced;
  const { left, right, top, bottom, x, y, xTicks, yTicks, dx } = scale;
  const { loading, unloading, point, strip, zeros, index, emphasis } = trace;
  const series = (pairs: readonly WireReading[]) => pairs.map(([mm, n]) => x(mm) + ',' + y(n)).join(' ');
  const px = x(point[0]), py = y(point[1]);
  const joint = zeros?.length === 1;
  const marks = xTicks.flatMap(t => [0, 1, 2, 3, 4].map(i => {
    const at = x(t + dx * i / 5);
    return at > right ? '' : 'M' + at + ' ' + bottom + 'v' + (i ? 3 : 6);
  })).join('');
  return <Svg width="100%" height={scale.height}>
    {yTicks.slice(1).map(n => <Line key={n} x1={left} x2={right} y1={y(n)} y2={y(n)}
      stroke={p.paperLine} strokeWidth={stroke.hair} />)}
    <Path d={'M' + left + ' ' + top + 'V' + bottom + 'H' + right + marks}
      fill="none" stroke={p.muted} strokeWidth={stroke.thin} />
    {strip && <G>
      <Polygon points={series(strip)} fill={p.force} fillOpacity={0.22} />
      <Path d={'M' + x(strip[1][0]) + ' ' + y(strip[1][1]) + 'V' + bottom + 'H' + px + 'V' + py}
        fill="none" stroke={p.forceText} strokeWidth={stroke.thin} />
    </G>}
    {emphasis === 'reading' && point[1] > 0 &&
      <Path d={'M' + left + ' ' + py + 'H' + px + 'V' + bottom} stroke={p.forceText}
        strokeWidth={stroke.thin} strokeDasharray={[2, 3]} fill="none" />}
    <Polyline points={series(loading)} stroke={p.muted} strokeWidth={unloading ? stroke.thin : stroke.body} fill="none" />
    {unloading && unloading.length > 1 && <Polyline points={series(unloading)} stroke={p.forceText}
      strokeWidth={stroke.force + stroke.hair} strokeDasharray={dash} fill="none" />}
    {loading.map(([mm, n], i) => <Circle key={i} cx={x(mm)} cy={y(n)} r={unloading ? 5.5 : 4.5}
      fill={(!unloading && i === index) || (joint && !i) ? p.forceText : p.paper}
      stroke={zeros && !i ? p.forceText : p.muted} strokeWidth={stroke.body} />)}
    {unloading?.map(([mm, n], i) => joint && !n ? null :
      <G key={i} x={x(mm)} y={y(n)}><Path d={diamond} fill={p.forceText}
        stroke={zeros && !n ? p.forceText : 'none'} strokeWidth={stroke.body} /></G>)}
    {!(joint && !point[1]) && <Cursor key={[live, emphasis, loading, trace.leg].join(':')}
      index={index} x={px} y={py} live={live} />}
  </Svg>;
}

function Caption({ trace, inline }: { trace: Trace; inline: boolean }) {
  const { palette: p } = useTheme();
  const { zeros, strip, unloading } = trace;
  const label = [s.label, { color: p.ink }];
  if (inline && zeros?.length === 2) return <View style={[s.row, { marginHorizontal: -4, columnGap: 3 }]}>
    <Text style={label}>Start {dialText(zeros[0])}</Text>
    <Text style={label}>End {dialText(zeros[1])}</Text>
  </View>;
  const text = strip ? 'From ' + dialText(strip[1][0]) + (inline ? ', ' : ' mm, ') + strip[1][1] + ' N'
    : zeros?.length === 1 ? 'Start and end ' + dialText(zeros[0]) + (inline ? '' : ' mm')
    : zeros ? 'Start ' + dialText(zeros[0]) + ' · end ' + dialText(zeros[1]) + ' mm' : null;
  return <View style={[s.row, { flexDirection: 'row-reverse', flexWrap: 'wrap' }]}>
    {!inline && <Text style={[s.label, { color: p.muted }]}>Dial / mm</Text>}
    {text ? <Text style={label}>{text}</Text> : unloading && <Key back={false} />}
  </View>;
}

export function WireTraceFigure(props: WireTraceProps) {
  const { palette: p } = useTheme();
  const [width, setWidth] = useState(239);
  const [line, setLine] = useState(19);
  const trace = wireTrace(props);
  if (!trace) return null;
  const scale = wireScale(trace.loading, width, line);
  const { x, y, left, bottom, xTicks, yTicks, dx } = scale;
  const [mm, n] = trace.point;
  const tick = [s.label, s.tick, { color: p.muted }];
  // Use measured type. Move the legend beside the vertical title first, then
  // put the horizontal title between the outer graduations at very large sizes.
  const stack = width < line * 11.6;
  const inline = width < line * 9.2;
  const key = <Key back={trace.leg === 'return'} compact={width < line * 6.8} />;
  const end = xTicks.length - 1;
  const sparseX = x(dx) - left < line * 1.7;
  const sparseY = bottom - y(yTicks[1]) < line;
  const yStride = sparseY ? ((yTicks.length - 1) % 2 ? 3 : 2) : 1;
  return <View accessible accessibilityRole="image" accessibilityLabel={trace.label} aria-label={trace.label}
    style={[s.sheet, { backgroundColor: p.paper }]}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        {!stack && key}
        <View style={[s.row, { columnGap: 12, flexWrap: 'wrap' }, stack && { flexGrow: 1 }]}>
          <Text style={[s.value, { color: p.ink }]}>{dialText(mm)}<Text style={s.unit}> mm</Text></Text>
          <Text style={[s.value, { color: p.forceText, minWidth: line * 2.1, textAlign: 'right' }]}>{n}<Text style={s.unit}> N</Text></Text>
        </View>
      </View>
      <View style={[s.row, { columnGap: 0, flexWrap: 'wrap' }]}>
        <Text style={[s.label, { color: p.muted }]}
          onLayout={e => setLine(Math.ceil(e.nativeEvent.layout.height))}>Force / N</Text>
        {stack && key}
      </View>
      <View onLayout={e => setWidth(Math.floor(e.nativeEvent.layout.width))}>
        <Plot trace={trace} scale={scale} />
        {yTicks.map((f, i) => i % yStride ? null :
          <Text key={f} style={[...tick, { textAlign: 'right', left: 0, top: y(f) - line / 2,
            width: left - Math.ceil(line * 0.29) }]}>{f}</Text>)}
        {xTicks.map((d, i) => (inline ? i > 0 && i < end : sparseX && i % 2) ? null :
          <Text key={d} style={[...tick, { textAlign: 'center', left: x(d) - line * 0.85,
            top: bottom + 8, width: line * 1.7 }]}>{d}</Text>)}
        {inline && <Text style={[...tick, { textAlign: 'center', left: left + line / 4,
          top: bottom + 8, width: x(xTicks[end]) - left - line / 2 }]}>Dial/mm</Text>}
      </View>
      <Caption trace={trace} inline={inline} />
    </View>
  </View>;
}

const s = StyleSheet.create({
  sheet: { alignSelf: 'center', width: '100%', maxWidth: 430, borderRadius: radius.m, paddingHorizontal: 8, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 6 },
  value: { fontFamily: font.bodySemi, fontSize: 19, lineHeight: 24, fontVariant: ['tabular-nums'] },
  unit: { fontFamily: font.bodyMedium, fontSize: 15 },
  label: { fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 19, fontVariant: ['tabular-nums'] },
  tick: { position: 'absolute' },
});
