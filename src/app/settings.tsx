// Settings: sound, vibration, appearance, the phone's reduced-motion setting (shown, not changed here),
// and resetting progress (asked first in a sheet). Everything is kept on the device in prefs/v1.
// At the bottom: the app's name and version, and that it is not Pearson's. Send feedback stays hidden until there is a form to send it to.
import { useEffect, useId, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uiIcon, type UiIconName } from '@/art/uiIcons';
import { APP_NAME } from '@/config';
import { CONTENT_MAX } from '@/lesson/Frame';
import { LeaveDialogBoundary, LeaveDialogDismissArea } from '@/lesson/LeaveDialogBoundary';
import { resetProgress } from '@/session/storage';
import { useExamProfile } from '@/session/useExamProfile';
import { usePreferences } from '@/session/Preferences';
import { nextSessions, sessionName } from '@/session/exam';
import { useTheme, type ThemeMode } from '@/theme/ThemeContext';
import { font, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { useDesktopAnswer } from '@/ui/desktop-answer';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { LessonRadio } from '@/ui/LessonRadio';
import { RadioGroup } from '@/ui/RadioGroup';
import { activateFromSpace } from '@/ui/radio-space';
import { useStudyClock } from '@/ui/useStudyClock';
import { Switch } from '@/ui/Switch';

const MODES: { mode: ThemeMode; label: string }[] = [
  { mode: 'system', label: 'System' },
  { mode: 'light', label: 'Light' },
  { mode: 'dark', label: 'Dark' },
];

export default function Settings() {
  const { palette: p, dark, mode, setMode } = useTheme();
  const now = useStudyClock();
  const desktop = useDesktopAnswer();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  const { prefs, toggle, readError, unsaved, retry: retryPrefs } = usePreferences();
  const [asking, setAsking] = useState(false);
  const context = [styles.hint, desktop && styles.wideHint, { color: p.muted }];
  const label = [styles.label, desktop && styles.wideLabel, { color: p.ink }];
  const resetTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const [hydrated, setHydrated] = useState(false);
  const reducedLabel = hydrated ? reduced ? 'On' : 'Off' : null;
  const [resetStatus, setResetStatus] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');

  useEffect(() => { setHydrated(true); }, []);
  const { profile, readError: examError, retry: retryExam } = useExamProfile();
  const exam = profile?.exam;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/me'));
  const examLabel = exam ? sessionName(exam) + (nextSessions(now).some(s => s.key === exam) ? '' : ' · Update') : 'Not set';
  const issue = readError ? 'Couldn’t load your settings.' : examError ? 'Couldn’t load your exam session.'
    : unsaved ? 'Some settings couldn’t be saved.' : null;
  const retry = () => {
    if (readError || unsaved) retryPrefs();
    if (examError) retryExam();
  };

  const openReset = () => {
    if (resetStatus === 'busy') return;
    // Safari can leave pointer focus on another control. Record the invoker
    // for the modal's built-in focus return.
    if (Platform.OS === 'web' && resetTrigger.current instanceof HTMLElement) resetTrigger.current.focus({ preventScroll: true });
    setAsking(true);
  };
  const dismissReset = () => {
    setAsking(false);
    if (Platform.OS !== 'web') {
      requestAnimationFrame(() => {
        if (resetTrigger.current) AccessibilityInfo.sendAccessibilityEvent(resetTrigger.current, 'focus');
      });
    }
  };

  const hidden = asking && Platform.OS !== 'web' ? {
    accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const,
  } : undefined;
  return (
    <View style={{ flex: 1, backgroundColor: p.page, paddingTop: insets.top }}>
      <View style={styles.column} {...hidden}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} hitSlop={4} style={styles.backButton}>
            <Art xml={uiIcon('back')} width={24} color={p.ink} />
          </Pressable>
          <Text accessibilityRole="header" style={[styles.heading, desktop && styles.wideHeading, { color: p.ink }]}>
            Settings
          </Text>
        </View>
      </View>

      <ScrollView {...hidden} testID="settings-scroll" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 32 }}>
        <View style={styles.list}>
          {issue && <View style={[styles.issue, { backgroundColor: p.badBg }]}>
            <Text accessibilityLiveRegion="polite" style={[styles.label, desktop && styles.wideLabel, { color: p.badText }]}>{issue}</Text>
            <Pressable accessibilityRole="button" onPress={retry} style={styles.retry}>
              <Text style={[styles.segmentText, desktop && styles.wideControl, { color: p.badText }]}>Try again</Text>
            </Pressable>
          </View>}
          {prefs && (
            <View style={[styles.group, { backgroundColor: p.paper }]}>
              <Row icon={prefs.sound ? 'soundOn' : 'soundOff'} label="Sound" onPress={() => toggle('sound')} switchOn={prefs.sound}>
                <Switch value={prefs.sound} />
              </Row>
              <Divider />
              <Row icon="haptics" label="Vibration" hint="On supported phones" onPress={() => toggle('haptics')} switchOn={prefs.haptics}>
                <Switch value={prefs.haptics} />
              </Row>
            </View>
          )}

          <View style={[styles.group, { backgroundColor: p.paper }]}>
            {prefs && <>
              <View style={styles.row}>
                <Art xml={uiIcon(dark ? 'moon' : 'sun')} width={22} color={p.ink} />
                <Text style={label}>Appearance</Text>
              </View>
              <RadioGroup style={[styles.segments, { backgroundColor: p.pillBg }]} accessibilityLabel="Appearance">
                {MODES.map((m) => {
                  const chosen = m.mode === mode;
                  return (
                    <LessonRadio
                      key={m.mode}
                      accessibilityState={{ checked: chosen }}
                      onPress={() => {
                        feedback.pick();
                        void setMode(m.mode);
                      }}
                      style={({ pressed }) => [styles.segment, width <= 360 && m.mode === 'system' && styles.systemSegment,
                        { backgroundColor: chosen ? p.primary : pressed ? p.selectBg : 'transparent' }]}
                    >
                      <Text style={[styles.segmentText, desktop && styles.wideControl, { color: chosen ? p.onPrimary : p.ink }]}>{m.label}</Text>
                    </LessonRadio>
                  );
                })}
              </RadioGroup>
              <Divider />
            </>}
            <View style={styles.row} accessible accessibilityLabel={`Reduced motion: ${reducedLabel?.toLowerCase() ?? 'checking'}. Uses your device setting.`}>
              <Art xml={uiIcon('eye')} width={22} color={p.ink} />
              <View style={{ flex: 1 }}>
                <Text style={label}>Reduced motion</Text>
                <Text style={context}>Uses your device setting</Text>
              </View>
              <Text style={[styles.value, desktop && styles.wideControl, { color: p.muted }]}>{reducedLabel ?? '…'}</Text>
            </View>
          </View>

          {exam !== undefined && <View style={[styles.group, { backgroundColor: p.paper }]}>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/onboarding/exam', params: { from: 'settings' } })} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
              <Art xml={uiIcon('info')} width={22} color={p.ink} />
              <View style={{ flex: 1 }}>
                <Text style={label}>Exam session</Text>
                <Text style={context}>{examLabel}</Text>
              </View>
              <Art xml={uiIcon('forward')} width={20} color={p.muted} />
            </Pressable>
          </View>}

          <View style={[styles.group, { backgroundColor: p.paper }]}>
            <Pressable ref={resetTrigger} accessibilityRole="button" accessibilityState={{ disabled: resetStatus === 'busy' }}
              onPress={openReset} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
              <Art xml={uiIcon('replay')} width={22} color={p.ink} />
              <View style={{ flex: 1 }}>
                <Text style={[label, { color: p.badText }]}>Reset progress</Text>
                <Text accessibilityLiveRegion="polite" style={context}>
                  {resetStatus === 'done' ? 'Progress reset.' : resetStatus === 'busy' ? 'Resetting progress…'
                    : resetStatus === 'error' ? 'Couldn’t reset all progress. Try again.'
                    : 'Clears your learning history on this device'}
                </Text>
              </View>
            </Pressable>
          </View>

          <View style={styles.appInfo}>
            <Text style={[context, styles.infoText]}>
              {APP_NAME} {Constants.expoConfig?.version ?? ''}
            </Text>
            <Text style={[context, styles.infoText]}>Not affiliated with Pearson Edexcel.</Text>
          </View>
        </View>
      </ScrollView>

      {asking && (
        <ResetSheet
          onKeep={dismissReset}
          onReset={async () => {
            dismissReset();
            setResetStatus('busy');
            try {
              await resetProgress();
              setResetStatus('done');
              AccessibilityInfo.announceForAccessibility('Progress reset');
            } catch {
              setResetStatus('error');
              AccessibilityInfo.announceForAccessibility('Couldn’t reset all progress');
            }
          }}
        />
      )}
    </View>
  );
}

/** One settings row; with `switchOn` the whole row is the switch. */
function Row({ icon, label, hint, onPress, switchOn, children }: { icon: UiIconName; label: string; hint?: string; onPress: () => void; switchOn: boolean; children: ReactNode }) {
  const { palette: p } = useTheme();
  const desktop = useDesktopAnswer();
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityHint={hint}
      onKeyDown={Platform.OS === 'web' ? event => activateFromSpace(event, false, onPress) : undefined} accessibilityState={{ checked: switchOn }} aria-checked={switchOn} onPress={onPress} style={styles.row}>
      <Art xml={uiIcon(icon)} width={22} color={p.ink} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.label, desktop && styles.wideLabel, { color: p.ink }]}>{label}</Text>
        {hint && <Text style={[styles.hint, desktop && styles.wideHint, { color: p.muted }]}>{hint}</Text>}
      </View>
      {children}
    </Pressable>
  );
}

function Divider() {
  const { palette: p } = useTheme();
  return <View style={[styles.divider, { backgroundColor: p.line }]} />;
}

const OUT = 200;
const resetTitle = 'Reset progress?';
const resetDescription = 'This clears lesson progress, practice results, Daily Lab answers, notebook cards and your streak. Your settings stay. This can’t be undone.';
const keepLabel = 'Keep progress';

function ResetSheet({ onKeep, onReset }: { onKeep: () => void; onReset: () => void }) {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  const desktop = useDesktopAnswer();
  const titleId = useId();
  const descriptionId = useId();
  const web = Platform.OS === 'web';
  const keepButton = useRef<ComponentRef<typeof Pressable>>(null);
  const closing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const k = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (!closing.current) k.set(reduced ? 1 : withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) }));
  }, [k, reduced]);
  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  const close = (then: () => void) => {
    // An Escape or a safe dismissal cannot become a reset mid-animation.
    if (closing.current) return;
    closing.current = true;
    if (reduced) then();
    else {
      k.set(withTiming(0, { duration: OUT, easing: Easing.in(Easing.cubic) }));
      timer.current = setTimeout(then, OUT);
    }
  };
  const stay = () => close(onKeep);
  const scrim = useAnimatedStyle(() => ({ opacity: k.get() }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - k.get()) * 320 }] }));
  const content = <>
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: p.scrim }, scrim]}>
      {web ? <LeaveDialogDismissArea onStay={stay} label={keepLabel} />
        : <Pressable onPress={stay} style={StyleSheet.absoluteFill} accessible={false} importantForAccessibility="no-hide-descendants" />}
    </Animated.View>
    <Animated.View accessibilityViewIsModal={!web} style={[styles.sheet, { backgroundColor: p.page, paddingBottom: insets.bottom + 16 }, sheet]}>
      <View style={styles.sheetInner}>
        <ScrollView style={styles.sheetCopy} bounces={false}>
          <Text nativeID={titleId} style={[styles.sheetTitle, desktop && styles.wideSheetTitle, { color: p.ink }]} accessibilityRole="header">{resetTitle}</Text>
          <Text nativeID={descriptionId} style={[styles.sheetText, desktop && styles.wideHint, { color: p.muted }]}>{resetDescription}</Text>
        </ScrollView>
        <View style={styles.sheetButtons}>
          <MainButton label={keepLabel} buttonRef={keepButton} onPress={stay} />
          <Pressable accessibilityRole="button" onPress={() => close(onReset)} style={({ pressed }) => [styles.quiet, { opacity: pressed ? 0.6 : 1 }]}>
            <Text style={[styles.quietText, desktop && styles.wideControl, { color: p.badText }]}>Reset</Text>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  </>;

  if (web) {
    return <LeaveDialogBoundary titleId={titleId} descriptionId={descriptionId} onStay={stay}>{content}</LeaveDialogBoundary>;
  }
  return <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none"
    presentationStyle="overFullScreen" onRequestClose={stay} onShow={() => {
      AccessibilityInfo.announceForAccessibility(`${resetTitle} ${resetDescription}`);
      if (keepButton.current) AccessibilityInfo.sendAccessibilityEvent(keepButton.current, 'focus');
    }}>
    <View style={styles.modal}>{content}</View>
  </Modal>;
}

const READ_WIDTH = 620;
const styles = StyleSheet.create({
  column: { width: '100%', maxWidth: READ_WIDTH + 40, alignSelf: 'center', paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: 8, paddingBottom: 12 },
  backButton: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  heading: { flex: 1, fontFamily: font.display, fontSize: 30, lineHeight: 37 },
  list: { width: '100%', maxWidth: READ_WIDTH, alignSelf: 'center', gap: 16, paddingTop: 4 },
  group: { borderRadius: 18, paddingHorizontal: 14 },
  issue: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  retry: { minHeight: touch, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: touch + 16, paddingVertical: 10 },
  label: { flexShrink: 1, minWidth: 0, fontFamily: font.bodySemi, fontSize: 18, lineHeight: 24 },
  hint: { fontFamily: font.body, fontSize: 16, lineHeight: 22, marginTop: 1 },
  value: { flexShrink: 0, fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 23 },
  divider: { height: 1 },
  segments: { flexDirection: 'row', gap: 2, marginBottom: 14, padding: 3, borderRadius: 14 },
  segment: { flex: 1, minHeight: touch, minWidth: 0, borderRadius: 11, paddingHorizontal: 2, alignItems: 'center', justifyContent: 'center' },
  systemSegment: { flex: 1.25 },
  segmentText: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  modal: { flex: 1 },
  sheet: { maxHeight: '100%', position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 24, paddingHorizontal: 20 },
  sheetInner: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', flexShrink: 1 },
  sheetCopy: { flexGrow: 0, flexShrink: 1 },
  sheetTitle: { fontSize: 24, fontFamily: font.display },
  sheetText: { fontSize: 16, lineHeight: 23, fontFamily: font.bodyMedium, marginTop: 8 },
  sheetButtons: { marginTop: 22, gap: 6 },
  quiet: { minHeight: touch + 4, alignItems: 'center', justifyContent: 'center' },
  quietText: { fontSize: 17, lineHeight: 23, fontFamily: font.displaySemi },
  appInfo: { alignItems: 'center', paddingTop: 4, paddingHorizontal: 8 },
  infoText: { textAlign: 'center' },
  wideHeading: { fontSize: 40, lineHeight: 48 },
  wideLabel: { fontSize: 20, lineHeight: 26 },
  wideHint: { fontSize: 18, lineHeight: 24 },
  wideControl: { fontSize: 19, lineHeight: 25 },
  wideSheetTitle: { fontSize: 30, lineHeight: 37 },
});
