import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import Svg, { Circle, Path, Line } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors } from '@/theme/tokens';
import { firstSkill, type SkillRow } from './skillTrail';

function evidenceLabel(row: SkillRow) {
  if (row.locked) return 'Locked';
  switch (row.signal) {
    case 'unseen': return 'Not checked';
    case 'retry': return 'Try again';
    case 'mixed': return 'Mixed results';
    default: return `Solo on ${row.solo}`;
  }
}
function spoken(row: SkillRow) {
  if (row.locked) return 'Locked';
  if (!row.recorded) return 'No recorded question';
  return `${row.solo} of ${row.recorded} distinct ${row.recorded === 1 ? 'question' : 'questions'} correct independently`;
}
const scenarios: Record<string, string> = {
  elapsed: 'A delivery rover makes two runs with a stop in between.',
  'signed-area': 'A shuttle changes direction halfway through its journey.',
  'fit-with-offset': 'A line of best fit misses the origin in a drop test.',
  'horizontal-speed': 'A ball rolls off the edge of a table and lands on the floor.',
};

// Shape and a readable label carry the same meaning without relying on colour.
function EvidenceMark({ row, ink }: { row: SkillRow; ink: string }) {
  const shape = row.locked ? 'unseen' : row.signal;
  return <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width={23} height={19} viewBox="0 0 23 19">
      {shape === 'unseen' && <Line x1={6} y1={10} x2={16} y2={10} stroke={ink} strokeWidth={1.6} />}
      {shape === 'retry' && <Path d="M5 8a6 6 0 1 1 0 5 M4 3v5h5" fill="none" stroke={ink} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />}
      {shape === 'mixed' && <><Circle cx={11} cy={10} r={6} stroke={ink} fill="none" strokeWidth={1.6}/><Path d="M11 4a6 6 0 0 0 0 12Z" fill={ink}/></>}
      {(shape === 'single' || shape === 'repeated') && <Path d={shape === 'single' ? 'M4 10l4 4 9-10' : 'M1 10l4 4 9-10 M10 12l2 2 9-10'} fill="none" stroke={ink} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />}
    </Svg>
  </View>;
}

export function SkillWorkbench({ rows, title, levelId, unlockBy, started }: {
  rows: SkillRow[]; title: string; levelId: string; unlockBy: string; started: ReadonlySet<string>;
}) {
  const { palette: p, level } = useTheme();
  const color = level(levelColors[levelId]);
  const [picked, setPicked] = useState<{ level: string; title: string }>();
  const [expandedFor, setExpandedFor] = useState('');
  const preferred = firstSkill(rows);
  const current = (picked?.level === levelId && rows.find(row => row.title === picked.title)) || preferred;
  if (!current || !preferred) return null;
  const long = expandedFor === levelId;
  const shortlist = [...new Set([preferred, ...rows])].slice(0, 3);
  const visible = long || !shortlist.includes(current) ? rows : rows.filter(row => shortlist.includes(row));
  const note = current.locked ? `Finish ${unlockBy || 'the previous level'} to unlock this experiment.`
    : current.variant ? scenarios[current.variant]
    : current.signal === 'mixed' ? 'You solved one kind of check independently, but another still needs practice.'
    : current.signal === 'retry' ? 'Revisit the experiment, then try the check without help.'
    : current.signal === 'repeated' ? `You answered ${current.solo} different checks independently.`
    : current.signal === 'single' ? 'One independent check so far.'
    : 'Start with the experiment. No check recorded yet.';
  const label = current.locked ? 'See the course map' : current.variant ? 'Try one question' : current.status !== 'unrecorded' ? 'Revisit the lesson' : started.has(current.lesson) ? 'Continue the experiment' : 'Open the experiment';
  const go = () => current.locked ? router.push(`/learn?level=${levelId}` as Href)
    : current.variant ? router.push(`/practice/transfer-${current.variant}` as Href)
    : router.push(`/lesson/${current.lesson}` as Href);
  return (
    <View style={styles.workbench}>
      <View style={styles.hero}>
        <Text style={[styles.eyeline, { color: color.text }]}>{title}</Text>
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.title, { color: p.ink }]}>{current.title}</Text>
        <Text style={[styles.note, { color: p.muted }]}>{note}</Text>
        <Pressable onPress={go} accessibilityRole="button" accessibilityLabel={`${label}: ${current.title}`}
          style={({ pressed }) => [styles.action, { opacity: pressed ? 0.7 : 1 }]}>
          <Text style={[styles.actionText, { color: color.text }]}>{label}</Text>
          <View aria-hidden style={[styles.arrow, { backgroundColor: color.soft }]}>
            <Svg width={15} height={15} viewBox="0 0 16 16"><Path d="M3 8h9M8 4l4 4-4 4" stroke={color.text} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
          </View>
        </Pressable>
      </View>
      <View style={[styles.skills, { borderTopColor: p.line }]}>
        <Text accessibilityRole="header" style={[styles.heading, { color: p.ink }]}>Skill checks</Text>
        {visible.map(row => {
          const selected = row === current;
          return <Pressable key={row.title} accessibilityRole="button" aria-pressed={selected} accessibilityState={{ selected }}
            accessibilityLabel={`${row.title}, ${evidenceLabel(row)}. ${spoken(row)}`} onPress={() => setPicked({ level: levelId, title: row.title })}
            style={({ pressed }) => [styles.row, { borderLeftColor: selected ? color.text : 'transparent', opacity: pressed ? 0.75 : 1 }]}>
            <Text style={[styles.skill, { color: p.ink, fontFamily: selected ? font.bodySemi : font.body }]}>{row.title}</Text>
            <View style={styles.indicator}>
              <EvidenceMark row={row} ink={selected ? color.text : p.muted} />
              <Text style={[styles.status, { color: p.muted }]}>{evidenceLabel(row)}</Text>
            </View>
          </Pressable>;
        })}
        {rows.length > 3 && <Pressable accessibilityRole="button" aria-expanded={long} accessibilityState={{ expanded: long }}
          onPress={() => { if (long && !shortlist.includes(current)) setPicked(undefined); setExpandedFor(long ? '' : levelId); }} style={styles.more}>
          <Text style={[styles.moreText, { color: color.text }]}>{long ? 'Show fewer skills' : `Explore all ${rows.length} skills`}</Text>
        </Pressable>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  workbench: { gap: 7 },
  hero: { paddingHorizontal: 10, paddingTop: 1, gap: 2 },
  eyeline: { fontFamily: font.bodySemi, fontSize: 14, lineHeight: 19 },
  title: { fontFamily: font.display, fontSize: 26, lineHeight: 31 },
  note: { fontFamily: font.body, fontSize: 15, lineHeight: 21, marginTop: 2 },
  action: { minHeight: 44, alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 9 },
  actionText: { flexShrink: 1, fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21 },
  arrow: { width: 23, height: 23, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  skills: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 9 },
  heading: { fontFamily: font.displaySemi, fontSize: 16, lineHeight: 21, paddingHorizontal: 9, marginBottom: 3 },
  row: { minHeight: 46, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 6, rowGap: 1, paddingVertical: 5, paddingHorizontal: 7, borderLeftWidth: 2 },
  skill: { flexGrow: 1, flexBasis: 140, minWidth: 0, fontSize: 15, lineHeight: 20 },
  indicator: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  status: { fontSize: 13, lineHeight: 18, fontFamily: font.bodyMedium },
  more: { alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 9, justifyContent: 'center' },
  moreText: { fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20 },
});
