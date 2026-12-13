import { Text, View } from 'react-native';
import type { TextScreen } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { IntroDrawing } from '../IntroDrawing';
import { Body, Title } from '../text';

export function WorkoutBrief({ screen, onNext }: { screen: TextScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const [length, task] = screen.body[0].split('\n');
  return <Frame center footer={<MainButton label="Continue" onPress={onNext} />}>
    <IntroDrawing id="motion-workout" />
    <View style={{ gap: 8 }}>
      <Title>{screen.title ?? 'Motion workout'}</Title>
      <Text style={{ color: p.muted, fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 }}>{length}</Text>
    </View>
    {task && <Body>{task}</Body>}
  </Frame>;
}
