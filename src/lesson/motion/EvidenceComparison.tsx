import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { MotionEvidenceId } from '@/content/motion/evidence';
import { ToolButton } from './Controls';
import { MotionEvidenceFigure } from './MotionEvidenceFigure';

/** Only mounted after a submitted graph answer. The original source stays one tap away. */
export function EvidenceComparison({ id, original }: { id: MotionEvidenceId; original: ReactNode }) {
  const [showSource, setShowSource] = useState(false);
  return <View style={{ gap: 6 }}>
    {showSource ? original : <MotionEvidenceFigure id={id} />}
    <ToolButton label={showSource ? 'Show the strobe photo' : 'Show the velocity graph'} onPress={() => setShowSource(value => !value)} />
  </View>;
}
