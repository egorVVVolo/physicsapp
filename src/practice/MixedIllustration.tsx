import { memo } from 'react';
import { View } from 'react-native';
import Svg from 'react-native-svg';
import { levelIdOf } from '@/content/course';
import { useTheme } from '@/theme/ThemeContext';
import Motion from './mixed-art/Motion';
import Mechanics from './mixed-art/Mechanics';
import Matter from './mixed-art/Matter';

/** All givens also appear in text. Size the drawing before the first frame; no layout feedback loop. */
export const MixedIllustration = memo(function MixedIllustration({ lessonId, height = 112 }: {
  lessonId: string; height?: number;
}) {
  const section = levelIdOf(lessonId);
  const Drawing = section === 'motion' ? Motion : section === 'materials' || section === 'fluids' ? Matter : Mechanics;
  const { dark, palette: p } = useTheme();
  return <View style={{ height }} testID={'mixed-art-' + lessonId} aria-hidden pointerEvents="none">
    <Svg width="100%" height={height} viewBox="0 0 320 112" preserveAspectRatio="xMidYMid meet">
      <Drawing lessonId={lessonId} dark={dark} ink={p.ink} muted={p.muted} accent={p.select}
        soft={p.selectBg} line={p.line} paper={p.page} />
    </Svg>
  </View>;
});
