import { useId } from 'react';
import { Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Fig } from '@/content/types';
import { LessonFigs, SharedSheet } from '@/figures/anim';
import { Sheet } from '@/figures/Sheet';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { VerdictButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { LeaveDialogBoundary } from '../LeaveDialogBoundary';
import { PuzzleContext } from '../puzzle';

type DetailProps = { fig: Fig; figN: number; onClose: () => void };

export function PredictionSetup({ fig, figN, onClose }: DetailProps) {
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const title = useId();
  const description = useId();
  // The optional full drawing is not the active lesson figure. It must not
  // register an opening play, a solved puzzle, or a shared transition.
  const body = <View testID="prediction-setup-dialog" accessibilityViewIsModal
    style={[styles.dialog, { backgroundColor: p.page, paddingTop: safe.top + 9, paddingBottom: safe.bottom }]}>
    <View style={styles.header}>
      <Text nativeID={title} accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Full setup</Text>
      <Text nativeID={description} style={styles.hiddenDescription}>Original apparatus. Does not change your answer.</Text>
    </View>
    <LessonFigs.Provider value={null}>
      <SharedSheet.Provider value={null}>
        <PuzzleContext.Provider value={null}>
          <Frame center fig={<Sheet fig={fig} n={figN} />} footer={<VerdictButton label="Back to prediction" onPress={onClose} />} children={null} />
        </PuzzleContext.Provider>
      </SharedSheet.Provider>
    </LessonFigs.Provider>
  </View>;
  return Platform.OS === 'web'
    ? <LeaveDialogBoundary titleId={title} descriptionId={description} onStay={onClose}>{body}</LeaveDialogBoundary>
    : <Modal visible animationType="none" presentationStyle="fullScreen" onRequestClose={onClose}>{body}</Modal>;
}

const styles = StyleSheet.create({
  dialog: { flex: 1, height: '100%', minHeight: 0 },
  header: { width: '100%', maxWidth: 592, paddingHorizontal: 16, alignSelf: 'center', gap: 2 },
  title: { fontFamily: font.display, fontSize: 28, lineHeight: 34 },
  hiddenDescription: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
});
