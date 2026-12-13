import { useId, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, Path, Pattern, Rect, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { keepUnitsIn } from '@/content/units';
import { readAccelerationGraphDraft, reversalDemoEnd, reversalFrame, type AccelerationGraphDraft, type Prediction } from '@/physics/acceleration-graph';
import { signed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

const predictions: readonly [Prediction, string][] = [['east', 'East'], ['stopped', 'Stopped'], ['west', 'West']];

export function AccelerationGraphLab({ screen, saved, onDraft, onNext }: {
  screen: LabScreen; saved?: string; onDraft: (draft: string) => void; onNext: () => void;
}) {
  const { palette: p } = useTheme();
  const [draft, setDraft] = useState(() => readAccelerationGraphDraft(saved));
  const { time, prediction, completed } = draft;
  const frame = reversalFrame(time);
  const move = frame.direction === 'stopped' ? 'stopped for an instant' : `moving ${frame.direction}`;

  function update(next: AccelerationGraphDraft) {
    setDraft(next);
    onDraft(JSON.stringify(next));
  }

  const area = `Area: −2 m/s² × ${time} s = ${signed(frame.change, 0)} m/s`;
  const velocity = `v = +4 − ${Math.abs(frame.change)} = ${signed(frame.velocity, 0)} m/s`;
  const finding = time === 1 ? `${prediction === 'east' ? 'Yes, east.' : 'Still east.'} Negative acceleration slows the cart, but velocity is still positive.`
    : time === 2 ? 'The cart stops for an instant. Acceleration is still negative.'
    : 'Now it moves west. Area gives the **change** in velocity, not velocity itself.';

  return (
    <Frame center scrollToTop={time} footer={<MainButton label={time === reversalDemoEnd ? screen.action : 'Advance 1 s'}
      disabled={!prediction} onPress={time === reversalDemoEnd ? onNext : () => {
        const nextTime = time + 1;
        update({ prediction, time: nextTime, completed: completed || nextTime === reversalDemoEnd });
      }} />}>
      {time === 0 ? (
        <View style={styles.group}>
          <Title>{screen.title}</Title>
          <Body style={styles.reading}>{keepUnitsIn(screen.body)}</Body>
        </View>
      ) : (
        <View style={styles.clockRow}>
          <Text style={[styles.clock, { color: p.ink }]}>{`${time} s · x = ${frame.position} m`}</Text>
          <ToolButton label="Back 1 s" onPress={() => update({ ...draft, time: time - 1 })} />
        </View>
      )}
      <View style={[styles.paper, { borderColor: p.paperLine, backgroundColor: p.paper }]}
        accessible accessibilityRole="image"
        accessibilityLabel={`Cart at ${frame.position} metres after ${time} ${time === 1 ? 'second' : 'seconds'}, ${move}. Constant acceleration: −2 m/s². Velocity: ${signed(frame.velocity, 0)} m/s.`}>
        <SharedAxis time={time} />
      </View>
      {time === 0 ? (
        <View style={styles.buttons}>
          {predictions.map(([value, label]) => <ToolButton key={value} label={label} selected={prediction === value}
            onPress={() => update({ ...draft, prediction: value })} />)}
        </View>
      ) : (
        <View accessibilityLiveRegion="polite" style={styles.group}>
          <Body style={styles.reading}>{keepUnitsIn(area)}</Body>
          <Text style={[styles.velocity, { color: p.ink }]}>{keepUnitsIn(velocity)}</Text>
          <Body style={styles.reading}>{finding}</Body>
        </View>
      )}
      {time > 0 && completed && time !== reversalDemoEnd && <ToolButton label="Finish experiment" onPress={onNext} />}
    </Frame>
  );
}

function SharedAxis({ time }: { time: number }) {
  const { palette: p, dark } = useTheme();
  const shadeId = `acceleration-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { blue: { edge: blue }, teal: { edge: teal } } = motionTrace[dark ? 'dark' : 'light'];
  const frame = reversalFrame(time);
  const track = (x: number) => 52 + x * 57;
  const X = (t: number) => 52 + t * 76;
  const V = (v: number) => 181 - v * 8;
  const aZero = 74;
  const aTrace = 104;
  const cursorX = X(time);
  const cart = track(frame.position);
  const label = (x: number, y: number, value: string, anchor: 'start' | 'middle' | 'end' = 'start', color: string = p.ink) =>
    <SvgText x={x} y={y} fill={color} fontSize={14} fontFamily={font.bodyMedium} textAnchor={anchor}>{value}</SvgText>;

  // The enclosing image describes this frame as a whole.
  return <View style={styles.chart} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
    <Svg width="100%" height="100%" viewBox="0 0 300 225" aria-hidden>
      <Defs><Pattern id={shadeId} patternUnits="userSpaceOnUse" width={7} height={7} patternTransform="rotate(40)">
        <Line x1={0} x2={0} y1={0} y2={7} stroke={blue} strokeWidth={2} opacity={0.42} />
      </Pattern></Defs>
      {label(8, 15, 'Track · x (m)')}
      <Line x1={42} x2={290} y1={40} y2={40} stroke={p.muted} />
      {[0, 1, 2, 3, 4].map(x => <Line key={x} x1={track(x)} x2={track(x)} y1={40} y2={44} stroke={p.muted} />)}
      {label(track(0), 57, '0', 'middle')}{label(track(4), 57, '4', 'middle')}
      <Rect x={cart - 10} y={25} width={20} height={10} rx={2} fill={teal} />
      <Circle cx={cart - 6} cy={38} r={2.5} fill={p.ink} /><Circle cx={cart + 6} cy={38} r={2.5} fill={p.ink} />
      <Path d={`M ${cart} 24 V 41`} stroke={p.ink} strokeWidth={1} strokeDasharray="2 2" />

      <Path d={`M ${X(0)} ${aZero} V ${aTrace + 8} M ${X(0)} ${aZero} H ${X(3)} M ${X(0)} 145 V 202 M ${X(0)} ${V(0)} H ${X(3)}`}
        stroke={p.muted} strokeWidth={1.3} fill="none" />
      {label(59, 68, 'a (m/s²)')}{label(43, aZero + 5, '0', 'end')}{label(43, aTrace + 5, '−2', 'end')}
      {label(59, 137, 'v (m/s)')}{label(43, V(4) + 5, '+4', 'end')}{label(43, V(0) + 5, '0', 'end')}{label(43, V(-2) + 5, '−2', 'end')}
      <Line x1={X(0)} x2={X(3)} y1={aTrace} y2={aTrace} stroke={blue} strokeWidth={2.4} />
      <Rect x={X(0)} y={aZero} width={cursorX - X(0)} height={aTrace - aZero} fill={`url(#${shadeId})`} />
      <Line x1={cursorX} x2={cursorX} y1={aZero - 4} y2={204} stroke={p.ink} strokeWidth={1.2} strokeDasharray="4 4" />
      <Line x1={X(0)} x2={cursorX} y1={V(4)} y2={V(frame.velocity)} stroke={teal} strokeWidth={3} />
      <Circle cx={cursorX} cy={aTrace} r={3.5} fill={blue} stroke={p.paper} />
      <Circle cx={cursorX} cy={V(frame.velocity)} r={4.5} fill={teal} stroke={p.paper} />
      {[0, 1, 2, 3].map(t => <SvgText key={t} x={X(t)} y={220} textAnchor="middle" fill={p.ink} fontSize={14}
        fontFamily={time === t ? font.bodyBold : font.bodyMedium}>{t === 3 ? '3 s' : t}</SvgText>)}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  paper: { borderWidth: 1, borderRadius: radius.m, padding: 8 },
  clockRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  clock: { fontFamily: font.displaySemi, fontSize: 21, lineHeight: 27 },
  velocity: { fontFamily: font.displaySemi, fontSize: 21, lineHeight: 27 },
  chart: { width: '100%', maxWidth: 420, aspectRatio: 300 / 225, alignSelf: 'center' },
  reading: { fontSize: 17, lineHeight: 23 },
});
