import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { touch } from '@/theme/tokens';
import { immediatePress } from '@/ui/motion';
import { STEPPER_H, STEPPER_W, type stepperPlacement } from './nextChipLayout';

type Props = {
  placement: NonNullable<ReturnType<typeof stepperPlacement>>;
  previous?: string;
  next?: string;
  onStep: (direction: -1 | 1) => void;
};

/** A single step without a swipe, even when the next drawing is hidden by the dock. */
export function DrumStepper({ placement, previous, next, onStep }: Props) {
  const { palette: p } = useTheme();
  const arrow = (direction: -1 | 1, title?: string) => {
    const up = direction < 0;
    const label = up ? 'Select previous lesson' : 'Select next lesson';
    return (
      <Pressable {...immediatePress} accessibilityRole="button"
        accessibilityLabel={title ? label + ': ' + title : label}
        accessibilityState={{ disabled: !title }} disabled={!title}
        onPress={() => onStep(direction)}
        style={({ pressed }) => [styles.key, up ? styles.upper : styles.lower, pressed && { backgroundColor: p.disabled }]}>
        <Svg width={22} height={22} viewBox="0 0 22 22" aria-hidden>
          <Path d={up ? 'M5 14l6-6 6 6' : 'M5 8l6 6 6-6'} stroke={title ? p.ink : p.lineStrong}
            fill="none" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>
    );
  };
  return (
    <View style={[styles.rocker, placement, { backgroundColor: p.page, borderColor: p.line }]}>
      {arrow(-1, previous)}
      {arrow(1, next)}
      <View pointerEvents="none" style={[styles.seam, { backgroundColor: p.line }]} />
    </View>
  );
}

const radius = STEPPER_W / 2;
const styles = StyleSheet.create({
  rocker: { position: 'absolute', width: STEPPER_W, height: STEPPER_H, borderWidth: 1, borderRadius: radius },
  key: { height: touch, alignItems: 'center', justifyContent: 'center' },
  upper: { borderTopLeftRadius: radius, borderTopRightRadius: radius },
  lower: { borderBottomLeftRadius: radius, borderBottomRightRadius: radius },
  seam: { position: 'absolute', alignSelf: 'center', top: touch, width: radius, height: 1 },
});
