import type { ComponentRef, Ref } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type GestureResponderEvent, type ViewProps } from 'react-native';
import { uiIcon } from '@/art/uiIcons';
import { CONTENT_MAX } from '@/lesson/Frame';
import { useTheme } from '@/theme/ThemeContext';
import { font, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { RadioGroup } from '@/ui/RadioGroup';
import { activateFromSpace } from '@/ui/radio-space';
import { MIXED_RAIL_HEIGHT } from './mixed-question-fit';

export type MixedPart = 'case' | 'question';

type Page = { index: number; count: number; onChange: (index: number, event?: GestureResponderEvent) => void };

type Props = {
  part: MixedPart;
  onPart: (next: MixedPart, event?: GestureResponderEvent) => void;
  reviewed: boolean;
  /** The other section, so its focus target stays available on either page. */
  buttonRef?: Ref<ComponentRef<typeof Pressable>>;
  page?: Page;
};

/** Only shown when the actual case and question will not share a page. */
export function MixedPartRail({ part, onPart, reviewed, buttonRef, page }: Props) {
  const { palette: p } = useTheme();
  const sections = [
    { id: 'case', title: 'Case', name: 'Case readings' },
    { id: 'question', title: reviewed ? 'Result' : 'Question', name: reviewed ? 'Feedback' : 'Question' },
  ] as const;
  if (page && page.count > 1) {
    const destination = sections[part === 'question' ? 0 : 1];
    const title = destination.id === 'question' && !reviewed ? 'Task' : destination.title;
    return (
      <View testID="mixed-part-rail" style={styles.rail}>
        <Pressable ref={buttonRef} testID={`mixed-part-${destination.id}`} accessibilityRole="button"
          accessibilityLabel={destination.name} onPress={event => onPart(destination.id, event)}
          style={({ pressed }) => [styles.switch, pressed && { backgroundColor: p.pillBg }]}>
          <Text style={[styles.label, { color: p.forceText }]}>{title}</Text>
        </Pressable>
        <View style={styles.pages}>
          <PagingArrow forward={false} page={page} />
          <Text testID="mixed-part-count" role="status" accessibilityLiveRegion="polite" aria-atomic
            accessibilityLabel={`Part ${page.index + 1} of ${page.count}`}
            style={[styles.label, styles.count, { color: p.muted }]}>{`${page.index + 1} / ${page.count}`}</Text>
          <PagingArrow forward page={page} />
        </View>
      </View>
    );
  }
  return (
    <RadioGroup testID="mixed-part-rail" accessibilityLabel="Mixed review sections"
      style={styles.rail}>
      {sections.map(section => {
        const selected = section.id === part;
        const select = (event?: GestureResponderEvent) => { if (!selected) onPart(section.id, event); };
        const web: ViewProps | undefined = Platform.OS === 'web' ? {
          'aria-checked': selected,
          onKeyDown: event => activateFromSpace(event, false, () => select()),
        } : undefined;
        return <Pressable {...web} key={section.id} ref={selected ? undefined : buttonRef}
          testID={`mixed-part-${section.id}`} accessibilityRole="radio" accessibilityLabel={section.name}
          accessibilityState={{ checked: selected }} onPress={select}
          style={({ pressed }) => [styles.tab, {
            borderBottomColor: selected ? p.select : 'transparent',
            backgroundColor: pressed ? p.pillBg : p.page,
          }]}>
          <Text style={[styles.label, { color: selected ? p.ink : p.muted }]}>{section.title}</Text>
        </Pressable>;
      })}
    </RadioGroup>
  );
}

function PagingArrow({ forward, page }: { forward: boolean; page: Page }) {
  const { palette: p } = useTheme();
  const next = page.index + (forward ? 1 : -1);
  const disabled = next < 0 || next >= page.count;
  return (
    <Pressable testID={forward ? 'mixed-part-next' : 'mixed-part-prev'} accessibilityRole="button"
      accessibilityLabel={forward ? 'Next part' : 'Previous part'} disabled={disabled}
      accessibilityState={{ disabled }} onPress={event => page.onChange(next, event)}
      style={({ pressed }) => [styles.arrow, pressed && { backgroundColor: p.pillBg }]}>
      <Art xml={uiIcon(forward ? 'forward' : 'back')} width={18} color={disabled ? p.faint : p.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rail: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', flexDirection: 'row',
    paddingHorizontal: 16, gap: 8 },
  tab: { flex: 1, minWidth: 0, minHeight: MIXED_RAIL_HEIGHT, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 4, paddingVertical: 2, borderBottomWidth: 2 },
  label: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22, textAlign: 'center' },
  switch: { minHeight: MIXED_RAIL_HEIGHT, minWidth: 0, flex: 1, justifyContent: 'center', alignItems: 'flex-start' },
  pages: { flexDirection: 'row', alignItems: 'center' },
  count: { minWidth: 42, fontVariant: ['tabular-nums'] },
  arrow: { width: touch, height: MIXED_RAIL_HEIGHT, alignItems: 'center', justifyContent: 'center' },
});
