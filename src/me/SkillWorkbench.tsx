import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import Svg, { Circle, Path, Line } from 'react-native-svg';
import { lessonStartHref } from '@/content/lesson-routes';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors } from '@/theme/tokens';
import { evidenceNote, type SkillRow } from './skillTrail';

function evidenceLabel(row: SkillRow) {
  if (row.locked) return 'Locked';
  switch (row.signal) {
    case 'unseen':
      return 'Not checked';
    case 'retry':
      return 'Try again';
    case 'mixed':
      return 'Mixed results';
    default:
      return `Solo on ${row.solo}`;
  }
}
function spoken(row: SkillRow) {
  if (row.locked) return 'Locked';
  if (!row.recorded) return 'No recorded question';
  return `${row.solo} of ${row.recorded} distinct ${row.recorded === 1 ? 'question' : 'questions'} correct independently`;
}
// Shape and a readable label carry the same meaning without relying on colour.
function EvidenceMark({ row, ink }: { row: SkillRow; ink: string }) {
  const shape = row.locked ? 'unseen' : row.signal;
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={23} height={19} viewBox="0 0 23 19">
        {shape === 'unseen' && <Line x1={6} y1={10} x2={16} y2={10} stroke={ink} strokeWidth={1.6} />}
        {shape === 'retry' && (
          <Path
            d="M5 8a6 6 0 1 1 0 5 M4 3v5h5"
            fill="none"
            stroke={ink}
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {shape === 'mixed' && (
          <>
            <Circle cx={11} cy={10} r={6} stroke={ink} fill="none" strokeWidth={1.6} />
            <Path d="M11 4a6 6 0 0 0 0 12Z" fill={ink} />
          </>
        )}
        {(shape === 'single' || shape === 'repeated') && (
          <Path
            d={shape === 'single' ? 'M4 10l4 4 9-10' : 'M1 10l4 4 9-10 M10 12l2 2 9-10'}
            fill="none"
            stroke={ink}
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </Svg>
    </View>
  );
}

export function SkillFocus({
  current,
  title,
  levelId,
  embedded = false,
  unlockBy,
  started,
}: {
  current: SkillRow;
  title: string;
  levelId: string;
  embedded?: boolean;
  unlockBy: string;
  started: ReadonlySet<string>;
}) {
  const { palette: p, level } = useTheme();
  const color = level(levelColors[levelId]);
  const note = current.locked
    ? `Finish ${unlockBy || 'the previous level'} to unlock this experiment.`
    : (evidenceNote(current) ?? 'Start with the experiment. No check recorded yet.');
  const label = current.locked
    ? 'See the course map'
    : current.variant
      ? 'Try one question'
      : current.status !== 'unrecorded'
        ? 'Revisit the lesson'
        : started.has(current.lesson)
          ? 'Continue the experiment'
          : 'Open the experiment';
  const go = () =>
    current.locked
      ? router.push(`/learn?level=${levelId}` as Href)
      : current.variant
        ? router.push(`/practice/transfer-${current.variant}` as Href)
        : router.push(lessonStartHref(current.lesson, 'me'));
  return (
    <View style={styles.workbench}>
      <View style={[styles.hero, embedded && styles.heroEmbedded]}>
        {!embedded && <Text style={[styles.eyeline, { color: color.text }]}>{title}</Text>}
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.title, embedded && styles.titleEmbedded, { color: p.ink }]}>
          {current.title}
        </Text>
        <Text style={[styles.note, { color: p.muted }]}>{note}</Text>
        <Pressable
          onPress={go}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${current.title}`}
          style={({ pressed }) => [styles.action, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={[styles.actionText, { color: color.text }]}>{label}</Text>
          <View aria-hidden style={[styles.arrow, { backgroundColor: color.soft }]}>
            <Svg width={15} height={15} viewBox="0 0 16 16">
              <Path
                d="M3 8h9M8 4l4 4-4 4"
                stroke={color.text}
                strokeWidth={1.8}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>
        </Pressable>
      </View>
    </View>
  );
}

export function SkillChoice({ row, onPress }: { row: SkillRow; onPress: () => void }) {
  const { palette: p } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${row.title}, ${evidenceLabel(row)}. ${spoken(row)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderBottomColor: p.line, opacity: pressed ? 0.65 : 1 }]}
    >
      <Text style={[styles.skill, { color: p.ink }]}>{row.title}</Text>
      <View style={styles.indicator}>
        <EvidenceMark row={row} ink={p.muted} />
        <Text style={[styles.status, { color: p.muted }]}>{evidenceLabel(row)}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  workbench: { gap: 7 },
  hero: { paddingVertical: 6, gap: 5 },
  heroEmbedded: { paddingVertical: 0 },
  titleEmbedded: { fontSize: 27, lineHeight: 32 },
  eyeline: { fontFamily: font.bodySemi, fontSize: 14, lineHeight: 19 },
  title: { fontFamily: font.display, fontSize: 30, lineHeight: 35 },
  note: { fontFamily: font.body, fontSize: 17, lineHeight: 24, marginTop: 2 },
  action: { minHeight: 44, alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 9 },
  actionText: { flexShrink: 1, fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21 },
  arrow: { width: 23, height: 23, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  row: {
    minHeight: 46,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 6,
    rowGap: 1,
    paddingVertical: 5,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  skill: { flexGrow: 1, flexBasis: 140, minWidth: 0, fontSize: 17, lineHeight: 23, fontFamily: font.bodySemi },
  indicator: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  status: { fontSize: 15, lineHeight: 21, fontFamily: font.bodyMedium },
});
