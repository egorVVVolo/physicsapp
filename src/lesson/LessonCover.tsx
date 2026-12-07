// The cover is a decision, not a contents page: title, the main skill and Start.
// Chapters and the rest of the outcomes remain available without scrolling past
// them (or small-printing them) before each new or resumed run.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { course, levelIdOf } from '@/content/course';
import type { Lesson } from '@/content/types';
import { LessonTile } from '@/figures/LessonIcon';
import { coverButtonLabel } from '@/session/logic';
import { useTheme } from '@/theme/ThemeContext';
import { colorOfLesson } from '@/theme/levelColor';
import { font } from '@/theme/tokens';
import { CloseIcon, MainButton } from '@/ui/parts';
import { CONTENT_MAX, Frame } from './Frame';
import { Body, Title } from './text';

type Props = { lesson: Lesson; index: number; onStart: () => void; onClose: () => void };

export function LessonCover({ lesson, index, onStart, onClose }: Props) {
  const { palette: p, level } = useTheme();
  const c = colorOfLesson(lesson.id);
  const lc = level(c);
  const insets = useSafeAreaInsets();
  const levelId = levelIdOf(lesson.id);
  const levelNo = course.levels.findIndex(lv => lv.id === levelId) + 1;
  const levelTitle = course.levels[levelNo - 1]?.title;
  const chapters = lesson.chapters ?? [];
  const [outline, setOutline] = useState(false);
  const meta = [`~${lesson.minutes} min`, chapters.length ? `${chapters.length} chapters` : undefined].filter(Boolean).join(' · ');
  const start = <MainButton label={coverButtonLabel(lesson, index)} onPress={onStart} tone="level" color={c} />;
  return <View style={[styles.root, { paddingTop: insets.top + 6, paddingBottom: insets.bottom, backgroundColor:p.page }]}>
    <View style={styles.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close the lesson" onPress={onClose} hitSlop={8} style={styles.close}>
        <CloseIcon color={p.muted} size={20}/>
      </Pressable>
      {outline && <Pressable accessibilityRole="button" onPress={() => setOutline(false)} style={styles.link}>
        <Text style={[styles.linkText,{color:p.ink}]}>Back to overview</Text>
      </Pressable>}
    </View>
    {outline ? <Frame key="outline" footer={start}>
      <Title>Lesson outline</Title>
      {chapters.map((ch,i) => <View key={ch.from} style={styles.row}>
        <Text style={[styles.number,{color:lc.text}]}>{i+1}</Text>
        <Text style={[styles.rowText,{color:p.ink}]}>{ch.title}</Text>
      </View>)}
      {!!lesson.youCanNow.length && <Text accessibilityRole="header" style={[styles.subhead,{color:p.ink}]}>You’ll be able to</Text>}
      {lesson.youCanNow.map(line => <Body key={line}>{line}</Body>)}
    </Frame> : <Frame key="overview" center footer={start}>
      <LessonTile lessonId={lesson.id} levelId={levelId} color={c} size={76}/>
      <View style={styles.head}>
        <Text style={[styles.level,{color:lc.text}]}>{levelTitle ? `Level ${levelNo} · ${levelTitle}` : 'Lesson'}</Text>
        <Title>{lesson.title}</Title>
        <Text style={[styles.meta,{color:p.muted}]}>{meta}</Text>
      </View>
      {lesson.youCanNow[0] && <Body>{lesson.youCanNow[0]}</Body>}
      {(chapters.length > 0 || lesson.youCanNow.length > 1) && <Pressable accessibilityRole="button" onPress={() => setOutline(true)}
        style={[styles.link,{alignSelf:'flex-start',backgroundColor:p.paper,borderColor:p.line,borderWidth:1,borderRadius:24}]}>
        <Text style={[styles.linkText,{color:p.ink}]}>Lesson outline  ›</Text>
      </Pressable>}
    </Frame>}
  </View>;
}

const styles = StyleSheet.create({
  root: { flex:1, minHeight:0 },
  bar: { height:44, flexDirection:'row', alignItems:'center', justifyContent:'space-between', paddingHorizontal:12,
    width:'100%', maxWidth:CONTENT_MAX+40, alignSelf:'center' },
  close: { width:44,height:44,alignItems:'center',justifyContent:'center' },
  head: { gap:6 },
  level: { fontFamily:font.bodySemi,fontSize:16,lineHeight:22 },
  meta: { fontFamily:font.bodyMedium,fontSize:16,lineHeight:22 },
  row: { flexDirection:'row',alignItems:'baseline',gap:12 },
  number: { minWidth:22,fontFamily:font.displaySemi,fontSize:20 },
  rowText: { flex:1,fontFamily:font.bodyMedium,fontSize:19,lineHeight:26 },
  subhead: { fontFamily:font.displaySemi,fontSize:22,lineHeight:28 },
  link: { minHeight:44, justifyContent:'center',paddingHorizontal:14 },
  linkText: { fontFamily:font.bodySemi,fontSize:16,lineHeight:22 },
});
