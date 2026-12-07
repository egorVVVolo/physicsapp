import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Folio } from '@/ui/Folio';
import { uiIcon, type UiIconName } from '@/art/uiIcons';

import { LevelSheet } from '@/practice/LevelSheet';
import { mistakeItems } from '@/practice/memory';
import { mockSetPlan, mockSetRow, practiceLessonIds } from '@/practice/mock-set';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Art } from '@/ui/Art';

import { bankOf } from '@/practice/bank';

export default function RevisionLibrary() {
  const { palette: p } = useTheme();
  const s = useCourseState();
  const [levels, setLevels] = useState(false);
  const bank = bankOf(practiceLessonIds(s.finished));
  const wrong = mistakeItems(s.memory, bank, 99).length;
  const mockDone = practiceLessonIds(s.registeredFinished);
  const mock = mockSetRow(s.finished.size, mockSetPlan(mockDone, bankOf(mockDone).length));
  const anyDone = s.finished.size > 0;
  return (
    <View style={{ flex: 1 }}>
      <Folio title="Practice library" back={() => (router.canGoBack() ? router.back() : router.replace('/revise'))}>
        {s.loaded && (
          <View style={[styles.rows, { borderColor: p.line }]}>
            <Row
              icon="practice"
              label="Practise a level"
              sub={anyDone ? 'Pick a topic' : 'After your first lesson'}
              onPress={anyDone ? () => setLevels(true) : undefined}
            />
            <Row
              icon="why"
              label="Your mistakes"
              sub={wrong > 0 ? `${wrong} to fix` : 'Nothing to fix'}
              to={wrong > 0 ? '/practice/mistakes' : undefined}
            />
            <Row icon="progress" label="Mock set" sub={mock.text} to={mock.open ? '/practice/mock' : undefined} last />
          </View>
        )}
      </Folio>
      {levels && <LevelSheet finished={s.finished} onClose={() => setLevels(false)} />}
    </View>
  );
}
/** One way in. A row that is not open yet is grey, has no arrow and says why. */
function Row({
  icon,
  label,
  sub,
  to,
  onPress,
  last = false,
}: {
  icon: UiIconName;
  label: string;
  sub: string;
  to?: Href;
  onPress?: () => void;
  last?: boolean;
}) {
  const { palette: p } = useTheme();
  const open = !!to || !!onPress;
  return (
    <Pressable
      accessibilityRole={open ? 'button' : 'text'}
      accessibilityLabel={`${label}. ${sub}`}
      disabled={!open}
      onPress={() => (onPress ? onPress() : to && router.push(to))}
      style={({ pressed }) => [
        styles.row,
        !last && { borderBottomWidth: 1, borderBottomColor: p.line },
        { opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Art xml={uiIcon(icon)} width={24} color={open ? p.ink : p.muted} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.rowLabel, { color: open ? p.ink : p.muted }]}>{label}</Text>
        <Text style={[styles.rowSub, { color: p.muted }]}>{sub}</Text>
      </View>
      {open ? <Art xml={uiIcon('forward')} width={20} color={p.muted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rows: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 12 },
  rowLabel: { fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 22 },
  rowSub: { fontFamily: font.body, fontSize: 14, lineHeight: 18 },
});
