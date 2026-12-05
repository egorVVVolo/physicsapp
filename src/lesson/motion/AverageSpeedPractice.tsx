import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { averageSpeedChallenge, photoTrial } from '@/physics/average-speed';
import { checkMeasurement } from '@/session/measurement';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Prompt, Title } from '../text';
import { ToolButton } from './Controls';

export function AverageSpeedPaper({ prompt }: { prompt: string }) {
  const { palette: p } = useTheme();
  const origin = 26;
  const scale = 282.5;
  const x = (metres: number) => origin + scale * metres;
  const frameLabels = photoTrial.positionsMetres.map((position, i) => 'Frame ' + 'PQR'[i] + ' at ' + position.toFixed(1) + ' metres');
  return (
    <View style={[styles.paper, { borderColor: p.lineStrong }]}>
      <Text accessibilityRole="header" style={[styles.paperHeading, { color: p.ink }]}>Exam practice</Text>
      <Body style={styles.examText}>{'Three consecutive frames show a glider moving to the right. The camera takes a frame every ' + photoTrial.intervalSeconds + ' s.'}</Body>
      <View style={styles.diagram} accessible accessibilityRole="image"
        accessibilityLabel={'Ruler in metres. ' + frameLabels.join(', ')}>
        <Svg width="100%" height="100%" viewBox="0 0 360 142" aria-hidden>
          <Line x1={x(0)} x2={x(1)} y1={97} y2={97} stroke={p.ink} strokeWidth={1.4} />
          {Array.from({ length: 11 }, (_, i) => {
            const metres = i / 10;
            const major = i % 2 === 0;
            return (
              <G key={i}>
                <Line x1={x(metres)} x2={x(metres)} y1={97} y2={major ? 108 : 103} stroke={p.ink} strokeWidth={major ? 1.4 : 0.8} />
                {major && <SvgText x={x(metres)} y={128} textAnchor="middle" fill={p.ink} fontFamily={font.body} fontSize={17}>{metres.toFixed(1)}</SvgText>}
              </G>
            );
          })}
          <SvgText x={330} y={128} fill={p.ink} fontFamily={font.body} fontSize={17}>m</SvgText>
          {photoTrial.positionsMetres.map((position, i) => (
            <G key={position} x={x(position)}>
              <SvgText x={0} y={24} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={19}>{'PQR'[i]}</SvgText>
              <Path d="M-19 57H19L14 47H-13ZM-19 57V64H19V57M-15 64V68M15 64V68" fill={p.page} stroke={p.ink} strokeWidth={1.6} strokeLinejoin="round" />
              <Line x1={0} x2={0} y1={64} y2={97} stroke={p.ink} strokeWidth={1.1} strokeDasharray="3 3" />
            </G>
          ))}
        </Svg>
      </View>
      <View style={styles.question}>
        <Prompt>{prompt}</Prompt>
        <Text style={[styles.mark, { color: p.ink }]} accessibilityLabel="1 mark">(1)</Text>
      </View>
    </View>
  );
}

export function AverageSpeedChallenge({ screen, onNext }: { screen: ChallengeScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const [entry, setEntry] = useState('');
  const [hint, setHint] = useState(false);
  const [correct, setCorrect] = useState<boolean | null>(null);
  const checked = correct !== null;
  const check = () => {
    const expected = { value: averageSpeedChallenge.requiredSpeed, unit: 'm/s', tolerance: 0.001 };
    setCorrect(checkMeasurement(entry, expected) || checkMeasurement(entry + ' m/s', expected));
  };

  return (
    <Frame footer={<MainButton label={checked ? 'Continue' : 'Check answer'} disabled={!checked && !entry.trim()} onPress={checked ? onNext : check} />}>
      <View style={styles.challengeHeading}>
        <Title>Challenge</Title>
        <Body style={styles.examText}>{screen.prompt}</Body>
      </View>
      <View style={[styles.input, { backgroundColor: p.paper, borderColor: p.lineStrong }]}>
        <TextInput value={entry} onChangeText={setEntry} editable={!checked} accessibilityLabel="Speed for the second leg"
          inputMode="decimal" placeholder="Enter speed" placeholderTextColor={p.muted} style={[styles.inputText, { color: p.ink }]} />
        <Text style={[styles.unit, { color: p.ink }]}>m/s</Text>
      </View>
      {checked ? <View style={[styles.result, { backgroundColor: correct ? p.okBg : p.paper }]} accessibilityLiveRegion="polite">
        <Text style={[styles.resultTitle, { color: correct ? p.okText : p.ink }]}>{correct ? 'Correct' : 'The required speed is 6 m/s'}</Text>
        <Body style={styles.examText}>{screen.solution}</Body>
      </View> : (
        <>
          {hint && <Body style={[styles.examText, { color: p.muted }]}>{screen.hint}</Body>}
          <View style={styles.actions}>
            {!hint && <ToolButton label="One hint" onPress={() => setHint(true)} />}
            <ToolButton label="Skip challenge" onPress={onNext} />
          </View>
        </>
      )}
    </Frame>
  );
}

const styles = StyleSheet.create({
  paper: { borderWidth: 1, borderRadius: 4, padding: 14, gap: 11 },
  paperHeading: { fontFamily: font.bodyBold, fontSize: 20, lineHeight: 26 },
  examText: { fontSize: 17, lineHeight: 24 },
  diagram: { width: '100%', aspectRatio: 360 / 142 },
  question: { gap: 2 },
  mark: { alignSelf: 'flex-end', fontFamily: font.bodySemi, fontSize: 16, lineHeight: 23 },
  challengeHeading: { gap: 7 },
  input: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 12, paddingRight: 14 },
  inputText: { flex: 1, minHeight: 55, padding: 12, fontFamily: font.body, fontSize: 18 },
  unit: { fontFamily: font.bodySemi, fontSize: 18 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  result: { padding: 14, borderRadius: 12, gap: 6, alignItems: 'flex-start' },
  resultTitle: { fontFamily: font.bodyBold, fontSize: 20, lineHeight: 26 },
});
