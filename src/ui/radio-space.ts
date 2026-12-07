import type { ViewProps } from 'react-native';

// React Native Web handles Enter on its radios, but only handles Space on buttons.
// Fill that gap on the focused radio, not on a nested control or a group ancestor.
export type RadioKeyEvent = Pick<Parameters<NonNullable<ViewProps['onKeyDown']>>[0],
  'nativeEvent' | 'target' | 'currentTarget' | 'isDefaultPrevented' | 'isPropagationStopped' | 'preventDefault' | 'stopPropagation'>;

export function activateFromSpace(event: RadioKeyEvent, disabled: boolean, activate: () => void) {
  const { key, repeat, ctrlKey, altKey, metaKey, shiftKey, isComposing } = event.nativeEvent;
  if ((key !== ' ' && key !== 'Spacebar') || ctrlKey || altKey || metaKey || shiftKey || isComposing ||
    event.target !== event.currentTarget || event.isDefaultPrevented() || event.isPropagationStopped()) return;
  // Repeated Space still must not scroll. A separate keyup handler would double-activate.
  event.preventDefault();
  event.stopPropagation();
  if (!disabled && !repeat) activate();
}
