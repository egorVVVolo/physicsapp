// Home offers one secondary route into real unfinished work; a short list
// appears only when there is a choice. Merely viewing it never changes a save.
import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { uiIcon } from '@/art/uiIcons';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { Folio, LeafLink, PageTurn, useLeafSize } from '@/ui/Folio';
import type { useResumeWork } from './useResumeWork';

export type Work = ReturnType<typeof useResumeWork>[number];
type Anchor = RefObject<ComponentRef<typeof Pressable> | null>;

const kindLabel: Record<Work['kind'], string> = { lesson: 'Lesson', fresh: 'Practice', mixed: 'Mixed review' };
const resumeLabel: Record<Work['kind'], string> = {
  lesson: 'Resume replay', fresh: 'Continue practice', mixed: 'Resume mixed review',
};

export function goToWork(work: Work) {
  switch (work.kind) {
    case 'lesson':
      router.push({ pathname: '/lesson/[id]', params: { id: work.lessonId, from: 'home', resume: '1' } });
      break;
    case 'fresh':
      router.push({ pathname: '/practice/[mode]', params: { mode: 'fresh', from: 'home', sessionId: work.sessionId } });
      break;
    case 'mixed':
      router.push({ pathname: '/mixed-review', params: { from: 'home', mixId: work.mixId } });
      break;
  }
}

export function ResumeShelf({ works, guide, wide, compact, onOpen, onChoose, anchor }: {
  works: readonly Work[]; guide: ReactNode; wide: boolean; compact: boolean; onOpen: (work: Work) => void; onChoose: () => void; anchor: Anchor;
}) {
  const { palette: p } = useTheme();
  if (!works.length) return guide;
  const one = works.length === 1 ? works[0] : undefined;
  const label = one ? resumeLabel[one.kind] : 'Continue saved work';
  return <View style={s.shelf}>
    <Pressable ref={anchor} testID="home-resume-work" accessibilityRole="button" accessibilityLabel={label}
      accessibilityHint={one ? one.title + '. ' + one.position : undefined}
      onPress={one ? () => onOpen(one) : onChoose}
      style={({ pressed }) => [s.resume, { backgroundColor: pressed ? p.selectBg : p.paper }]}>
      {wide && <Art xml={uiIcon('replay')} width={20} color={p.forceText} />}
      <View style={s.words}>
        <Text style={[s.action, wide && s.wide, { color: p.forceText }]}>{label}</Text>
        {one && !compact && <Text style={[s.detail, { color: p.muted }]}>
          {wide ? one.title + ' · ' : ''}{one.position}
        </Text>}
      </View>
    </Pressable>
    {guide}
  </View>;
}

export function ResumeList({ works, onClose, onOpen, restoreFocus }: {
  works: readonly Work[]; onClose: () => void; onOpen: (work: Work) => void; restoreFocus: boolean;
}) {
  const { short } = useLeafSize();
  const { height, width, fontScale } = useWindowDimensions();
  const perPage = height / Math.max(1, fontScale) < 510 ? 1 : short || width < 400 ? 2 : 3;
  const [offset, setOffset] = useState(0);
  const row = useRef<ComponentRef<typeof Pressable>>(null);
  const pages = Math.ceil(works.length / perPage);
  const page = Math.max(0, Math.min(pages - 1, Math.floor(offset / perPage)));
  useEffect(() => {
    if (Platform.OS !== 'web' || !restoreFocus) return;
    const frame = requestAnimationFrame(() => { if (row.current instanceof HTMLElement) row.current.focus({ preventScroll: true }); });
    return () => cancelAnimationFrame(frame);
  }, [page, restoreFocus]);
  return <Folio title="Saved work" back={onClose} insideTab
    footer={<PageTurn index={page} count={pages} onChange={i => setOffset(i * perPage)} />}>
    <View testID="home-saved-work" style={{ gap: short ? 6 : 12 }}>
      {works.slice(page * perPage, (page + 1) * perPage).map((work, i) =>
        <LeafLink key={work.key} buttonRef={i === 0 ? row : undefined} label={work.title} detail={work.title.toLowerCase() === kindLabel[work.kind].toLowerCase()
            ? work.position : `${kindLabel[work.kind]} · ${work.position}`}
          onPress={() => onOpen(work)} />)}
    </View>
  </Folio>;
}

const s = StyleSheet.create({
  // Keep the longer words intact when the guide and a saved draft compete
  // for width. Let the guide fall below, not the next syllable of Continue.
  shelf: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4, justifyContent: 'center' },
  resume: { flexBasis: 178, flexGrow: 1, flexShrink: 1, minWidth: 0, minHeight: touch, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 10, borderRadius: radius.m },
  words: { flexShrink: 1, minWidth: 0 },
  action: { textAlign: 'center', fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  wide: { fontSize: 19, lineHeight: 25 },
  detail: { fontFamily: font.body, fontSize: 17, lineHeight: 22 },
});
