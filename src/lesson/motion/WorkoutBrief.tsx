import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { skate } from '@/content/motion/workout-lesson';
import type { TextScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

type Pick = 'speed' | 'velocity';

export function WorkoutBrief({ screen, onNext }: { screen: TextScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const [picked, setPicked] = useState<Pick>();
  const [length, task] = screen.body[0].split('\n');
  const solved = picked === 'velocity';

  function choose(choice: Pick) {
    setPicked(choice);
    if (choice === 'velocity') feedback.right();
    else feedback.wrong();
  }

  return <Frame center footer={<MainButton label="Continue" resultStatus={picked ? solved ? 'correct' : 'incorrect' : undefined} disabled={!solved} onPress={onNext} />}>
    <View style={{ gap: 4 }}>
      <Title>{screen.title ?? 'Motion workout'}</Title>
      <Text style={{ color: p.muted, fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 }}>{length}</Text>
    </View>
    <ReturnTrip picked={picked} />
    <View style={{ gap: 10, minHeight: 123 }}>
      <Body style={styles.cue} accessibilityLiveRegion="polite">{keepUnits(solved
        ? `Back at the start: mean velocity is ${skate.velocity} m/s. Mean speed = ${skate.distance} ÷ ${skate.elapsed} = ${skate.speed} m/s.`
        : picked ? `Both legs count: ${skate.distance} m in all. Which average uses only the change in position?`
          : task)}</Body>
      {!solved && <View style={styles.choices}>
        <ToolButton label="Mean speed" disabled={picked === 'speed'} onPress={() => choose('speed')} />
        <ToolButton label="Mean velocity" onPress={() => choose('velocity')} />
      </View>}
    </View>
  </Frame>;
}

function ReturnTrip({ picked }: { picked?: Pick }) {
  const { palette: p } = useTheme();
  const distance = picked === 'speed';
  const zero = picked === 'velocity';
  const caption = distance ? skate.distance + ' m travelled' : zero ? skate.displacement + ' m displacement' : 'Start';
  const label = `The skater goes ${skate.leg} metres east and ${skate.leg} metres back along the same line.`
    + (distance ? ` Total distance: ${skate.distance} metres.` : zero ? ` Displacement: ${skate.displacement} metres.` : '');
  return <View style={[styles.track, { backgroundColor: p.paper }]} testID="lesson-scene-motion-workout"
    accessible accessibilityRole="image" accessibilityLabel={label}>
    <Svg width="100%" height="100%" viewBox="0 0 300 135" aria-hidden>
      <Path d="M32 43 V91 M268 43 V91" stroke={p.muted} strokeWidth={2} strokeDasharray="3 4" fill="none" />
      <Path d="M32 43 H268 L256 35 M268 43 L256 51 M268 91 H32 L44 83 M32 91 L44 99"
        stroke={distance ? p.ink : p.force} strokeWidth={distance ? 5 : 4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <SvgText x={150} y={28} textAnchor="middle" fill={p.ink} fontFamily={font.bodyBold} fontSize={20}>{skate.leg + ' m east'}</SvgText>
      <SvgText x={150} y={77} textAnchor="middle" fill={p.ink} fontFamily={font.bodyBold} fontSize={20}>{skate.leg + ' m west'}</SvgText>
      {zero && <Path d="M32 43 V91" stroke={p.force} strokeWidth={3} />}
      <Circle cx={32} cy={43} r={6} fill={p.paper} stroke={p.ink} strokeWidth={3} />
      {zero && <Circle cx={32} cy={91} r={6} fill={p.paper} stroke={p.ink} strokeWidth={3} />}
      <SvgText x={15} y={124} fill={zero || distance ? p.forceText : p.ink} fontFamily={font.bodyBold} fontSize={19}>{caption}</SvgText>
      <SvgText x={285} y={124} textAnchor="end" fill={p.muted} fontFamily={font.bodySemi} fontSize={18}>Turn</SvgText>
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  track: { width: '100%', aspectRatio: 300 / 135, borderRadius: radius.m, overflow: 'hidden' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cue: { fontSize: 17, lineHeight: 23 },
});
