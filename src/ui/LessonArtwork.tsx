import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { illustration } from '@/art/illustrations';
import { lessonArt } from '@/art/lessons';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, reward } from '@/theme/tokens';
import { Art } from './Art';

/** Give the apparatus whatever room the title and actions leave, not the
 * reverse. The wide timing cart is shared by Home and its practice set. */
export function LessonArtwork({ lessonId, minHeight = 0, testID }: {
  lessonId: string | undefined; minHeight?: number; testID?: string;
}) {
  const { dark, palette: p } = useTheme();
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const art = lessonId ? lessonArt(lessonId, dark, 'home') : {
    xml: illustration('allDone', { ...courseBlue, soft: dark ? p.selectBg : courseBlue.soft }, reward),
    width: 320, height: 220,
  };
  const zoom = art ? Math.min(room.width / art.width, room.height / art.height, 1.5) : 0;
  return (
    <View testID={testID} style={{ flexGrow: 1, minHeight }}
      onLayout={({ nativeEvent: { layout } }) => setRoom({ width: layout.width, height: layout.height })}
      pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.stand}>
        {art && zoom > 0 && <Art xml={art.xml} width={Math.floor(art.width * zoom)} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stand: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
