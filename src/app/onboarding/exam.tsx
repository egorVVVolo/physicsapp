// Pick a sitting, never an exact exam date. Settings can be left without saving.
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { nextSessions } from '@/session/exam';
import { readyRefs } from '@/session/progress';
import { isFirstCourseVisit, saveProfile } from '@/session/storage';
import { useExamProfile } from '@/session/useExamProfile';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, reward } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { Folio } from '@/ui/Folio';
import { LessonRadio } from '@/ui/LessonRadio';
import { RadioGroup } from '@/ui/RadioGroup';
import { MainButton, Mark } from '@/ui/parts';
import { useStudyClock } from '@/ui/useStudyClock';

const NOT_SURE = 'not-sure';

export default function ExamDate() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const editing = from === 'settings' || from === 'me';
  const fallback = from === 'me' ? '/me' : editing ? '/settings' : '/';
  const { palette: p, level } = useTheme();
  const safe = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const room = (height - safe.top - safe.bottom) / Math.max(1, fontScale);
  const now = useStudyClock();
  const sessions = nextSessions(now);
  const { profile, readError, retry } = useExamProfile();
  const [choice, setChoice] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const writing = useRef<symbol | null>(null);
  useFocusEffect(useCallback(() => {
    setSaving(false);
    return () => { writing.current = null; };
  }, []));

  const back = () => {
    if (writing.current) return;
    if (router.canGoBack()) router.back();
    else router.replace(fallback);
  };
  if (readError) return (
    <Folio title="Choose your Unit 1 exam session" back={back} footer={
      <MainButton label="Try again" tone="level" color={level(courseBlue)} onPress={retry} />
    }>
      <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: p.badText }]}>Couldn’t load your exam session.</Text>
    </Folio>
  );
  // The static page knows neither the query string nor the device's month or
  // profile. Don't expose a clickable stale choice while those are loading.
  if (!profile) return <View style={[styles.wait, { backgroundColor: p.page }]}>
    <ActivityIndicator accessibilityLabel="Loading exam sessions" color={p.forceText} />
  </View>;
  const saved = profile.exam ?? (editing && profile.onboarded ? NOT_SURE : undefined);
  const selected = choice ?? saved;
  const valid = selected === NOT_SURE || sessions.some(session => session.key === selected);
  const expired = !!selected && !valid;
  const done = async () => {
    if (writing.current || !selected || !valid) return;
    const ticket = Symbol();
    writing.current = ticket;
    setSaving(true);
    setFailed(false);
    try {
      await saveProfile({ onboarded: true, exam: selected === NOT_SURE ? null : selected });
    } catch {
      if (writing.current !== ticket) return;
      writing.current = null;
      setFailed(true);
      setSaving(false);
      return;
    }
    if (writing.current !== ticket) return;
    if (editing) {
      if (router.canGoBack()) router.back();
      else router.replace(fallback);
    } else {
      // A returning learner opening an old welcome link gets the current Home
      // recommendation, not an unexpected replay of Average speed.
      const first = !profile.onboarded && await isFirstCourseVisit();
      if (writing.current !== ticket) return;
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
      if (first) router.push(`/lesson/${readyRefs[0].r.id}`);
    }
  };
  const hint = expired
    ? selected < sessions[0].key ? 'Your saved session has started. Pick a new one or choose Not sure yet.'
      : 'Your saved session isn’t listed. Choose another or pick Not sure yet.'
    : editing ? 'Choose the sitting you’re aiming for.' : 'You can change this later in Settings.';
  const compact = room < 650;
  return (
    <Folio title="Choose your Unit 1 exam session" back={back} footer={
      <MainButton label={saving ? 'Saving…' : editing ? 'Save' : 'Continue'} onPress={done}
        tone="level" color={level(courseBlue)} disabled={!valid || saving} keepToneWhenDisabled={saving} />
    }>
      <View style={[styles.body, { gap: compact ? 10 : 22 }]}>
        {room >= 525 && <Calendar height={Math.min(190, Math.max(58, (room - 450) * 0.62))} />}
        <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: failed ? p.badText : p.muted }]}>
          {failed ? 'Couldn’t save your session. Try again.' : hint}
        </Text>
        <RadioGroup accessibilityLabel="Exam session">
          {[...sessions, { key: NOT_SURE, name: 'Not sure yet' }].map(({ key, name }) => {
            const checked = key === selected;
            return (
              <LessonRadio key={key} accessibilityLabel={name} accessibilityState={{ checked, disabled: saving }}
                disabled={saving} onPress={() => {
                  feedback.pick();
                  setChoice(key);
                  setFailed(false);
                }}
                style={({ pressed }) => [styles.row, { borderTopColor: p.line, minHeight: compact ? 52 : 64,
                  backgroundColor: pressed ? p.selectBg : p.page }]}>
                <Text style={[styles.option, { color: checked ? p.forceText : p.ink }]}>{name}</Text>
                <View style={[styles.tick, { backgroundColor: checked ? p.forceText : p.page, borderColor: checked ? p.forceText : p.faint }]}>
                  {checked && <Mark kind="ok" size={16} color={p.page} />}
                </View>
              </LessonRadio>
            );
          })}
        </RadioGroup>
      </View>
    </Folio>
  );
}

// A desk calendar and a projectile, not a purported day-of-exam countdown.
function Calendar({ height }: { height: number }) {
  const { palette: p } = useTheme();
  return (
    <View style={[styles.art, { height }]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 280 150" aria-hidden>
        <Ellipse cx={143} cy={131} rx={100} ry={8} fill={p.pillBg} />
        <Path d="M75 41h128l22 86H97Z" fill={courseBlue.lip} />
        <Path d="M53 127h172v6H53Z" fill={courseBlue.side} />
        <G transform="matrix(1 0 -.22 1 77 32)">
          <Rect width={136} height={96} rx={6} y={4} fill={courseBlue.inner} />
          <Rect width={136} height={96} rx={6} fill={courseBlue.soft} />
          <Path d="M0 25V6Q0 0 6 0H130Q136 0 136 6V25Z" fill={courseBlue.face} />
          {[20, 52, 84, 116].map(x => <G key={x}>
            <Circle cx={x} cy={10} r={5} fill={courseBlue.lip} />
            <Path d={`M${x} 10V-4q0-5 5-5t5 5v4`} stroke={p.muted} strokeWidth={4} strokeLinecap="round" fill="none" />
          </G>)}
          {Array.from({ length: 15 }, (_, i) =>
            <Rect key={i} x={14 + i % 5 * 23} y={35 + Math.floor(i / 5) * 19} width={15} height={11} rx={2} fill={courseBlue.inner} />)}
        </G>
        <Path d="M12 105Q33 40 77 40T151 90" fill="none" stroke={p.forceText} strokeWidth={2} strokeDasharray="4 5" />
        <Circle cx={151} cy={90} r={13} fill={reward.side} />
        <Circle cx={151} cy={87} r={13} fill={reward.face} />
        <Ellipse cx={147} cy={82} rx={4} ry={3} fill={reward.pale} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wait: { flex: 1, justifyContent: 'center' },
  body: { flexGrow: 1, justifyContent: 'center' },
  art: { width: '100%', maxWidth: 350, alignSelf: 'center' },
  hint: { fontFamily: font.body, fontSize: 16, lineHeight: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 2, borderTopWidth: StyleSheet.hairlineWidth },
  option: { flex: 1, fontFamily: font.bodySemi, fontSize: 18, lineHeight: 24 },
  tick: { width: 23, height: 23, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1.5 },
});
