import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uiIcon } from '@/art/uiIcons';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { LessonRadio } from '@/ui/LessonRadio';
import { immediatePress } from '@/ui/motion';
import { MainButton, VerdictButton } from '@/ui/parts';
import { RadioGroup } from '@/ui/RadioGroup';
import type { DailyLab, DailyLabPick } from './catalog';
import { LabReadout } from './LabReadout';
import { LabSketch } from './LabSketch';

type Result = { pick: DailyLabPick; saved: boolean; fresh: boolean };
type Props = {
  lab?: DailyLab;
  picked?: DailyLabPick;
  result?: Result;
  saving: boolean;
  onPick: (index: DailyLabPick) => void;
  onCheck: () => void;
  onClose: () => void;
  onVary?: () => void;
};

export function DailyLabView({ lab, picked, result, saving, onPick, onCheck, onClose, onVary }: Props) {
  const safe = useSafeAreaInsets();
  const { palette: p } = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width >= 820 && height >= 540;
  const room = (height - safe.top - safe.bottom) / Math.max(1, fontScale);
  const compact = !wide && room < 690;
  // Browser text enlargement may not be reflected by fontScale. On the
  // smallest canvas we explicitly separate the scene from the question.
  const paged = !wide && (width <= 365 && height <= 665 || room < 540 || fontScale >= 1.35);
  const [predict, setPredict] = useState(false);
  const [measurements, setMeasurements] = useState(false);
  const showSetup = !result && (!paged || !predict);
  const showQuestion = !result && (!paged || predict);
  const showWhy = !!result && (!paged || !measurements);
  const showReadout = !paged && showSetup || !!result && (!paged || measurements);
  const goTo = (next: 'predict' | 'setup' | 'why' | 'measurements') => {
    if (next === 'predict' || next === 'setup') setPredict(next === 'predict');
    else setMeasurements(next === 'measurements');
    scroll.current?.scrollTo({ y: 0, animated: false });
    if (Platform.OS === 'web') requestAnimationFrame(() => {
      if (pageHeading.current instanceof HTMLElement) {
        pageHeading.current.tabIndex = -1;
        pageHeading.current.focus({ preventScroll: true });
      }
    });
  };
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const pageHeading = useRef<ComponentRef<typeof Text>>(null);
  const correct = !!result && result.pick === lab?.correct;
  useEffect(() => {
    if (!result?.fresh) return;
    scroll.current?.scrollTo({ y: 0, animated: false });
    if (Platform.OS === 'web') {
      const id = requestAnimationFrame(() => {
        if (pageHeading.current instanceof HTMLElement) {
          pageHeading.current.tabIndex = -1;
          pageHeading.current.focus({ preventScroll: true });
        }
      });
      return () => cancelAnimationFrame(id);
    }
    AccessibilityInfo.announceForAccessibility(correct ? 'Correct. What happened:' : 'Not quite. What happened:');
  }, [correct, result]);

  const footer = !lab ? null : result
    ? <VerdictButton testID="daily-done" label="Done" resultStatus={correct ? 'correct' : 'incorrect'} onPress={onClose} />
    : !showQuestion ? <MainButton testID="daily-predict" label="Make prediction" onPress={() => goTo('predict')} />
    : <MainButton testID="daily-check" label={saving ? 'Checking…' : 'Reveal result'} disabled={saving || picked === undefined} onPress={onCheck} />;

  const frame = [s.frame, { maxWidth: wide ? 920 : 570, paddingHorizontal: wide ? 28 : 16 }];
  return <View key={wide ? 'wide' : 'mobile'} style={[s.screen, { backgroundColor: p.page, paddingTop: safe.top }]} testID="daily-lab">
    <View style={[...frame, s.nav]}>
      <Pressable {...immediatePress} onPress={onClose} accessibilityRole="button" accessibilityLabel="Back"
        style={({ pressed }) => [s.back, { backgroundColor: pressed ? p.paper : p.page }]}>
        <Art xml={uiIcon('back')} width={24} color={p.ink} />
      </Pressable>
      <Text accessibilityRole="header" style={[s.navTitle, { color: p.ink }]}>Daily Lab</Text>
      {paged && !result && predict && <TextLink label="Setup" onPress={() => goTo('setup')} />}
    </View>
    <ScrollView ref={scroll} bounces={false} alwaysBounceVertical={false}
      contentContainerStyle={s.scrollBody}>
      <View style={[...frame, s.body, compact && s.compactBody]}>
      {!lab ? <ActivityIndicator accessibilityLabel="Loading today’s experiment" color={p.ink} /> : <>
        {(!paged || showSetup) && <Text ref={showSetup && !showQuestion ? pageHeading : undefined}
          accessibilityRole="header" style={[s.title, compact && s.compactTitle, wide && s.wideTitle, { color: p.ink }]}>{lab.title}</Text>}
        {showSetup && <Text style={[s.bodyText, { color: p.muted }]}>{lab.setup}</Text>}
        {paged && showSetup && <LabSketch id={lab.id} result={false} compact />}
        <View style={[s.work, wide && s.wideWork, { gap: compact ? 7 : 20 }]}>
          {showReadout && <View style={[s.sheet, wide && s.wideColumn]}>
            {paged && measurements && <Text ref={pageHeading} accessibilityRole="header"
              style={[s.prompt, { color: p.ink, marginBottom: 8 }]}>What we measured</Text>}
            <LabReadout lab={lab} result={!!result} animate={!!result?.fresh} compact={compact} showSketch={!paged} />
            {paged && measurements && <Text style={[s.bodyText, { color: p.ink, marginTop: 8 }]}>{lab.evidence}</Text>}
          </View>}
          {showQuestion && <View style={[s.task, wide && s.wideColumn, { gap: compact ? 6 : 12 }]}>
            <Text ref={paged ? pageHeading : undefined} accessibilityRole="header" style={[s.prompt, { color: p.ink }]}>{lab.prompt}</Text>
            <RadioGroup accessibilityLabel={lab.prompt} style={s.options}>
              {lab.options.map((option, i) => {
                const index = i as DailyLabPick;
                const checked = index === picked;
                return <LessonRadio key={index} {...immediatePress} testID={`daily-option-${index}`} disabled={saving}
                  accessibilityState={{ checked, disabled: saving }} onPress={() => onPick(index)}
                  style={({ pressed }) => [s.option, { borderColor: checked ? p.select : p.line, backgroundColor: checked || pressed ? p.selectBg : p.page }]}>
                  <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
                    style={[s.ring, { borderColor: checked ? p.select : p.lineStrong }]}>
                    {checked && <View style={[s.dot, { backgroundColor: p.select }]} />}
                  </View>
                  <Text style={[s.answer, { color: p.ink }]}>{option}</Text>
                </LessonRadio>;
              })}
            </RadioGroup>
          </View>}
          {result && showWhy && <View style={[s.task, wide && s.wideColumn]} testID="daily-result" accessibilityLiveRegion="polite">
            <Text ref={pageHeading} accessibilityRole="header"
              accessibilityLabel={correct ? 'Correct. What happened' : 'Not quite. What happened'}
              style={[s.prompt, { color: p.ink }]}>What happened</Text>
            {paged ? <Text style={[s.bodyText, { color: p.ink, fontFamily: font.bodySemi }]}>{lab.options[lab.correct]}</Text>
              : <Text style={[s.bodyText, { color: p.ink }]}>{lab.evidence}</Text>}
            <Text testID="daily-why" style={[s.bodyText, { color: p.ink }]}>{lab.why}</Text>
            {!paged && !correct && <Text style={[s.bodyText, { color: p.muted }]}>{lab.cues[result.pick]}</Text>}
            {!result.saved && <Text style={[s.noteText, { color: p.muted }]}>Couldn’t confirm this result was saved.</Text>}
          </View>}
        </View>
      </>}
      </View>
    </ScrollView>
    {footer && <View style={[...frame, s.footer, { paddingBottom: safe.bottom + 10 }]}>
      {result && paged && <TextLink label={measurements ? 'Back to explanation' : 'See measurements'}
        onPress={() => goTo(measurements ? 'why' : 'measurements')} />}
      {onVary && showWhy && <TextLink label="Change one thing" onPress={onVary} />}
      {footer}
    </View>}
  </View>;
}

function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { palette: p } = useTheme();
  return <Pressable {...immediatePress} accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [s.textLink, { opacity: pressed ? 0.6 : 1 }]}>
    <Text style={[s.textLinkLabel, { color: p.forceText }]}>{label}</Text>
  </Pressable>;
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  frame: { width: '100%', alignSelf: 'center' },
  nav: { paddingVertical: 2, flexDirection: 'row', alignItems: 'center', gap: 7 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, marginLeft: -7 },
  navTitle: { flex: 1, fontFamily: font.displaySemi, fontSize: 18, lineHeight: 24 },
  scrollBody: { width: '100%' },
  body: { paddingTop: 16, paddingBottom: 10, gap: 12 },
  compactBody: { paddingTop: 4, paddingBottom: 4, gap: 7 },
  title: { fontFamily: font.display, fontSize: 32, lineHeight: 36, letterSpacing: -0.5 },
  compactTitle: { fontSize: 26, lineHeight: 30, letterSpacing: -0.4 },
  wideTitle: { fontSize: 42, lineHeight: 47, letterSpacing: -0.8 },
  bodyText: { maxWidth: 680, fontFamily: font.body, fontSize: 17, lineHeight: 22 },
  noteText: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20 },
  work: { flexDirection: 'column' },
  wideWork: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 8 },
  sheet: { minWidth: 0 },
  wideColumn: { flexBasis: 0, flexGrow: 1, flexShrink: 1, minWidth: 0 },
  task: { minWidth: 0, gap: 6 },
  prompt: { fontFamily: font.displaySemi, fontSize: 20, lineHeight: 26 },
  options: { gap: 5 },
  option: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12,
    paddingVertical: 4, borderWidth: 1.5, borderRadius: 12 },
  ring: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  answer: { flex: 1, fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 23 },
  footer: { paddingTop: 5 },
  textLink: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  textLinkLabel: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 20 },
});
