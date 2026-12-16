// A slider with ticks and a value bubble above the thumb, like a ruler. Snaps to `step`.
// Works with touch, mouse and screen readers (adjustable: swipe up/down to change).
import { useState } from 'react';
import { Platform, StyleSheet, Text, View, type LayoutChangeEvent, type ViewProps } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Rise } from '@/ui/motion';

type Props = {
  value: number;
  min: number;
  max: number;
  step: number;
  /** Gap between the ruler marks (defaults to `step`). */
  tick?: number;
  label: string; // for screen readers and the caption under the ruler
  format: (v: number) => string; // the bubble text
  formatEnd?: (v: number) => string; // the numbers at both ends of the ruler
  onChange: (v: number) => void;
  /** The learner can deliberately use a value that is already selected. */
  commitCurrent?: boolean;
  /** A non-estimate confirmation; Home/End can confirm their existing endpoint, too. */
  commitLabel?: string;
  /** Show the ruler without a value bubble when time is already displayed alongside it. */
  compact?: boolean;
  /** Locked: the thumb no longer moves (an estimate after Check). */
  disabled?: boolean;
  /** The true value, shown after an estimate: a green mark under the ruler, the tolerance band on the track. */
  truth?: { value: number; band: number; label: string };
};

const THUMB = 30;
/** Wide enough for "Δp = −1.0 kg m s⁻¹" in the bold mono font at one line. */
const BUBBLE_W = 190;
const TRUTH_ROW = 40; // room under the ruler for the true value

export function Slider({ value, min, max, step, tick = step, label, format, formatEnd = format, onChange, commitCurrent = false, commitLabel, compact = false, disabled = false, truth }: Props) {
  const { palette: p } = useTheme();
  const [width, setWidth] = useState(0);
  const span = Math.max(1, width - THUMB);
  const toX = (v: number) => ((v - min) / (max - min)) * span;
  const snap = (x: number) => {
    const raw = min + (Math.min(Math.max(x, 0), span) / span) * (max - min);
    return Math.round(raw / step) * step;
  };
  const clamp = (v: number) => Number(Math.min(max, Math.max(min, v)).toFixed(6));
  const adjust = (v: number, confirm = false) => {
    const next = clamp(v);
    if (!disabled && (next !== value || (commitCurrent && confirm))) onChange(next);
  };
  const set = (x: number, begin = false) => adjust(snap(x), begin);
  // Both visual variants use the same keyboard and announced range values on web.
  const pageStep = Math.max(step, Math.round(1 / step) * step);
  const keyboard: ViewProps | undefined = Platform.OS === 'web' ? {
    tabIndex: disabled ? -1 as const : 0 as const,
    'aria-disabled': disabled,
    'aria-valuemin': min,
    'aria-valuemax': max,
    'aria-valuenow': value,
    'aria-valuetext': format(value),
    onKeyDown: (event) => {
      const key = 'key' in event && typeof event.key === 'string' ? event.key : event.nativeEvent.key;
      const { altKey, ctrlKey, metaKey, shiftKey, isComposing, repeat } = event.nativeEvent;
      if (disabled || isComposing || altKey || ctrlKey || metaKey || shiftKey) return;
      if (commitCurrent && (key === 'Enter' || key === ' ' || key === 'Spacebar')) {
        event.preventDefault();
        event.stopPropagation();
        if (!repeat) adjust(value, true);
        return;
      }
      const byKey: Record<string, number> = {
        ArrowLeft: value - step, ArrowDown: value - step,
        ArrowRight: value + step, ArrowUp: value + step,
        PageDown: value - pageStep, PageUp: value + pageStep, Home: min, End: max,
      };
      if (Object.hasOwn(byKey, key)) {
        event.preventDefault();
        adjust(byKey[key], !!commitLabel && !repeat && (key === 'Home' || key === 'End'));
      }
    },
  } : undefined;

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .minDistance(0)
    .onBegin((e) => {
      'worklet';
      scheduleOnRN(set, e.x - THUMB / 2, true);
    })
    .onUpdate((e) => {
      'worklet';
      scheduleOnRN(set, e.x - THUMB / 2);
    });

  const ticks: number[] = [];
  for (let v = min; v <= max + 1e-9; v += tick) ticks.push(Number(v.toFixed(6)));
  const x = toX(value);

  return (
    <View
      {...keyboard}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: format(value) }}
      accessibilityActions={disabled ? [] : [{ name: 'increment' }, { name: 'decrement' },
        ...(commitCurrent ? [{ name: 'activate', label: commitLabel ?? 'Use current estimate' }] : [])]}
      accessibilityState={{ disabled }}
      onAccessibilityAction={({ nativeEvent: { actionName } }) => {
        if (actionName === 'increment') adjust(value + step);
        if (actionName === 'decrement') adjust(value - step);
        if (actionName === 'activate' && commitCurrent) adjust(value, true);
      }}
    >
      <GestureDetector gesture={pan}>
        <View style={[styles.area, compact && styles.compactArea, truth && { height: 76 + TRUTH_ROW }]} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 && (
            <>
              {!compact && <View style={[styles.bubble, { backgroundColor: p.ink, left: Math.min(Math.max(x + THUMB / 2 - BUBBLE_W / 2, 0), width - BUBBLE_W) }]} pointerEvents="none">
                <Text style={[styles.bubbleText, { color: p.page }]}>{format(value)}</Text>
              </View>}
              <View style={[styles.track, compact && styles.compactTrack, { backgroundColor: p.drawFill, left: THUMB / 2, right: THUMB / 2 }]} />
              {ticks.map((t) => (
                <View key={t} style={[styles.tick, { left: toX(t) + THUMB / 2 - 1, height: t === 0 ? 18 : 10, top: compact ? (t === 0 ? 13 : 17) : (t === 0 ? 47 : 51), backgroundColor: t === 0 ? p.draw : p.lineStrong }]} />
              ))}
              {truth && (
                <>
                  <View
                    style={[styles.band, { backgroundColor: p.ok, left: toX(Math.max(min, truth.value - truth.band)) + THUMB / 2, width: toX(Math.min(max, truth.value + truth.band)) - toX(Math.max(min, truth.value - truth.band)) }]}
                    pointerEvents="none"
                  />
                  <Rise style={[styles.truthWrap, { left: 0, right: 0 }]}>
                    <View style={[styles.truthLine, { left: toX(truth.value) + THUMB / 2 - 1, backgroundColor: p.ok }]} />
                    <View
                      style={[styles.truthPill, { backgroundColor: p.ok, left: Math.min(Math.max(toX(truth.value) + THUMB / 2 - BUBBLE_W / 2, 0), width - BUBBLE_W) }]}
                      accessible
                      accessibilityLabel={`True value: ${truth.label}`}
                    >
                      <Text style={[styles.bubbleText, { color: p.page }]}>{truth.label}</Text>
                    </View>
                  </Rise>
                </>
              )}
              <View style={[styles.thumb, compact && styles.compactThumb, { left: x, borderColor: compact ? p.select : p.ink, backgroundColor: p.page }]} pointerEvents="none">
                <View style={[styles.thumbDot, { backgroundColor: p.ink }]} />
              </View>
            </>
          )}
        </View>
      </GestureDetector>
      {!compact && <View style={styles.ends}>
        <Text style={[styles.end, { color: p.faint }]}>{formatEnd(min)}</Text>
        <Text style={[styles.caption, { color: p.muted }]}>{label}</Text>
        <Text style={[styles.end, { color: p.faint }]}>{formatEnd(max)}</Text>
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  area: { height: 76, justifyContent: 'flex-start' },
  compactArea: { height: 44 },
  bubble: { position: 'absolute', top: 0, width: BUBBLE_W, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  bubbleText: { fontFamily: font.monoBold, fontSize: 14 },
  track: { position: 'absolute', top: 54, height: 4, borderRadius: 2 },
  compactTrack: { top: 20 },
  tick: { position: 'absolute', width: 2 },
  thumb: { position: 'absolute', top: 41, width: THUMB, height: THUMB, borderRadius: THUMB / 2, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  compactThumb: { top: 7 },
  band: { position: 'absolute', top: 52, height: 8, borderRadius: 4, opacity: 0.45 },
  truthWrap: { position: 'absolute', top: 0, bottom: 0 },
  truthLine: { position: 'absolute', top: 44, height: 40, width: 2 },
  truthPill: { position: 'absolute', top: 82, width: BUBBLE_W, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  thumbDot: { width: 8, height: 8, borderRadius: 4 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  end: { fontFamily: font.mono, fontSize: 12 },
  caption: { fontFamily: font.bodyMedium, fontSize: 14 },
});
