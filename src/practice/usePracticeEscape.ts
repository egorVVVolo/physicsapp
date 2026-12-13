import { useCallback } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';

/** Dialogs and input methods own their Escape. One key press backs out at most one level. */
export function usePracticeEscape(back: () => void) {
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.repeat ||
          document.querySelector('dialog[open]')) return;
      event.preventDefault();
      back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [back]));
}
