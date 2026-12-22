import { createContext, useContext, useId, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LeaveDialogBoundary } from '@/lesson/LeaveDialogBoundary';
import { immediatePress } from './motion';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';

// The player, not the shared question, knows where this explanation returns.
export const ExplanationReturn = createContext('Back to lesson');

export function AnswerExplanation({ pages, onClose }: { pages: ReactNode[]; onClose: () => void }) {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const titleId = useId();
  const backLabel = useContext(ExplanationReturn);
  const descriptionId = useId();
  const [page, setPage] = useState(0);
  const position = Math.min(page, pages.length - 1);
  const more = position < pages.length - 1;
  const primary = useRef<ComponentRef<typeof Pressable>>(null);
  const returnFocus = useRef(false);

  useLayoutEffect(() => {
    if (!returnFocus.current || position !== 0) return;
    returnFocus.current = false;
    // Back disappears on the first part. Keep the keyboard in the review
    // instead of dropping focus to the document behind the modal.
    if (Platform.OS === 'web' && primary.current instanceof HTMLElement) {
      primary.current.focus({ preventScroll: true });
    }
  }, [position]);

  const screen = (
    <View accessibilityViewIsModal testID="answer-explanation"
      style={[styles.screen, { backgroundColor: p.page, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <View style={[styles.column, styles.header]}>
        <Text nativeID={titleId} accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Why?</Text>
        <Pressable {...immediatePress} accessibilityRole="button" accessibilityLabel="Hide explanation" onPress={onClose}
          style={({ pressed }) => [styles.control, { backgroundColor: pressed ? p.selectBg : p.pillBg }]}>
          <Text style={[styles.label, { color: p.ink }]}>Close</Text>
        </Pressable>
      </View>
      <Text nativeID={descriptionId} aria-live="polite" style={[styles.column, styles.position, { color: p.muted }]}>
        {pages.length > 1 ? `Explanation · ${position + 1} of ${pages.length}` : 'Answer explanation'}
      </Text>
      {/* Only an exceptionally tall figure, or accessibility text enlargement, needs overflow. */}
      <ScrollView key={position} style={styles.viewport} contentContainerStyle={[styles.column, styles.content]}
        keyboardShouldPersistTaps="handled">
        {pages[position]}
      </ScrollView>
      <View style={[styles.column, styles.footer]}>
        {position > 0 && <Pressable {...immediatePress} accessibilityRole="button" onPress={() => {
          returnFocus.current = position === 1;
          setPage(position - 1);
        }} style={({ pressed }) => [styles.control, { backgroundColor: pressed ? p.selectBg : p.pillBg }]}>
          <Text style={[styles.label, { color: p.ink }]}>Back</Text>
        </Pressable>}
        <Pressable {...immediatePress} ref={primary} accessibilityRole="button" onPress={more ? () => setPage(position + 1) : onClose}
          style={({ pressed }) => [styles.control, styles.primary, { backgroundColor: p.primary }, pressed && styles.pressed]}>
          <Text style={[styles.label, { color: p.onPrimary }]}>{more ? 'Next part' : backLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
  if (Platform.OS === 'web') {
    return <LeaveDialogBoundary titleId={titleId} descriptionId={descriptionId} onStay={onClose}>{screen}</LeaveDialogBoundary>;
  }
  return <Modal visible animationType="none" presentationStyle="fullScreen" onRequestClose={onClose}>{screen}</Modal>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, height: '100%', paddingHorizontal: 16, gap: 12 },
  column: { width: '100%', maxWidth: 520, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontFamily: font.display, fontSize: 32, lineHeight: 40 },
  position: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 },
  viewport: { flex: 1 },
  content: { paddingTop: 16, paddingBottom: 16, gap: 16 },
  footer: { flexDirection: 'row', gap: 10 },
  control: { minHeight: touch, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', borderRadius: radius.pill },
  pressed: { opacity: .88 },
  primary: { minHeight: 54, flex: 1 },
  label: { fontFamily: font.displaySemi, fontSize: 17, lineHeight: 23, textAlign: 'center' },
});
