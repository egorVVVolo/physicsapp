// The canonical /revise route remains stable. New attempts, past work and Tutor are distinct.
import { useCallback, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { uiIcon } from '@/art/uiIcons';
import { readyRefs } from '@/session/progress';
import { CONTENT_MAX } from '@/lesson/Frame';
import { FRESH_COURSE_ID, freshOffers, freshSkillTitle, type FreshSkillId } from '@/practice/fresh-bank';
import { practiceSignals } from '@/practice/practiceSignals';
import { useFreshOverview } from '@/practice/useFreshOverview';
import { dayKey } from '@/session/streak';
import { useCourseState } from '@/session/useCourseState';
import { useStudyClock } from '@/ui/useStudyClock';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { Folio, LeafLink, useLeafSize } from '@/ui/Folio';
import { MainButton } from '@/ui/parts';
import { TAB_BAR_HEIGHT } from '@/ui/TabBar';

export default function Practice() {
  const now = useStudyClock();
  const { palette: p, level } = useTheme();
  const safe = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const { short } = useLeafSize();
  const large = fontScale > 1.15 && (height - safe.top - safe.bottom - TAB_BAR_HEIGHT) / fontScale < 530;
  const [leaf, setLeaf] = useState<'home' | 'topics' | 'more'>('home');
  const [chosen, setChosen] = useState<FreshSkillId>();
  const { snapshot, refresh } = useFreshOverview();
  const course = useCourseState();
  const tint = level(courseBlue);
  const closeLeaf = useCallback(() => setLeaf('home'), []);
  useFocusEffect(useCallback(() => {
    if (leaf === 'home') return;
    if (Platform.OS === 'web') {
      const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) closeLeaf(); };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { closeLeaf(); return true; });
    return () => sub.remove();
  }, [closeLeaf, leaf]));
  const notebook = () => router.push('/notebook');
  const history = () => router.push('/revision-library');
  const tutor = () => router.push('/tutor');
  const learn = () => router.navigate('/learn');
  const skills = practiceSignals(snapshot.kind === 'ready' ? snapshot.fresh.history : []);
  const available = snapshot.kind === 'ready'
    ? freshOffers({
      courseId: FRESH_COURSE_ID, registeredFinished: snapshot.registeredFinished,
      seenFamilyIds: snapshot.fresh.seenFamilyIds,
      today: dayKey(now), memory: course.memory, lastRuns: course.lastRuns,
      ...skills,
    }) : [];
  const active = snapshot.kind === 'ready' ? snapshot.fresh.active : null;
  const offer = chosen ? available.find(it => it.skillId === chosen) : available[0];
  const activeTitle = active && freshSkillTitle(active.skillId);
  const currentChecks = active?.attempts.filter(it => it.checks > 0).length ?? 0;
  let title = '', description = '', action = '';
  let press: (() => void) | undefined;
  if (snapshot.kind === 'error') {
    title = 'Practice is unavailable';
    description = 'We couldn’t load your practice history.';
    action = 'Try again'; press = refresh;
  } else if (active) {
    title = activeTitle || 'Your practice';
    description = `${currentChecks} of ${active.itemIds.length} checked`;
    action = 'Continue practice';
    press = () => router.push({ pathname: '/practice/[mode]', params: { mode: 'fresh', sessionId: active.sessionId, from: 'practice' } });
  } else if (offer) {
    title = offer.title;
    description = offer.starter ? 'Try one question before your first lesson.' : offer.reason;
    action = offer.starter ? 'Try 1 question' : `Start ${offer.count} new ${offer.count === 1 ? 'question' : 'questions'}`;
    press = () => router.push({ pathname: '/practice/[mode]', params: {
      mode: 'fresh', courseId: FRESH_COURSE_ID, skillId: offer.skillId, count: String(offer.count), from: 'practice',
    } });
  } else if (snapshot.kind === 'ready' && chosen && available.length) {
    title = 'No new questions for this skill.';
    description = 'Choose a different topic to keep practising.';
    action = 'Choose another topic'; press = () => setLeaf('topics');
  } else if (snapshot.kind === 'ready') {
    const hasLessons = readyRefs.some(({ r }) => snapshot.registeredFinished.has(r.id));
    const completedEligibleSkill = hasLessons && freshOffers({
      courseId: FRESH_COURSE_ID, registeredFinished: snapshot.registeredFinished, seenFamilyIds: [],
    }).some(it => !it.starter);
    title = completedEligibleSkill ? 'You’ve tried all available questions' : 'Start with a lesson';
    description = completedEligibleSkill ? 'Review past work or return to Learn.'
      : 'Finish a Motion lesson to open new practice.';
    action = 'Go to Learn'; press = learn;
  }

  if (leaf === 'topics') {
    return (
      <Folio title="Choose a topic" back={closeLeaf} insideTab>
        {available.map(it => <LeafLink key={it.skillId} label={it.title} detail={`${it.count} new`}
          onPress={() => { setChosen(it.skillId); closeLeaf(); }} />)}
        {!available.length && <Text style={[styles.description, { color: p.muted }]}>No new topics are available.</Text>}
      </Folio>
    );
  }
  if (leaf === 'more') {
    return (
      <Folio title="More practice options" back={closeLeaf} insideTab>
        <LeafLink label="Notebook" onPress={notebook} />
        <LeafLink label="Review past work" onPress={history} />
      </Folio>
    );
  }

  return (
    <ScrollView
      testID="revise-screen" bounces={false} alwaysBounceVertical={false}
      style={{ backgroundColor: p.page }}
      contentContainerStyle={[styles.shell, { paddingTop: safe.top + (short ? 10 : 24), paddingHorizontal: width < 360 ? 16 : 20,
        paddingBottom: short ? 10 : Math.min(128, Math.max(34, (height - 650) * 0.56)) }]}
    >
      <View style={[styles.column, { gap: short ? 14 : 22 }]}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Practice</Text>
          {!large && <Pressable accessibilityRole="button" accessibilityLabel="Notebook" onPress={notebook}
            style={({ pressed }) => [styles.notebook, pressed && styles.tapped]}>
            <Art xml={uiIcon('notebook')} width={20} color={p.ink} />
            <Text style={[styles.headerLink, { color: p.ink }]}>Notebook</Text>
          </Pressable>}
        </View>

        {snapshot.kind === 'loading' ? <View style={[styles.assignment, styles.loading]}><ActivityIndicator color={tint.main} accessibilityLabel="Loading practice" /></View>
          : <View style={[styles.assignment, !short && styles.roomy]}>
            {!short && !!offer && !active && <PracticeTrace color={tint.main} />}
            <View style={styles.prompt}>
              <Text accessibilityRole="header" style={[styles.skill, { color: p.ink }]}>{title}</Text>
              <Text style={[styles.description, { color: p.muted }]}>{description}</Text>
            </View>
            <MainButton label={action} onPress={press} tone="level" color={tint} />
          </View>}

        <View>
          {!active && available.length > 1 && action !== 'Choose another topic' &&
            <Action label="Choose a topic" onPress={() => setLeaf('topics')} />}
          <Action label="Tutor" detail="Check your reasoning with prompts" lens onPress={tutor} />
          {large
            ? <Action label="More" onPress={() => setLeaf('more')} />
            : <Action label="Review past work" onPress={history} icon="replay" />}
        </View>
      </View>
    </ScrollView>
  );
}

function Action({ label, detail, icon, lens, onPress }: {
  label: string; detail?: string; icon?: 'replay'; lens?: boolean; onPress: () => void;
}) {
  const { palette: p, dark, level } = useTheme();
  const tint = level(courseBlue);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={detail ? label + '. ' + detail : label} onPress={onPress}
      style={({ pressed }) => [styles.link, { borderTopColor: p.line }, pressed && styles.tapped]}>
      {lens
        ? <View style={[styles.lens, { backgroundColor: dark ? p.selectBg : tint.soft }]}>
          <Svg width={29} height={29} viewBox="0 0 32 32" accessible={false}>
            <G rotation={-29} originX={16} originY={16}>
              <Ellipse cx="16" cy="18.2" rx="8.3" ry="11" fill={tint.lip} />
              <Ellipse cx="16" cy="15.7" rx="8.3" ry="11" fill={tint.face} stroke={tint.inner} strokeWidth="1.1" />
              <Ellipse cx="16" cy="15.7" rx="5.6" ry="8" fill={tint.side} stroke={tint.lip} />
              <Path d="M12.4 15 Q15 10 19.7 12.5 M12.7 18 Q15.5 15.6 19.9 16.8" stroke={tint.inner} strokeWidth="1.2" fill="none" strokeLinecap="round" />
            </G>
          </Svg>
        </View>
        : icon ? <Art xml={uiIcon(icon)} width={21} color={p.muted} /> : null}
      <View style={styles.actionCopy}>
        <Text style={[styles.linkLabel, { color: p.ink }]}>{label}</Text>
        {!!detail && <Text style={[styles.linkDetail, { color: p.muted }]}>{detail}</Text>}
      </View>
      <Art xml={uiIcon('forward')} width={18} color={p.muted} />
    </Pressable>
  );
}

function PracticeTrace({ color }: { color: string }) {
  const { palette: p } = useTheme();
  return <View style={styles.trace} accessible={false} importantForAccessibility="no-hide-descendants">
    <Svg width="100%" height="100%" viewBox="0 0 344 52" preserveAspectRatio="xMinYMid slice" accessible={false}>
      <Path d="M4 35 H344 M18 6 V48" stroke={p.lineStrong} strokeWidth="1" />
      <Path d="M16 35 H66 L100 14 H157 L194 30 H226" fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="100" cy="14" r="3" fill={p.page} stroke={color} strokeWidth="1.5" />
      <Circle cx="226" cy="30" r="3" fill={p.page} stroke={color} strokeWidth="1.5" />
      <Path d="M245 35 L269 45 H304 M100 14 V34 M157 14 V34" stroke={p.lineStrong} strokeWidth="1" strokeDasharray="3 4" fill="none" />
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  shell: { flexGrow: 1 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 44 },
  title: { flexShrink: 1, fontFamily: font.display, fontSize: 32, lineHeight: 38 },
  notebook: { minHeight: 44, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  headerLink: { flexShrink: 1, fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 21 },
  assignment: { flexGrow: 1, minHeight: 174, justifyContent: 'flex-end', gap: 18 },
  roomy: { gap: 24, paddingBottom: 8 },
  prompt: { gap: 6 },
  skill: { fontFamily: font.display, fontSize: 28, lineHeight: 33 },
  description: { fontFamily: font.body, fontSize: 17, lineHeight: 23 },
  loading: { alignItems: 'center', justifyContent: 'center' },
  trace: { height: 48, width: '100%', marginBottom: 2 },
  link: { minHeight: 50, borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  linkLabel: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  linkDetail: { fontFamily: font.body, fontSize: 15, lineHeight: 20 },
  actionCopy: { flex: 1, minWidth: 0 },
  lens: { width: 35, height: 35, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tapped: { opacity: 0.62 },
});
