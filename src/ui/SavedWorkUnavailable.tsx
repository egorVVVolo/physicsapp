import { SafeAreaView } from 'react-native-safe-area-context';
import { Frame } from '@/lesson/Frame';
import { Body, Title } from '@/lesson/text';
import { useTheme } from '@/theme/ThemeContext';
import { MainButton } from './parts';

/** A Home shortcut must never replace work that disappeared after it was listed. */
export function SavedWorkUnavailable({ onBack, onRetry }: { onBack: () => void; onRetry?: () => void }) {
  const { palette } = useTheme();
  return <SafeAreaView testID="saved-work-unavailable" style={{ flex: 1, backgroundColor: palette.page }}>
    <Frame center footer={<MainButton label="Back to Home" onPress={onBack} />}>
      <Title>{onRetry ? 'Couldn’t open saved work' : 'This work is no longer open'}</Title>
      <Body>{onRetry ? 'Your saved answers haven’t been changed.' : 'Go back to see what’s still in progress.'}</Body>
      {onRetry && <MainButton label="Try again" onPress={onRetry} />}
    </Frame>
  </SafeAreaView>;
}
