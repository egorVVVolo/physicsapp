import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CONTENT_MAX, Frame } from '@/lesson/Frame';
import { Body, Prompt, Title } from '@/lesson/text';
import { MicrometerFigure, WireComparison } from '@/lesson/materials/MicrometerFigure';
import { gaugeCorrection, gaugeStep, labQuestion, labVerdict, mm, startGauge, type GaugeAction } from '@/lesson/materials/micrometer-lab';
import { gaugeRun } from '@/physics/micrometer';
import { useTheme } from '@/theme/ThemeContext';
import { font, touch } from '@/theme/tokens';
import { ExplanationReturn } from '@/ui/AnswerExplanation';
import { feedback } from '@/ui/feedback';
import { CloseIcon, MainButton, OptionCard, VerdictButton, VerdictFooter, type CardState } from '@/ui/parts';
import { RadioGroup } from '@/ui/RadioGroup';

export default function MicrometerLab() {
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const [state, setState] = useState(() => startGauge());
  const current = useRef(state);
  const leaving = useRef(false);
  function close() {
    if (leaving.current) return;
    leaving.current = true;
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/learn', params: { level: 'materials' } });
  }
  function send(action: GaugeAction) {
    // Don't play two cues or react to an old question while React commits the next one.
    if (current.current !== state || leaving.current) return;
    const next = gaugeStep(state, action);
    if (next === state) return;
    current.current = next;
    setState(next);
    if (action === 'check') {
      if (next.mode === 'hit') feedback.right();
      else feedback.wrong();
    } else if (typeof action === 'number' || action === 'close') feedback.pick();
  }

  const { id, stage, mode, choice, firstMiss } = state;
  const reading = mm(gaugeRun(id).reading);
  const measuring = stage === 'wire';
  const diameter = stage === 'diameter';
  const instrument = measuring || diameter;
  // Keep the jaws anchored through a close, check and retry. Leave room for
  // the tallest feedback + instrument on a short phone before adding air.
  const clearance = Math.max(0, Math.min(144, (height - safe.top - safe.bottom - 500 * Math.max(1, fontScale)) / 2));
  const settled = mode === 'hit' || mode === 'shown';
  const q = labQuestion(state);
  const verdict = labVerdict(state);
  const next = mode === 'miss' ? 'Try again' : diameter ? 'Predict E' : id === 'A' ? 'Try gauge B' : 'Review both tests';
  const compact = width - 32 >= 266 * fontScale;
  function card(i: number): CardState {
    if (settled && i === q.correct) return 'right';
    if (i === firstMiss || (verdict && i === choice)) return 'wrong';
    if (i === choice) return 'selected';
    return verdict ? 'dim' : 'idle';
  }

  return <View style={[s.page, { paddingTop: safe.top + 6, paddingBottom: safe.bottom, backgroundColor: p.page }]}>
    <View style={s.bar}>
      <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close the lab"
        style={({ pressed }) => [s.close, pressed && { backgroundColor: p.paper }]}>
        <CloseIcon color={p.muted} size={20} />
      </Pressable>
      <Text style={[s.caption, { color: p.muted }]}>{stage === 'finish' ? 'Micrometer lab' : 'Micrometer ' + id}</Text>
    </View>
    {instrument && <View style={{ height: clearance }} />}
    <ExplanationReturn.Provider value="Back to lab">
      {stage === 'finish' ? <Frame center footer={<VerdictButton label="Finish lab" onPress={close} />}>
        <Title>Check the zero</Title>
        <Body>Three matching readings can still be wrong. **Subtract the empty reading**, including its sign.</Body>
        <Body style={s.detail}>{`**A**   ${gaugeCorrection('A')}`}</Body>
        <Body style={s.detail}>{`**B**   ${gaugeCorrection('B')}`}</Body>
        <Body>Then measure at several positions and angles to check if the wire is uniform.</Body>
        <Pressable accessibilityRole="button" onPress={() => send('replay')} style={s.replay}>
          <Text style={[s.caption, { color: p.forceText, textDecorationLine: 'underline' }]}>Replay the lab</Text>
        </Pressable>
      </Frame> : <Frame center={!instrument} stillContent key={id + (instrument ? 'device' : 'estimate')}
        fig={instrument ? <MicrometerFigure id={id} empty={diameter} /> : <WireComparison id={id} reveal={settled} />}
        footer={measuring ? <VerdictButton label="Close empty jaws" onPress={() => send('close')} />
          : <MainButton label="Check" onPress={() => send('check')} disabled={choice === null} />}
        answerFooter={verdict && <VerdictFooter verdict={verdict} previewWhy={false}
          button={{ label: next, onPress: () => send('next') }} />}>
        {measuring ? <>
          <Title>{id === 'A' ? 'Can you trust it?' : 'A different wire'}</Title>
          <Body>{id === 'A' ? 'You measure a new wire three times at one spot. All three readings agree. What will the gauge show when empty?'
            : 'A second micrometer gives this reading on a new wire. Check its zero before using the diameter.'}</Body>
        </> : <>
          {diameter ? <Body style={s.detail}>{id === 'A' ? `Diameter reading: **${reading}**. Empty jaws should read zero.`
            : `Diameter reading: **${reading}**. The jaws are now shut.`}</Body>
            : !verdict && <Body style={s.detail}>{id === 'A' ? 'Young modulus **E = kL/A**. Keep the slope k and length L fixed.'
              : 'Only the diameter in your calculation changes.'}</Body>}
          {!verdict && <Prompt>{q.prompt}</Prompt>}
          <RadioGroup style={[s.answers, compact && s.row]} accessibilityLabel={q.prompt}>
            {q.options.map((label, i) => <OptionCard key={i} label={label} state={card(i)} checked={choice === i}
              disabled={!!verdict || i === firstMiss} compact={compact} onPress={() => send(i)} />)}
          </RadioGroup>
        </>}
      </Frame>}
    </ExplanationReturn.Provider>
  </View>;
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  bar: { minHeight: touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    maxWidth: CONTENT_MAX + 32, alignSelf: 'center', width: '100%', paddingRight: 20, paddingLeft: 8 },
  close: { width: touch, height: touch, alignItems: 'center', justifyContent: 'center', borderRadius: touch / 2 },
  caption: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23, flexShrink: 1 },
  detail: { fontSize: 18, lineHeight: 25 },
  answers: { gap: 8 },
  row: { flexDirection: 'row' },
  replay: { minHeight: touch, alignSelf: 'center', justifyContent: 'center' },
});
