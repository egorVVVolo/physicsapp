import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { PlotFig } from '@/content/types';
import { LabLabel } from '@/figures/FluidMaterials';
import { diagramLabel, traceSpeed } from '@/figures/fluids-layout';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, radius, touch } from '@/theme/tokens';
import { LessonRadio } from '@/ui/LessonRadio';
import { feedback } from '@/ui/feedback';

type Props = { fig: PlotFig; inspect?: boolean; caption?: string };
const times = [1, 3, 6];
const x0 = 40, x1 = 319, y0 = 173, y1 = 38;

/** Keep the same time while swiping between candidates. All readings,
 * including the ruler, come from the original assessment points. */
export function FluidTimeTrace({ fig, inspect, caption }: Props) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const [ms, setMs] = useState(1);
  const v = traceSpeed(fig, ms);
  const reading = `${ms} ms: ${v.toFixed(2)} cm s⁻¹`;
  const display = `${ms} ms · ${v.toFixed(2)} cm/s`;
  const X = (t: number) => x0 + t / fig.x.max * (x1 - x0);
  const Y = (speed: number) => y0 + speed / fig.y.max * (y1 - y0);
  const x = Array.from({ length: Math.round(fig.x.max / fig.x.tick) + 1 }, (_, i) => i * fig.x.tick);
  const y = Array.from({ length: Math.round(fig.y.max / fig.y.tick) + 1 }, (_, i) => i * fig.y.tick);
  const description = `${fig.description ?? fig.header}. ${reading}`;
  return <View style={s.rig}>
    {caption && <Text style={[s.caption, { color: p.ink }]}>{caption}</Text>}
    <View style={s.plot}>
      <Svg width="100%" height="100%" viewBox="0 0 340 226" {...diagramLabel(Platform.OS, description)}>
        <Rect width={340} height={226} rx={15} fill={p.paper} />
        <LabLabel x={x0} y={24} text={fig.y.label} anchor="start" />
        <LabLabel x={x1} y={27} text={display} size={24} strong color={c.text} anchor="end" />
        <Path d={x.map(t => `M${X(t)} ${y1} V${y0 + 5}`).join(' ') + ' ' + y.map(speed => `M${x0 - 5} ${Y(speed)} H${x1}`).join(' ')}
          stroke={p.lineStrong} strokeWidth={1} opacity={0.75} fill="none" />
        <Path d={`M${x0} ${y1} V${y0} H${x1}`} stroke={p.draw} strokeWidth={1.8} fill="none" />
        {x.map(t => <LabLabel key={t} x={X(t)} y={195} text={String(t)} color={p.label} />)}
        {y.map(speed => <LabLabel key={speed} x={x0 - 8} y={Y(speed) + 5} text={speed.toFixed(1)} anchor="end" color={p.label} />)}
        <LabLabel x={(x0 + x1) / 2} y={218} text={fig.x.label} />
        <Path d={`M${x0} ${Y(v)} H${X(ms)} V${y0}`} stroke={p.force} strokeWidth={2.4} strokeDasharray="5 4" fill="none" />
        <Path d={'M' + fig.points.map(pt => `${X(pt.x)} ${Y(pt.y)}`).join(' L')} stroke={c.text} strokeWidth={4.5}
          strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Circle cx={X(ms)} cy={Y(v)} r={8} fill={p.force} stroke={p.paper} strokeWidth={2} />
      </Svg>
    </View>
    {inspect && <View style={s.times} accessibilityRole="radiogroup" accessibilityLabel="Read speed at a time">
      {times.map(t => <LessonRadio key={t} accessibilityState={{ checked: t === ms }}
        accessibilityLabel={`Read at ${t} ms: ${traceSpeed(fig, t).toFixed(2)} cm s⁻¹`}
        onPress={() => { feedback.pick(); setMs(t); }}
        style={({ pressed }) => [s.time, { backgroundColor: t === ms || pressed ? p.selectBg : p.page,
          borderColor: t === ms ? p.select : p.lineStrong }]}>
        <Text style={[s.caption, { color: t === ms ? p.forceText : p.ink }]}>{t} ms</Text>
      </LessonRadio>)}
    </View>}
  </View>;
}

const s = StyleSheet.create({
  rig: { gap: 8, maxWidth: 420, width: '100%', alignSelf: 'center' },
  plot: { width: '100%', aspectRatio: 340 / 226 },
  caption: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  times: { flexDirection: 'row', gap: 8 },
  time: { flex: 1, minHeight: touch, paddingVertical: 4, borderWidth: 1.5, borderRadius: radius.m, justifyContent: 'center' },
});
