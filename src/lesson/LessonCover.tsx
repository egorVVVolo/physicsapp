// Shared links get a short, illustrated overview. Explicit starts in the app
// already made the decision and launch the lesson directly.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { course } from '@/content/course';
import type { Lesson } from '@/content/types';
import { LessonDrawing } from '@/map/LessonDrawing';
import { chapterOf, coverButtonLabel } from '@/session/logic';
import { continueInfo } from '@/session/progress';
import { useTheme } from '@/theme/ThemeContext';
import { colorOfLesson } from '@/theme/levelColor';
import { font, touch } from '@/theme/tokens';
import { CloseIcon, MainButton } from '@/ui/parts';
import { CONTENT_MAX, Frame } from './Frame';
import { Body, Title } from './text';

type Props = { lesson: Lesson; index: number; onStart: () => void; onClose: () => void };

export function LessonCover({ lesson, index, onStart, onClose }: Props) {
  const { palette: p, level } = useTheme();
  const c = colorOfLesson(lesson.id);
  const lc = level(c);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const section = course.levels.find(l => l.lessons.some(row => row.id === lesson.id));
  const about = section?.lessons.find(row => row.id === lesson.id)?.about ?? lesson.youCanNow[0];
  const info = continueInfo(lesson, { index, finished: false });
  const here = info.started ? chapterOf(lesson, index) : null;
  const [outline, setOutline] = useState(false);
  const start = <MainButton label={coverButtonLabel(lesson, index)} onPress={onStart} tone="level" color={c} />;
  const artHeight = Math.min(256, Math.max(100, (height - insets.top - insets.bottom - 330) / 2));
  return <View style={[styles.root, { paddingTop: insets.top + 6, paddingBottom: insets.bottom, backgroundColor:p.page }]}>
    <View style={styles.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close the lesson" onPress={onClose} hitSlop={8} style={styles.close}>
        <CloseIcon color={p.muted} size={20}/>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => setOutline(value => !value)}
        style={({ pressed }) => [styles.link, { opacity: pressed ? 0.6 : 1 }]}>
        <Text style={[styles.linkText,{color:lc.text}]}>{outline ? 'Back to overview' : 'Lesson outline'}</Text>
      </Pressable>
    </View>
    {outline ? <Frame key="outline" footer={start}>
      <Title>Lesson outline</Title>
      {lesson.chapters.map((ch,i) => <View key={ch.from} style={styles.row}>
        <Text style={[styles.number,{color:lc.text}]}>{i+1}</Text>
        <Text style={[styles.rowText,{color:p.ink}]}>{ch.title}{here === i ? ' · Resume here' : ''}</Text>
      </View>)}
      {!!lesson.youCanNow.length && <Text accessibilityRole="header" style={[styles.subhead,{color:p.ink}]}>You’ll be able to</Text>}
      {lesson.youCanNow.map(line => <Body key={line}>{line}</Body>)}
    </Frame> : <Frame key="overview" center footer={start}>
      <View testID={`lesson-scene-${lesson.id}`} style={styles.scene}>
        <LessonDrawing lessonId={lesson.id} width={Math.min(width - 48, 420)} height={artHeight} focused />
      </View>
      <View style={styles.head}>
        <Title>{lesson.title}</Title>
        <Text style={[styles.meta,{color:p.muted}]}>
          <Text style={[styles.section,{color:lc.text}]}>{section?.title ?? 'Lesson'}</Text>
          {` · About ${info.minutesLeft} min${info.started ? ' left' : ''}`}
        </Text>
      </View>
      {about && <Body>{about}</Body>}
    </Frame>}
  </View>;
}

const styles = StyleSheet.create({
  root: { flex:1, minHeight:0 },
  bar: { minHeight:touch, flexDirection:'row', alignItems:'center', justifyContent:'space-between', paddingHorizontal:12,
    width:'100%', maxWidth:CONTENT_MAX+40, alignSelf:'center' },
  close: { width:touch,height:touch,alignItems:'center',justifyContent:'center' },
  scene: { alignItems:'center', paddingBottom:8 },
  head: { gap:8 },
  section: { fontFamily:font.bodySemi },
  meta: { fontFamily:font.bodyMedium,fontSize:16,lineHeight:22 },
  row: { flexDirection:'row',alignItems:'baseline',gap:12 },
  number: { minWidth:22,fontFamily:font.displaySemi,fontSize:20 },
  rowText: { flex:1,fontFamily:font.bodyMedium,fontSize:19,lineHeight:26 },
  subhead: { fontFamily:font.displaySemi,fontSize:22,lineHeight:28 },
  link: { minHeight:touch, flexShrink:1, justifyContent:'center',paddingHorizontal:10 },
  linkText: { fontFamily:font.bodySemi,fontSize:16,lineHeight:22 },
});
