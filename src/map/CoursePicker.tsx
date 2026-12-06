// The course picker uses the same lesson artwork and machined puck as the map. One live course,
// one explicit action; unavailable units are an uninteractive list rather than competing cards.
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { uiIcon } from '@/art/uiIcons';
import { lessonArt } from '@/art/lessons';
import { puckArt } from '@/art/puck';
import { courses, type CourseArt, type CourseEntry } from '@/content/courses';
import { CONTENT_MAX } from '@/lesson/Frame';
import { lessons } from '@/content/lessons';
import { continueInfo } from '@/session/progress';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, puckTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { Rise } from '@/ui/motion';
import { coursePreview } from './coursePreview';

export function CoursePicker({ onOpen }: { onOpen: (id: string) => void }) {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const s = useCourseState();
  const preview = s.loaded ? coursePreview(s.finished) : undefined;
  const nextId = preview?.next?.id;
  const chapterDone = nextId && s.started.has(nextId) ? Math.max(0, continueInfo(lessons[nextId], s.saved[nextId]).chapter - 1) : 0;
  return (
    <ScrollView style={{ backgroundColor: p.page }} contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}>
      <View style={styles.column}>
        <Rise>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
            Courses
          </Text>
          <Text style={[styles.sub, { color: p.muted }]}>Edexcel International A Level Physics</Text>
        </Rise>
        {courses.filter(c => c.ready).map(c => (
          <Rise key={c.id} delay={60}><ReadyCard c={c} preview={preview} chapterDone={chapterDone} onOpen={() => onOpen(c.id)} /></Rise>
        ))}
        <View style={styles.upcoming}>
          <Text accessibilityRole="header" style={[styles.groupTitle, { color: p.ink }]}>Coming later</Text>
          {courses.filter(c => !c.ready).map(c => <SoonCard key={c.id} c={c} />)}
        </View>
      </View>
    </ScrollView>
  );
}

function ReadyCard({ c, preview, chapterDone, onOpen }: { c: CourseEntry; preview?: ReturnType<typeof coursePreview>; chapterDone: number; onOpen: () => void }) {
  const { palette: p, dark, level } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.25;
  const next = preview?.next;
  const levelId = next?.levelId ?? 'motion';
  const color = level(levelColors[levelId]);
  const art = next && lessonArt(next.id, dark);
  const look = preview && !next ? 'done' : 'next';
  const line = !preview ? '' : next ? `${preview.done} of ${preview.total} lessons finished` : `All ${preview.total} lessons finished`;
  const detail = next ? `Next in ${next.level}: ${next.title}` : undefined;
  const accessibleName = [`${c.title}, ${c.unit}`, detail, line, 'Open course map'].filter(Boolean).join('. ');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibleName}
      onPress={onOpen} style={({ pressed }) => [styles.card, { borderColor: color.text, backgroundColor: p.page, opacity: pressed ? 0.88 : 1 }]}>
      <View style={styles.heading}>
        <Text style={[styles.unit, { color: color.text }]}>{c.unit}</Text>
        <Text style={[styles.cardTitle, { color: p.ink }]}>{c.title}</Text>
      </View>
      <View style={[styles.preview, compact && styles.compactPreview, { backgroundColor: color.soft }]}>
        <View style={[styles.object, compact && styles.compactObject]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {art && <View style={styles.drawing}><Art xml={art.xml} width={Math.min(96, Math.round(54 * art.width / art.height))} /></View>}
          <Art xml={puckArt(look, puckTones(levelId, dark, look), { total: next ? lessons[next.id].chapters.length : 1, done: next ? chapterDone : 1 })} width={compact ? 65 : 89} />
        </View>
        <View style={compact ? styles.compactInfo : styles.info}>
          <Text style={[styles.eyeline, { color: color.text }]}>{next ? `Next in ${next.level}` : preview ? 'Course complete' : 'Course map'}</Text>
          <Text style={[styles.lesson, { color: p.ink }]}>{next?.title ?? (preview ? 'Revisit a lesson' : 'Mechanics and materials')}</Text>
        </View>
      </View>
      <View style={styles.bottom}>
        {!!line && <Text style={[styles.line, { color: p.muted }]}>{line}</Text>}
        <View style={[styles.action, { backgroundColor: color.main }]}>
          <Text style={styles.actionText}>Open course map</Text><Art xml={uiIcon('forward')} width={18} color="#FFFFFF" />
        </View>
      </View>
    </Pressable>
  );
}

function SoonCard({ c }: { c: CourseEntry }) {
  const { palette: p } = useTheme();
  return (
    <View accessible accessibilityLabel={`${c.title}, ${c.unit}. Coming soon`} style={[styles.soon, { borderTopColor: p.line }]}>
      <View style={styles.soonArt} aria-hidden><SoonArt kind={c.art} color={p.muted} /></View>
      <View style={styles.info}>
        <Text style={[styles.unit, { color: p.muted }]}>{c.unit}</Text>
        <Text style={[styles.soonTitle, { color: p.ink }]}>{c.title}</Text>
      </View>
    </View>
  );
}

/** A small still line drawing for a course that is not built yet. */
function SoonArt({ kind, color }: { kind: CourseArt; color: string }) {
  const s = { stroke: color, strokeWidth: 2.2, fill: 'none', strokeLinecap: 'round' as const };
  return (
    <Svg width={56} height={56} viewBox="0 0 56 56">
      {kind === 'waves' && (
        <>
          <Path d="M6 22 Q13 8 20 22 T34 22 T48 22" {...s} />
          <Path d="M6 36 Q13 22 20 36 T34 36 T48 36" {...s} />
        </>
      )}
      {kind === 'fields' && (
        <>
          <Circle cx={28} cy={28} r={4} fill={color} />
          <Circle cx={28} cy={28} r={11} {...s} strokeDasharray="1 6" />
          <Circle cx={28} cy={28} r={19} {...s} strokeDasharray="1 7" />
        </>
      )}
      {kind === 'mechanics' && <Path d="M8 44 H48 M12 44 L44 24" {...s} />}
    </Svg>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 32 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: 20 },
  title: { fontFamily: font.display, fontSize: 30, lineHeight: 36 },
  sub: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21, marginTop: 2 },
  card: { borderWidth: 2, borderRadius: 22, overflow: 'hidden' },
  heading: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 12, gap: 3 },
  unit: { fontFamily: font.bodySemi, fontSize: 14, lineHeight: 19 },
  cardTitle: { fontFamily: font.display, fontSize: 25, lineHeight: 30 },
  preview: { minHeight: 119, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 15, paddingVertical: 9 },
  compactPreview: { flexDirection: 'column', alignItems: 'stretch', gap: 5, paddingVertical: 11 },
  compactInfo: { gap: 3 },
  compactObject: { alignSelf: 'center', height: 85 },
  object: { width: 96, alignItems: 'center', justifyContent: 'center' },
  drawing: { height: 54, alignItems: 'center', justifyContent: 'flex-end', marginBottom: -3 },
  info: { flex: 1, minWidth: 0, gap: 3 },
  eyeline: { fontFamily: font.bodySemi, fontSize: 14, lineHeight: 19 },
  lesson: { fontFamily: font.displaySemi, fontSize: 21, lineHeight: 25 },
  bottom: { paddingHorizontal: 14, paddingVertical: 12, gap: 9 },
  line: { fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 19, paddingHorizontal: 3 },
  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 48, borderRadius: 14, paddingHorizontal: 15, paddingVertical: 10 },
  actionText: { fontFamily: font.displaySemi, fontSize: 16, lineHeight: 22, color: '#FFFFFF', flexShrink: 1 },
  upcoming: { gap: 2 },
  groupTitle: { fontFamily: font.displaySemi, fontSize: 18, lineHeight: 24, marginBottom: 4 },
  soon: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 10 },
  soonArt: { width: 48, alignItems: 'center', justifyContent: 'center' },
  soonTitle: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21 },
});
