import type { ReactNode } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

export type CalculatorModalProps = {
  titleId: string;
  reduced: boolean;
  onClose: () => void;
  onKey: (key: string) => void;
  children: ReactNode;
};

/** Separate native window: Android Back closes the calculator, not the lesson. */
export function CalculatorModal({ reduced, onClose, children, titleId }: CalculatorModalProps) {
  return <Modal visible transparent onRequestClose={onClose} animationType={reduced ? 'none' : 'fade'}>
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal aria-labelledby={titleId}>
      {children}
    </View>
  </Modal>;
}
