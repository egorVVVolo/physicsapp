import { useContext, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { G as Group } from 'react-native-svg';
import { SheetMinText, SheetScale } from './draw';

/** One description, not a screen reader stop for every tick, letter or moving wheel. */
export function MomentumDrawing({ description, children }: { description: string; children: ReactNode }) {
  const scale = useContext(SheetScale);
  const compact = useContext(SheetMinText) > 0;
  // Compact reminders still need readable cart names and signed values. The
  // drawing reserves room for a 16.7-unit label, including the small 320pt sheet.
  const drawing = <SheetScale.Provider value={compact ? 0.84 : scale}>{children}</SheetScale.Provider>;
  return Platform.OS === 'web'
    ? <Group role="img" aria-label={description}>{drawing}</Group>
    : <Group accessible accessibilityLabel={description}>{drawing}</Group>;
}
