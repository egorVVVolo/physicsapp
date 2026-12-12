import { Platform, View, type ViewProps } from 'react-native';

// React Native Web handles Enter on each radio. The group supplies the
// conventional arrow/Home/End navigation; LessonRadio handles Space.
function move(event: Parameters<NonNullable<ViewProps['onKeyDown']>>[0]) {
  const { key, ctrlKey, altKey, shiftKey, metaKey, isComposing } = event.nativeEvent;
  if (ctrlKey || altKey || shiftKey || metaKey || isComposing || event.isDefaultPrevented()) return;
  if (!(event.currentTarget instanceof HTMLElement) || !(event.target instanceof HTMLElement)) return;
  const rows = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not([aria-disabled="true"])'));
  const current = rows.indexOf(event.target);
  if (current < 0) return;
  let index: number;
  switch (key) {
    case 'ArrowLeft': case 'ArrowUp': index = (current + rows.length - 1) % rows.length; break;
    case 'ArrowRight': case 'ArrowDown': index = (current + 1) % rows.length; break;
    case 'Home': index = 0; break;
    case 'End': index = rows.length - 1; break;
    default: return;
  }
  event.preventDefault();
  event.stopPropagation();
  rows[index].focus();
  if (index !== current) rows[index].click();
}

export function RadioGroup(props: ViewProps) {
  return <View {...props} accessibilityRole="radiogroup" onKeyDown={Platform.OS === 'web' ? move : undefined} />;
}
