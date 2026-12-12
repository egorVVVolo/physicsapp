// Every destination answers one question: what to try, what each skill shows,
// how the marks were earned, or which lessons can be opened.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { course } from '@/content/course';
import { lessonStartHref } from '@/content/lesson-routes';
import { mapLessons } from '@/map/states';
import { bankOf } from '@/practice/bank';
import { topicState } from '@/practice/memory';
import { lessonWord } from '@/session/me';
import type { CourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { LeafLink, PageTurn, useLeafSize } from '@/ui/Folio';
import { SkillFocus, SkillChoice } from './SkillWorkbench';
import { firstSkill, skillTrail } from './skillTrail';
import { answerRecord } from './answerRecord';

type Section = 'focus' | 'skills' | 'lessons' | 'record';
export function LevelSection({
  levelId,
  section,
  selected,
  embedded = false,
  state,
  today,
}: {
  levelId: string;
  section: Section;
  selected?: string;
  embedded?: boolean;
  state: CourseState;
  today: string;
}) {
  const { palette: p } = useTheme();
  const [offset, setOffset] = useState(0);
  const { rows: perPage, short } = useLeafSize();
  const level = course.levels.find((l) => l.id === levelId);
  if (!level) return null;
  const { list, unlockBy } = mapLessons(course.levels, { finished: state.finished, started: state.started, gold: () => false });
  const mine = list.filter((l) => l.levelId === levelId);
  const done = mine.filter((l) => state.finished.has(l.id));
  const bank = bankOf(done.map((l) => l.id));
  const rows = skillTrail(
    levelId,
    new Set(mine.filter((l) => l.state !== 'locked').map((l) => l.id)),
    state.finished,
    state.memory,
    state.lastRuns,
  );
  const current = rows.find((r) => r.title === selected) ?? firstSkill(rows);
  const open = (dest: Section, skill?: string) =>
    router.push({ pathname: '/me-detail', params: { level: levelId, section: dest, ...(skill ? { skill } : {}) } });
  const size = section === 'lessons' ? mine.length : rows.length;
  const pages = Math.ceil(size / perPage),
    page = Math.max(0, Math.min(pages - 1, Math.floor(offset / perPage)));
  const from = page * perPage;
  const turn = <PageTurn index={page} count={pages} onChange={(next) => setOffset(next * perPage)} />;
  if (section === 'skills')
    return (
      <>
        <View>
          {rows.slice(from, from + perPage).map((row) => (
            <SkillChoice key={row.title} row={row} onPress={() => open('focus', row.title)} />
          ))}
        </View>
        {turn}
      </>
    );
  if (section === 'lessons')
    return (
      <>
        <View>
          {mine.slice(from, from + perPage).map((l) => {
            const word = lessonWord(
              l.state,
              l.started,
              topicState(
                state.memory,
                bankOf([l.id]).map((it) => it.key),
                true,
                today,
              ),
            );
            return l.state === 'locked' ? (
              <View key={l.id} style={[styles.locked, { borderTopColor: p.line }]}>
                <Text style={[styles.label, { color: p.muted }]}>{l.title}</Text>
                <Text style={[styles.detail, { color: p.muted }]}>{word}</Text>
              </View>
            ) : (
              <LeafLink key={l.id} label={l.title} detail={word} onPress={() => router.push(lessonStartHref(l.id, 'me'))} />
            );
          })}
        </View>
        {turn}
        <LeafLink label="Show on map" onPress={() => router.push({ pathname: '/learn', params: { level: levelId } })} />
      </>
    );
  if (section === 'record') {
    const { counts, seen } = answerRecord(bank, state.memory);
    return (
      <>
        <Text style={[styles.intro, { color: p.ink }]}>
          {done.length} of {mine.length} lessons finished
        </Text>
        <Text style={[styles.detail, { color: p.muted }]}>
          {seen ? 'Each question counts once, using its latest lesson or practice result.' : 'No question results recorded here yet.'}
        </Text>
        {seen > 0 && (
          <View>
            {(
              [
                ['On your own', counts.independent],
                ['Help or partial credit', counts.assisted],
                ['Shown or unanswered', counts.revealed],
              ] as const
            ).map(([label, count]) => (
              <View key={label} style={[styles.reading, { borderTopColor: p.line }]}>
                <Text style={[styles.label, { color: p.ink }]}>{label}</Text>
                <Text style={[styles.value, { color: p.ink }]}>{count}</Text>
              </View>
            ))}
          </View>
        )}
        {bank.length > 0 && <LeafLink label="Practise this level" onPress={() => router.push(`/practice/level-${levelId}`)} />}
      </>
    );
  }
  return (
    <>
      {current && <SkillFocus levelId={levelId} title={level.title} current={current} embedded={embedded} started={state.started} unlockBy={unlockBy} />}
      <View>
        <LeafLink label="Skill checks" detail={embedded && short ? undefined : `${rows.length} skills`} onPress={() => open('skills')} />
        <LeafLink label="Your answer record" onPress={() => open('record')} />
        <LeafLink label="Lessons in this level" onPress={() => open('lessons')} />
      </View>
    </>
  );
}
const styles = StyleSheet.create({
  label: { fontSize: 17, lineHeight: 23, fontFamily: font.bodySemi, flexShrink: 1 },
  detail: { fontSize: 16, lineHeight: 22, fontFamily: font.body },
  intro: { fontSize: 26, lineHeight: 32, fontFamily: font.display },
  locked: { paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, gap: 2 },
  reading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 50,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  value: { fontSize: 23, lineHeight: 29, fontFamily: font.display, fontVariant: ['tabular-nums'] },
});
