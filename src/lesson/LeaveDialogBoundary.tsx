import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

export type LeaveDialogBoundaryProps = {
  titleId: string;
  descriptionId: string;
  onStay: () => void;
  children: ReactNode;
};

/** Native keeps the existing in-player sheet and Android Back behavior. */
export function LeaveDialogBoundary({ children }: LeaveDialogBoundaryProps) {
  return <View style={StyleSheet.absoluteFill}>{children}</View>;
}

export function LeaveDialogDismissArea({ onStay, label }: { onStay: () => void; label: string }) {
  return <Pressable style={StyleSheet.absoluteFill} onPress={onStay}
    accessibilityLabel={label} accessibilityRole="button" />;
}
