import { Platform, Pressable, type PressableProps, type ViewProps } from 'react-native';
import { activateFromSpace } from './radio-space';

type Props = Omit<PressableProps, 'accessibilityRole' | 'onPress' | 'onKeyDown'> & { onPress: () => void };

export function LessonRadio({ onPress, disabled, ...props }: Props) {
  const web: ViewProps | undefined = Platform.OS === 'web' ? {
    'aria-checked': props['aria-checked'] ?? props.accessibilityState?.checked,
    onKeyDown: event => activateFromSpace(event, Boolean(disabled), onPress),
  } : undefined;
  return <Pressable {...props} {...web} accessibilityRole="radio" disabled={disabled} onPress={onPress} />;
}
