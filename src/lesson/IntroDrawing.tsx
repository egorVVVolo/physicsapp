import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LessonDrawing } from '@/map/LessonDrawing';

/** Continue the illustration the learner just selected. Save room for the title and task on short screens. */
export function IntroDrawing({ id }: { id: string }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const artHeight = Math.min(256, Math.max(100, (height - insets.top - insets.bottom - 330) / 2));
  return <View testID={`lesson-scene-${id}`} style={{ alignItems: 'center', paddingBottom: 8 }}>
    <LessonDrawing lessonId={id} width={Math.min(width - 48, 420)} height={artHeight} focused />
  </View>;
}
