import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useTween } from '@/figures/anim';
import { useCopper, Wheel } from '@/figures/energy-kit';
import { fixed, sig } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, motion, radius, stroke } from '@/theme/tokens';
import { driveTimeline, type DriveRaceProps } from './ledger-geometry';

export type { DriveMoment, DriveRaceProps } from './ledger-geometry';

type Timeline = NonNullable<ReturnType<typeof driveTimeline>>;
type Reading = ReturnType<Timeline['at']>['a'];

// Both nameplates have the same silhouette. No time, rate or output scale until disclosure.
function Machine({ pump }: { pump: boolean }) {
  const { m, c } = useCopper();
  return <Svg width={45} height={34} viewBox="0 0 45 34">
    <Path d="M7 25H31L34 32H4Z" fill={m.metalSide} />
    {pump ? <>
      <Path d="M20 19V8H38V3" stroke={m.metalSide} strokeWidth={10} fill="none" strokeLinejoin="round" />
      <Path d="M20 19V8H38V3" stroke={m.waterLine} strokeWidth={5} fill="none" strokeLinejoin="round" />
      <Circle cx={19} cy={17} r={14} fill={c.side} />
      <Circle cx={17} cy={15} r={12} fill={c.face} />
      <Wheel x={17} y={15} r={8} />
    </> : <>
      <Rect x={28} y={14} width={15} height={6} rx={2} fill={m.metalSide} />
      <Rect x={3} y={7} width={32} height={21} rx={6} fill={c.side} />
      <Rect x={3} y={6} width={28} height={19} rx={5} fill={c.face} />
      <Path d="M9 10V21M15 10V21M21 10V21" stroke={c.inner} strokeWidth={3} strokeLinecap="round" />
      <Wheel x={32} y={17} r={8} />
    </>}
  </Svg>;
}

function Nameplates({ scene, inputJ, a, b }: DriveRaceProps) {
  const { palette: p } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [line, setLine] = useState(22);
  const large = line > 24 || fontScale > 1.1;
  const unit = scene === 'drives' ? 'drive' : 'pump';
  const input = sig(inputJ / 1000);
  const summary = `Each ${unit} uses ${input} kilojoules of electrical energy. Constant useful output power and run time: ` +
    `A, ${a.usefulW} watts for ${sig(a.seconds)} seconds. B, ${b.usefulW} watts for ${sig(b.seconds)} seconds.`;
  return <View accessible accessibilityRole="image" accessibilityLabel={summary} aria-label={summary}
    style={[s.sheet, { backgroundColor: p.paper }]}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.group}>
      <View style={s.row}>
        <Text style={[s.label, { color: p.ink }]}>Input per {unit}</Text>
        <Text style={[s.number, { color: p.ink }]}>{input} kJ</Text>
      </View>
      <View style={s.table}>
        <View style={[s.identity, large && s.letterOnly]} />
        <Text style={[s.label, s.rating, { color: p.muted }]}>Useful power</Text>
        <Text style={[s.label, s.time, { color: p.muted }]}>Time</Text>
      </View>
      {[a, b].map(({ usefulW, seconds }, i) =>
        <View key={i} style={[s.table, s.record, { borderColor: p.paperLine }]}>
          <View style={[s.identity, large && s.letterOnly]}>
            {!large && <Machine pump={scene === 'pumps'} />}
            <Text style={[s.label, s.letter, { color: p.ink }]} onLayout={e => setLine(e.nativeEvent.layout.height)}>
              {i === 0 ? 'A' : 'B'}
            </Text>
          </View>
          <Text style={[s.number, s.rating, { color: p.ink }]}>{usefulW} W</Text>
          <Text style={[s.number, s.time, { color: p.ink }]}>{sig(seconds)} s</Text>
        </View>)}
    </View>
  </View>;
}

const display = (n: number, dp: number) => {
  const label = fixed(n, dp);
  return Math.abs(n - Number(label)) > 1e-8 ? '≈' + label : label;
};
function timeLabel(t: number, spoken = false) {
  // Keep the crossing exact: 240 W for 13.33 s gives 3199.2 J, not 3200 J.
  const whole = Math.floor(t);
  if (whole && t === whole + 1 / 3) return whole + (spoken ? ' and one third' : '⅓');
  const label = display(t, t >= 10 && Number.isInteger(t) ? 1 : 2);
  return spoken ? label.replace('≈', 'about ') : label;
}

function status(reading: Reading, short = false) {
  if (short) return reading.stopped ? 'Off' : 'On';
  return reading.stopped ? 'Stopped' : 'Running';
}

function Strip({ id, reading, short }: { id: string; reading: Reading; short: boolean }) {
  const { palette: p, level } = useTheme();
  const copper = level(levelColors.energy);
  const end = 260 * reading.share;
  return <View style={s.lane}>
    <View style={s.row}>
      <Text style={[s.label, { color: p.ink }]}>{id}  {status(reading, short)}</Text>
      <Text style={[s.number, { color: p.ink }]}>{display(reading.joules, 0)} J</Text>
    </View>
    <Svg height={16} width="100%" viewBox="0 0 260 16" preserveAspectRatio="none">
      <Rect y={1} width={260} height={14} rx={3} fill={p.drawFill} />
      <Rect y={1} width={end} height={14} rx={2} fill={copper.text} />
      <Path d="M65 1V15M130 1V15M195 1V15" stroke={p.paper} strokeOpacity={0.75} strokeWidth={stroke.thin} />
      {end >= 13 && <Path d={reading.stopped ? `M${end - 9} 5h5v6h-5Z` : `M${end - 9} 4l5 4-5 4Z`} fill={p.paper} />}
      <Path d={`M${end} 0v16`} stroke={p.ink} strokeWidth={stroke.body} />
    </Svg>
  </View>;
}

/** Seek through a single clock. Both motors and both numeric readings use that
 * instant, even on a backwards seek. Never interpolate two endpoint lengths:
 * that would change the rate before the first machine stopped. */
function Sweep({ inputJ, timeline }: { inputJ: number; timeline: Timeline }) {
  const { palette: p } = useTheme();
  const { fontScale } = useWindowDimensions();
  // Leave room for the ≈ prefix while seeking, without shifting the controls.
  const [line, setLine] = useState(22);
  const short = line > 38 || fontScale > 1.7;
  const t = useTween(timeline.seconds, undefined, motion.scene);
  const current = timeline.at(t);
  // Announce the selected still once, not every frame of the transition.
  const final = timeline.at(timeline.seconds);
  const spoken = (lane: Reading) => `${status(lane)}, ${display(lane.joules, 0)} joules`;
  const summary = `Useful energy at ${timeLabel(timeline.seconds, true)} seconds. ` +
    `A: ${spoken(final.a)}. B: ${spoken(final.b)}. Both scales run from zero to the full input of ${inputJ} joules.`;
  return <View accessible accessibilityRole="image" accessibilityLabel={summary} aria-label={summary}
    accessibilityLiveRegion="polite" style={[s.sheet, { backgroundColor: p.paper }]}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.group}>
      <View style={s.row}>
        <Text style={[s.label, s.heading, { color: p.ink }]}>Useful energy</Text>
        <View style={s.clock}>
          <Svg width={18} height={20} viewBox="0 0 18 20">
            <Circle cx={9} cy={11} r={7.5} fill="none" stroke={p.muted} strokeWidth={stroke.body} />
            <Path d="M7 1h4M9 1v2M9 6v5l3 2" stroke={p.muted} strokeWidth={stroke.body} fill="none" strokeLinecap="round" />
          </Svg>
          <Text style={[s.number, { color: p.ink }]}>{timeLabel(t)} s</Text>
        </View>
      </View>
      <Strip id="A" reading={current.a} short={short} />
      <Strip id="B" reading={current.b} short={short} />
      <View style={s.row}>
        <Text style={[s.label, { color: p.muted }]} onLayout={e => setLine(e.nativeEvent.layout.height)}>0 J</Text>
        <Text style={[s.label, { color: p.muted }]}>{inputJ} J input</Text>
      </View>
    </View>
  </View>;
}

export function DriveRaceFigure(props: DriveRaceProps) {
  const timeline = driveTimeline(props);
  if (!timeline) return <Nameplates {...props} />;
  // Only moment changes animate. A fresh problem must not inherit the previous clock.
  const { scene, inputJ, a, b } = props;
  const run = [scene, inputJ, a.usefulW, a.seconds, b.usefulW, b.seconds].join(':');
  return <Sweep key={run} timeline={timeline} inputJ={inputJ} />;
}

const s = StyleSheet.create({
  sheet: { width: '100%', maxWidth: 430, alignSelf: 'center', borderRadius: radius.m, padding: 10 },
  group: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 6 },
  label: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, flexShrink: 1 },
  heading: { maxWidth: '50%' },
  number: { flexShrink: 0, fontFamily: font.bodyBold, fontSize: 20, lineHeight: 25, fontVariant: ['tabular-nums'] },
  table: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  identity: { width: 65, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  letterOnly: { width: 26 },
  letter: { fontFamily: font.bodyBold },
  rating: { flex: 1.3, textAlign: 'center' },
  time: { flex: 1, textAlign: 'right' },
  record: { borderTopWidth: 1, paddingTop: 4, minHeight: 38 },
  lane: { gap: 2 },
  clock: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
