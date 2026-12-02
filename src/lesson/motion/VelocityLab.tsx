import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { LabScreen, VelocityExperiment } from '@/content/types';
import { chase, curvedVelocity, rounded, signedJourney, signedTripDuration } from '@/physics/motion-lab';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { Slider } from '@/ui/Slider';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { TrolleyTrack, VelocityPlot } from './VelocityPlot';

type Props = { experiment: VelocityExperiment; screen: LabScreen; onNext: () => void };
const duration: Record<VelocityExperiment, number> = { velocityJourney: signedTripDuration, velocitySlope: 4, velocityPursuit: 6 };
const format = (n: number) => String(rounded(n, 1)).replace('-', '−');
const withSign = (n: number) => rounded(n, 1) > 0 ? `+${format(n)}` : format(n);

export function VelocityLab({ experiment, screen, onNext }: Props) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const end = duration[experiment];
  const atEnd = time >= end;
  const journey = experiment === 'velocityJourney';
  const pursuit = experiment === 'velocityPursuit';
  const position = signedJourney(time);
  const curve = curvedVelocity(time);
  const pair = chase(time);

  useEffect(() => {
    if (!playing || reduced) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const elapsed = Math.min(0.1, (now - last) / 1000);
      last = now;
      setTime(t => Math.min(end, t + elapsed));
    }, 33);
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') setPlaying(false);
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [end, playing, reduced]);

  useEffect(() => {
    if (atEnd || reduced) setPlaying(false);
  }, [atEnd, reduced]);

  const seek = (value: number) => {
    setPlaying(false);
    setTime(value);
  };
  const step = () => seek(atEnd ? 0 : Math.min(end, rounded(time + 1, 2)));
  const play = () => {
    if (atEnd) seek(0);
    setPlaying(atEnd || !playing);
  };
  const timeLabel = `${format(time)} s`;
  const [label, value] = journey
    ? ['Displacement', `${withSign(position.displacement)} m`]
    : pursuit
      ? ['Gap', `${format(Math.abs(pair.leader - pair.follower))} m`]
      : ['Acceleration', `${format(curve.acceleration)} m/s²`];
  const graphDescription = journey
    ? 'Velocity is 4 metres per second until 2 seconds. It falls to zero at 4 seconds and to minus 2 at 5 seconds, then stays steady until 8 seconds.'
    : pursuit
      ? 'A holds 6 metres per second. B accelerates steadily from rest to 12 metres per second after 6 seconds.'
      : 'The velocity trace starts at zero and curves upwards, getting steeper over time.';

  return (
    <Frame footer={<View style={styles.lesson}><MainButton label="Continue" onPress={onNext} /></View>}>
      <View style={styles.lesson}>
        <View style={styles.intro}>
          <Title>{screen.title}</Title>
          <Body style={styles.body}>{screen.body}</Body>
        </View>
        <View style={styles.stage}>
          <View style={styles.plot} accessible accessibilityRole="image" accessibilityLabel={graphDescription}>
            <VelocityPlot experiment={experiment} time={time} />
          </View>
          {(journey || pursuit) && (
            <View style={styles.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <TrolleyTrack time={time} pursuit={pursuit} displacement={position.displacement} />
            </View>
          )}
          <View style={styles.reading} accessible accessibilityLabel={`${label}: ${value}`}>
            <Text style={[styles.readingLabel, { color: p.muted }]}>{label}</Text>
            <Text style={[styles.value, { color: p.ink }]}>{value}</Text>
          </View>
          <View style={[styles.transport, { borderColor: p.line }]}>
            {reduced
              ? <TransportButton icon={atEnd ? 'back' : 'step'} label={atEnd ? 'Reset time' : 'Forward one second'} onPress={step} />
              : <TransportButton icon={playing ? 'pause' : 'play'} label={atEnd ? 'Replay' : playing ? 'Pause' : 'Play'} onPress={play} />}
            <Text accessible accessibilityLabel={`Time ${timeLabel}`} style={[styles.clock, { color: p.ink }]}>{timeLabel}</Text>
            <View style={styles.seek}>
              <Slider compact label="Experiment time" value={time} min={0} max={end} step={0.1} tick={1} format={n => `${format(n)} s`} onChange={seek} />
            </View>
          </View>
        </View>
      </View>
    </Frame>
  );
}

const icons = {
  play: 'M8 5L19 12L8 19Z',
  pause: 'M9 5V19M15 5V19',
  back: 'M16 7L11 12L16 17M7 7V17',
  step: 'M8 7L13 12L8 17M17 7V17',
};

function TransportButton({ icon, label, onPress }: { icon: keyof typeof icons; label: string; onPress: () => void }) {
  const { palette: p } = useTheme();
  const [focused, setFocused] = useState(false);
  const ink = p.onPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [styles.tool, {
        backgroundColor: p.primary,
        borderColor: focused ? p.select : p.primary,
        opacity: pressed ? 0.8 : 1,
      }]}
    >
      <Svg width={23} height={23} viewBox="0 0 24 24" aria-hidden>
        <Path d={icons[icon]} fill={icon === 'play' ? ink : 'none'} stroke={ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  lesson: { gap: 14, width: '100%', maxWidth: 470, alignSelf: 'center' },
  intro: { gap: 5 },
  body: { fontSize: 16, lineHeight: 22 },
  stage: { gap: 5 },
  plot: { width: '100%', aspectRatio: 360 / 244 },
  track: { width: '100%', aspectRatio: 360 / 73 },
  transport: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth },
  tool: { width: 44, height: 44, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  clock: { fontFamily: font.monoBold, fontSize: 14, minWidth: 46, textAlign: 'center' },
  seek: { flex: 1, minWidth: 0 },
  reading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, paddingHorizontal: 8, paddingVertical: 5 },
  readingLabel: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20 },
  value: { fontFamily: font.display, fontVariant: ['tabular-nums'], fontSize: 25, lineHeight: 30 },
});
