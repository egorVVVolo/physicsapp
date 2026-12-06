// The selected column opens to an honest answer record. Keep the map's lesson list
// available on request, rather than asking the learner to scroll through it first.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { lessonArt } from '@/art/lessons';
import { uiIcon } from '@/art/uiIcons';
import { course } from '@/content/course';
import { mapLessons } from '@/map/states';
import { bankOf } from '@/practice/bank';
import { topicState } from '@/practice/memory';
import { lessonWord } from '@/session/me';
import type { CourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { darkSolidTones, font, levelColors, solidTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { Rise } from '@/ui/motion';
import { answerRecord } from './answerRecord';

const ART = { width: 52, height: 45 };
const questionCount = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`;

export function LevelSection({ levelId, state, today }: { levelId: string; state: CourseState; today: string }) {
  const { palette: p, dark, level } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const at = course.levels.findIndex(l => l.id === levelId);
  const { title } = course.levels[at];
  const color = level(levelColors[levelId]);
  const { list, unlockBy } = mapLessons(course.levels, { finished: state.finished, started: state.started, gold: () => false });
  const mine = list.filter(l => l.levelId === levelId);
  const done = mine.filter(l => state.finished.has(l.id));
  const bank = bankOf(done.map(l => l.id));
  const { counts, seen, revisit } = answerRecord(bank, state.memory);
  const focus = revisit && mine.find(l => l.id === revisit.lessonId);
  const openLesson = mine.find(l => l.started && l.state !== 'locked') ?? mine.find(l => l.state !== 'locked');
  const onMap = () => router.push(`/learn?level=${levelId}` as Href);
  const practise = () => router.push(`/practice/level-${levelId}` as Href);
  const onLesson = (id: string) => router.push(`/lesson/${id}`);
  const action = focus ? { label: `Revisit ${focus.title}`, go: () => onLesson(focus.id) }
    : bank.length ? { label: `Practise ${title}`, go: practise }
    : openLesson ? { label: `${openLesson.started ? 'Continue' : 'Open'} ${openLesson.title}`, go: () => onLesson(openLesson.id) }
    : { label: 'Show on map', go: onMap };

  return (
    <Rise style={[styles.paper, { backgroundColor: (dark ? darkSolidTones : solidTones).card }]}>
      <View style={styles.heading}>
        <Text style={[styles.caption, { color: p.muted }]}>{`Level ${at + 1}  ·  ${done.length} of ${mine.length} lessons finished`}</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{title}</Text>
      </View>
      {seen > 0 ? (
        <View style={styles.record}>
          <Text style={[styles.kicker, { color: p.ink }]}>Your answer record</Text>
          <Text style={[styles.caption, { color: p.muted }]}>Each question counts once, using its latest lesson or practice result.</Text>
          <View style={styles.readings}>
            {([['On your own', counts.independent], ['Help or partial credit', counts.assisted], ['Shown or unanswered', counts.revealed]] as const).map(([label, count]) => (
              <View key={label} accessible accessibilityLabel={`${label}: ${count}`} style={[styles.reading, { borderTopColor: p.lineStrong }]}>
                <Text style={[styles.label, { color: p.ink }]}>{label}</Text>
                <Text style={[styles.value, { color: p.ink }]}>{count}</Text>
              </View>
            ))}
          </View>
          {focus && revisit ? <Text style={[styles.note, { color: p.muted }]}>
            {focus.title}{': '}{questionCount(revisit.support)} to try again without help.
          </Text> : <Text style={[styles.note, { color: p.muted }]}>{seen === 1 ? 'You solved the one recorded question independently.' : `You solved all ${seen} recorded questions independently last time.`} Try again after a break.</Text>}
        </View>
      ) : (
        <View style={styles.record}>
          <Text style={[styles.kicker, { color: p.ink }]}>No answer record yet</Text>
          <Text style={[styles.note, { color: p.muted }]}>
            {bank.length ? 'You’ve finished a lesson here. Try a practice set to add your first recorded answers.'
              : done.length ? 'There are no practice questions to count from these lessons yet.'
              : !openLesson && unlockBy ? `Finish ${unlockBy} to unlock this level. Your answers will appear here after a lesson.`
              : 'Finish a lesson here to see which questions you solved on your own and where you needed help.'}
          </Text>
        </View>
      )}
      <Pressable onPress={action.go} accessibilityRole="button"
        style={({ pressed }) => [styles.primary, { backgroundColor: color.main, opacity: pressed ? 0.8 : 1 }]}>
        <Text style={[styles.actionText, { color: '#FFFFFF' }]}>{action.label}</Text>
        <Art xml={uiIcon('forward')} width={18} color="#FFFFFF" />
      </Pressable>
      <View style={[styles.directory, { borderTopColor: p.lineStrong }]}>
        <Pressable onPress={() => setExpanded(!expanded)} accessibilityRole="button" accessibilityState={{ expanded }}
          style={({ pressed }) => [styles.toggle, { opacity: pressed ? 0.7 : 1 }]}>
          <Text style={[styles.toggleText, { color: p.ink }]}>{expanded ? 'Hide lessons' : 'Browse lessons'}</Text>
          <View style={{ transform: [{ rotate: expanded ? '-90deg' : '90deg' }] }}><Art xml={uiIcon('forward')} width={17} color={p.muted} /></View>
        </Pressable>
        {expanded && <View style={styles.list}>
          {mine.map(l => {
            const art = lessonArt(l.id, dark);
            const keys = bankOf([l.id]).map(it => it.key);
            const word = lessonWord(l.state, l.started, topicState(state.memory, keys, true, today));
            const locked = l.state === 'locked';
            return (
              <Pressable key={l.id} accessibilityRole="button" accessibilityState={{ disabled: locked }}
                accessibilityLabel={`${l.title}, ${word}`} disabled={locked} onPress={() => onLesson(l.id)}
                style={({ pressed }) => [styles.row, { backgroundColor: p.page, opacity: pressed ? 0.7 : 1 }]}>
                <View style={[styles.art, locked && { opacity: 0.45 }]}>{art && <Art xml={art.xml} width={Math.round(Math.min(ART.width, ART.height * art.width / art.height))} />}</View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.lesson, { color: locked ? p.muted : p.ink }]}>{l.title}</Text>
                  <Text style={[styles.caption, { color: p.muted }]}>{word}</Text>
                </View>
                <Art xml={uiIcon(locked ? 'lock' : 'forward')} width={16} color={p.muted} />
              </Pressable>
            );
          })}
          {action.go !== onMap && <TextLink label="Show on map" onPress={onMap} />}
          {bank.length > 0 && action.go !== practise && <TextLink label="Practise this level" onPress={practise} />}
        </View>}
      </View>
    </Rise>
  );
}

function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { palette: p } = useTheme();
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}>
    <Text style={[styles.toggleText, { color: p.forceText }]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  paper: { borderRadius: 24, padding: 18, gap: 18 },
  heading: { gap: 3 },
  title: { fontFamily: font.display, fontSize: 28, lineHeight: 34 },
  kicker: { fontFamily: font.displaySemi, fontSize: 20, lineHeight: 25 },
  record: { gap: 7 },
  caption: { fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 19 },
  note: { fontFamily: font.body, fontSize: 16, lineHeight: 23 },
  readings: { gap: 0, marginVertical: 6 },
  reading: { borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, paddingVertical: 5 },
  label: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, flexShrink: 1 },
  value: { fontFamily: font.display, fontSize: 23, lineHeight: 28, fontVariant: ['tabular-nums'] },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 15, minHeight: 48, paddingVertical: 11, paddingHorizontal: 15 },
  actionText: { flexShrink: 1, fontFamily: font.displaySemi, fontSize: 16, lineHeight: 22 },
  directory: { borderTopWidth: StyleSheet.hairlineWidth },
  toggle: { minHeight: 48, alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 12, paddingVertical: 8 },
  toggleText: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22, flexShrink: 1 },
  list: { gap: 7 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 62, paddingHorizontal: 9, paddingVertical: 7, borderRadius: 14 },
  art: { width: ART.width, alignItems: 'center' },
  lesson: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
