import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import { LessonRadio } from '@/ui/LessonRadio';
import { MainButton } from '@/ui/parts';
import { RadioGroup } from '@/ui/RadioGroup';
import { ballMass, extensionsCm, incomingSpeed, rebound, reboundSpeeds, stiffness, stretch, type Variation } from './variation';

export function ChangeOneThing({ kind, back }: { kind: Variation; back: () => void }) {
  // Start at the observation the learner just revealed. Exploring another setting never changes it.
  const [index, setIndex] = useState(2);
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const small = width < 380 || (height - safe.top - safe.bottom) / Math.max(1, fontScale) < 585;
  const ball = kind === 'rebound';
  const values = ball ? reboundSpeeds : extensionsCm;
  const speed = reboundSpeeds[index], cm = extensionsCm[index];
  const hit = rebound(speed), spring = stretch(cm);
  const value = ball ? hit.magnitude.toFixed(2) + ' kg·m/s' : spring.energy.toFixed(index === 0 ? 3 : 2) + ' J';
  const label = ball ? 'Impulse magnitude' : 'Stored energy';
  const unit = ball ? 'm/s' : 'cm';
  const control = ball ? 'Rebound speed' : 'Extension';

  return <View style={[s.screen, { backgroundColor: p.page, paddingTop: safe.top + (small ? 12 : 26), paddingBottom: safe.bottom + 12 }]}
    testID="daily-variation">
    <View style={[s.frame, small && s.compactFrame, { gap: small ? 6 : 13 }]}>
      <Text accessibilityRole="header" style={[s.heading, { color: p.ink }]}>{ball ? 'Rebound' : 'Spring energy'}</Text>
      <Text style={[s.context, { color: p.muted }]}>{ball ? `Ball B: ${ballMass.toFixed(2)} kg, arriving at +${incomingSpeed} m/s.` : `Same ${stiffness} N/m spring. Shaded area is stored energy.`}</Text>
      <View style={[s.instrument, { backgroundColor: p.paper, paddingVertical: small ? 6 : 14 }]}>
        <Instrument kind={kind} value={values[index]} short={small} />
        <View accessibilityLiveRegion="polite" style={s.readout} testID="daily-variation-readout">
          <Text style={[s.metricLabel, { color: p.muted }]}>{label}</Text>
          <Text style={[s.metric, { color: p.ink }]}>{value}</Text>
        </View>
      </View>
      <Text style={[s.controlTitle, { color: p.ink }]}>{control} ({unit})</Text>
      <RadioGroup accessibilityLabel={control} style={s.choices}>
        {values.map((v, i) => <LessonRadio key={v} testID={`daily-change-${i}`}
          accessibilityLabel={`${v} ${unit}${ball && v === 0 ? ', ball stops' : ''}`}
          accessibilityState={{checked: index === i}} onPress={() => setIndex(i)}
          style={({pressed}) => [s.choice, { borderColor: index === i ? p.select : p.lineStrong,
            backgroundColor: index === i || pressed ? p.selectBg : p.page }]}>
          <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
            style={[s.cellMark, { borderColor: index === i ? p.forceText : p.muted }]}>
            {index === i && <View style={[s.dot, { backgroundColor: p.forceText }]} />}
          </View><Text style={[s.choiceText, { color: index === i ? p.forceText : p.ink }]}>{v}</Text>
        </LessonRadio>)}
      </RadioGroup>
    </View>
    <View pointerEvents="box-none" style={[s.footer, small && s.compactFooter]}><MainButton testID="daily-variation-back" label="Back to result" onPress={back} /></View>
  </View>;
}

function Instrument({ kind, value, short }: {kind: Variation; value: number; short: boolean}) {
  const { palette: p, dark } = useTheme();
  const trace = dark ? motionTrace.dark : motionTrace.light;
  const after = value === 0 ? 'Ball stops' : 'After: −'+value+' m/s';
  const plotHeight = short ? 100 : 138;
  if (kind === 'rebound') {
    // Both arrows use the same origin and fixed velocity scale. A stopped ball has no arrow.
    const center = 153, reach = 33, tip = center - value * reach;
    return <Svg width="100%" height={plotHeight} viewBox="0 0 280 108" accessibilityRole="image"
      accessibilityLabel={`Incoming: +3 m/s. After impact: ${value === 0 ? 'the ball stops' : value+' m/s in the opposite direction'}.`}>
      <Path d="M153 23v58" stroke={p.paperLine} strokeDasharray="3 4" strokeWidth={1.5} />
      <SvgText fontFamily={font.bodyMedium} x={center} y={17} fill={p.label} fontSize={19} textAnchor="middle">Before: +3 m/s</SvgText>
      <Path d={`M${center} 33h99m-8-6 8 6-8 6`} fill="none" stroke={trace.blue.edge} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      {value > 0 && <Path d={`M${center} 65H${tip}m8-6-8 6 8 6`} fill="none" stroke={trace.teal.edge} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
      <Circle cx={center} cy={33} r={6} fill={trace.blue.fill} stroke={trace.blue.edge} strokeWidth={2} />
      <Circle cx={center} cy={65} r={6} fill={trace.teal.fill} stroke={trace.teal.edge} strokeWidth={2} />
      <SvgText fontFamily={font.bodyMedium} x={center} y={95} fill={p.ink} fontSize={19} textAnchor="middle">{after}</SvgText>
    </Svg>;
  }
  // 20 cm / 20 N are the full extents in every setting; both legs, not just the height, grow.
  const x = 56 + 8.5 * value, y = 89 - 3.25 * value;
  return <Svg width="100%" height={plotHeight} viewBox="0 0 280 116" accessibilityRole="image"
    accessibilityLabel={`Force–extension graph: at ${value} cm the force is ${stiffness * value / 100} N. The shaded triangle gives the energy.`}>
    <Path d="M56 24H226V89" stroke={p.paperLine} strokeWidth={1.5} fill="none" strokeDasharray="3 4" />
    <Path d={`M56 89L${x} ${y}V89Z`} fill={trace.teal.fill} />
    <Path d="M56 21v68h178" stroke={p.muted} strokeWidth={1.5} fill="none" />
    <Path d="M56 89 226 24" stroke={p.lineStrong} strokeWidth={2} fill="none" />
    <Path d={`M56 89L${x} ${y}V89`} stroke={trace.teal.edge} strokeWidth={2.2} fill="none" />
    <Circle cx={x} cy={y} r={4} fill={trace.teal.edge} />
    <SvgText fontFamily={font.bodyMedium} x={x - 6} y={y - 7} textAnchor="end" fill={p.ink} fontSize={18}>{value+' N'}</SvgText>
    <SvgText fontFamily={font.bodyMedium} x={51} y={28} textAnchor="end" fill={p.label} fontSize={19}>20 N</SvgText>
    <SvgText fontFamily={font.bodyMedium} x={55} y={108} textAnchor="middle" fill={p.label} fontSize={18}>0</SvgText>
    <SvgText fontFamily={font.bodyMedium} x={226} y={108} textAnchor="middle" fill={p.label} fontSize={19}>20 cm</SvgText>
  </Svg>;
}
const s = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 16 },
  frame: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', justifyContent: 'center', minHeight: 0 },
  compactFrame: { flex: 0, flexShrink: 0, justifyContent: 'flex-start' },
  compactFooter: { marginTop: 'auto', paddingTop: 12 },
  heading: { fontFamily: font.display, fontSize: 26, lineHeight: 31, letterSpacing: -0.5 },
  context: { fontFamily: font.body, fontSize: 17, lineHeight: 22 },
  instrument: { borderRadius: 16, paddingHorizontal: 12, marginVertical: 2 },
  readout: { alignItems: 'center' },
  metricLabel: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 21, textAlign: 'center' },
  metric: { fontFamily: font.display, fontSize: 25, lineHeight: 32, fontVariant: ['tabular-nums'], textAlign: 'center' },
  controlTitle: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  choices: { flexDirection: 'row', gap: 7 },
  choice: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1.5, justifyContent: 'center', alignItems: 'center', gap: 5, flexDirection: 'row' },
  cellMark: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  choiceText: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  footer: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingTop: 6 },
});
