// A selected column opens one supported next step; counts and the map's lesson list
// live in a single disclosure below the skill trail.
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
import { darkSolidTones, font, solidTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { SkillWorkbench } from './SkillWorkbench';
import { skillTrail } from './skillTrail';
import { answerRecord } from './answerRecord';

const ART = { width: 52, height: 45 };

export function LevelSection({ levelId, state, today }: { levelId: string; state: CourseState; today: string }) {
  const { palette: p, dark } = useTheme();
  const [expandedLevel, setExpandedLevel] = useState('');
  const expanded = levelId === expandedLevel;
  const at = course.levels.findIndex(l => l.id === levelId);
  const { title } = course.levels[at];
  const { list, unlockBy } = mapLessons(course.levels, { finished: state.finished, started: state.started, gold: () => false });
  const mine = list.filter(l => l.levelId === levelId);
  const done = mine.filter(l => state.finished.has(l.id));
  const bank = bankOf(done.map(l => l.id));
  const { counts, seen } = answerRecord(bank, state.memory);
  const rows = skillTrail(levelId, new Set(mine.filter(l => l.state !== 'locked').map(l=>l.id)), state.finished, state.memory, state.lastRuns);
  const onMap = () => router.push(`/learn?level=${levelId}` as Href);
  const practise = () => router.push(`/practice/level-${levelId}` as Href);
  const onLesson = (id: string) => router.push(`/lesson/${id}`);

  return (
    <View>
      <SkillWorkbench levelId={levelId} title={title} rows={rows} unlockBy={unlockBy} started={state.started}/>
      <View style={[styles.directory, { borderTopColor: p.lineStrong }]}>
        <Pressable onPress={() => setExpandedLevel(expanded ? '' : levelId)} accessibilityRole="button" accessibilityState={{ expanded }} aria-expanded={expanded}
          style={({ pressed }) => [styles.toggle, { opacity: pressed ? 0.7 : 1 }]}>
          <Text style={[styles.toggleText, { color: p.ink }]}>{expanded ? 'Hide level details' : 'Level details and lessons'}</Text>
          <View style={{ transform: [{ rotate: expanded ? '-90deg' : '90deg' }] }}><Art xml={uiIcon('forward')} width={17} color={p.muted} /></View>
        </Pressable>
        {expanded && <View style={styles.list}>
          <View style={[styles.details,{ backgroundColor: (dark ? darkSolidTones : solidTones).card }]}>
            <Text style={[styles.kicker,{color:p.ink}]}>Your answer record</Text>
            <Text style={[styles.caption,{color:p.muted}]}>{done.length} of {mine.length} lessons finished. {seen ? 'Each question counts once, using its latest lesson or practice result.' : 'No question results recorded here yet.'}</Text>
            {seen > 0 && ([['On your own', counts.independent], ['Help or partial credit', counts.assisted], ['Shown or unanswered', counts.revealed]] as const).map(([label,count])=><View key={label} accessible accessibilityLabel={`${label}: ${count}`} style={[styles.reading,{borderTopColor:p.lineStrong}]}>
              <Text style={[styles.label,{color:p.ink}]}>{label}</Text><Text style={[styles.value,{color:p.ink}]}>{count}</Text>
            </View>)}
          </View>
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
          <TextLink label="Show on map" onPress={onMap} />
          {bank.length > 0 && <TextLink label="Practise this level" onPress={practise} />}
        </View>}
      </View>
    </View>
  );
}

function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { palette: p } = useTheme();
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}>
    <Text style={[styles.toggleText, { color: p.forceText }]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  details: { borderRadius: 16, padding: 14, gap: 6 },
  kicker: { fontFamily: font.displaySemi, fontSize: 20, lineHeight: 25 },
  caption: { fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 19 },
  reading: { borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, paddingVertical: 5 },
  label: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, flexShrink: 1 },
  value: { fontFamily: font.display, fontSize: 23, lineHeight: 28, fontVariant: ['tabular-nums'] },
  directory: { borderTopWidth: StyleSheet.hairlineWidth },
  toggle: { minHeight: 48, alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 12, paddingVertical: 8 },
  toggleText: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22, flexShrink: 1 },
  list: { gap: 7 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 62, paddingHorizontal: 9, paddingVertical: 7, borderRadius: 14 },
  art: { width: ART.width, alignItems: 'center' },
  lesson: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
