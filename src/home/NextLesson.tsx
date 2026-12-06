// The middle of Home, "the open page" (version B, approved in prototypes/archive/v5-home.html): the next lesson's 3D drawing
// standing on the page itself, as large as the room allows, then the level, the title, one bar per chapter with the
// time, and one button in the level's colour. No card and no frame.
// When every lesson is done: a card with the all-done picture and a pointer to Revise.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { darkNeutral, illustration, lightNeutral } from '@/art/illustrations';
import { lessonArt } from '@/art/lessons';
import { course, levelIdOf } from '@/content/course';
import { lessons } from '@/content/lessons';
import { continueInfo, continueLine, type Saved } from '@/session/progress';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, levelColors, reward } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { Rise } from '@/ui/motion';
import { MainButton } from '@/ui/parts';

/** The least room the drawing keeps: on a screen too short for it, the page scrolls instead. */
const ART_MIN = 160;
/** A small drawing is not blown up past this many times the size it was drawn at. */
const ART_ZOOM = 1.5;

/** The lesson's drawing in the middle of whatever room is left. A picture, not content: the title says which lesson it is. */
function Drawing({ lessonId }: { lessonId: string }) {
  const { dark } = useTheme();
  const [room, setRoom] = useState({ width: 0, height: 0 });
  // it rises into place only when the lesson changes under the learner's eyes (the first one arrives with the page)
  const [first] = useState(lessonId);
  const art = lessonArt(lessonId, dark);
  const zoom = art ? Math.min(room.width / art.width, room.height / art.height, ART_ZOOM) : 0;
  const picture = art && zoom > 0 ? <Art xml={art.xml} width={Math.floor(art.width * zoom)} /> : null;
  return (
    <View
      style={styles.art}
      onLayout={(e) => setRoom({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* laid over the room, so the drawing never changes the room it is measured in */}
      <View style={styles.stand}>{lessonId === first ? picture : picture && <Rise key={lessonId}>{picture}</Rise>}</View>
    </View>
  );
}

export function NextLesson({ lessonId, saved, onStart }: { lessonId: string | undefined; saved: Saved | undefined; onStart: () => void }) {
  const { palette: p, dark, level } = useTheme();
  if (!lessonId) {
    return (
      <View style={[styles.done, { borderColor: p.line }]}>
        <Art xml={illustration('allDone', { ...courseBlue, soft: dark ? p.selectBg : courseBlue.soft }, reward, dark ? darkNeutral : lightNeutral)} width={240} />
        <Text style={[styles.title, { color: p.ink }]}>Every lesson done.</Text>
        <Text style={[styles.line, { color: p.muted }]}>Keep them fresh in Revise.</Text>
      </View>
    );
  }
  const lesson = lessons[lessonId];
  const levelId = levelIdOf(lessonId);
  const c = levelColors[levelId];
  const lc = level(c);
  const info = continueInfo(lesson, saved);
  return (
    <View style={styles.open}>
      <Drawing lessonId={lessonId} />
      <View style={styles.words}>
        <Text style={[styles.level, { color: lc.text }]}>{course.levels.find((l) => l.id === levelId)?.title}</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]} maxFontSizeMultiplier={1.3}>
          {lesson.title}
        </Text>
        <View style={styles.where}>
          {/* one bar per chapter, filled as far as the lesson was left; the words beside them say the same */}
          {info.chapters > 0 && <View style={styles.bars} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {info.shares.map((share, i) => (
              <View key={i} style={[styles.bar, { backgroundColor: p.lineStrong }]}>
                <View style={{ width: `${share * 100}%`, height: '100%', backgroundColor: lc.main }} />
              </View>
            ))}
          </View>}
          <Text style={[styles.line, { color: p.muted }]}>{continueLine(lesson, saved)}</Text>
        </View>
      </View>
      <MainButton label={info.started ? 'Continue' : 'Start'} onPress={onStart} tone="level" color={c} />
    </View>
  );
}

const styles = StyleSheet.create({
  open: { flexGrow: 1, gap: 16 },
  art: { flexGrow: 1, minHeight: ART_MIN },
  stand: { position: 'absolute', top: 6, bottom: 6, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  words: { alignItems: 'center', gap: 8 },
  level: { fontFamily: font.bodySemi, fontSize: 15, lineHeight: 20 },
  title: { fontFamily: font.display, fontSize: 28, lineHeight: 33, textAlign: 'center' },
  where: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 12, rowGap: 6 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { width: 22, height: 6, borderRadius: 3, overflow: 'hidden' },
  line: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20, textAlign: 'center' },
  done: { borderWidth: 2, borderRadius: 20, alignItems: 'center', gap: 12, padding: 16 },
});
