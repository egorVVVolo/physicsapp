import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { course } from '@/content/course';
import { LevelSection } from '@/me/LevelSection';
import { StreakWidget } from '@/me/StreakWidget';
import { WorthALook } from '@/me/WorthALook';
import { bankOf } from '@/practice/bank';
import { focusTopics } from '@/practice/focus';
import { dayKey } from '@/session/streak';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Folio, LeafLink } from '@/ui/Folio';

export default function MeDetail() {
  const { level: id, section, skill } = useLocalSearchParams<{ level?: string; section?: string; skill?: string }>();
  const { palette: p } = useTheme();
  const state = useCourseState(),
    today = dayKey(new Date());
  const back = () => (router.canGoBack() ? router.back() : router.replace('/me'));
  // Static web exports do not include URL search params. Wait for the same
  // profile load on client and server before choosing a destination heading.
  if (!state.loaded)
    return (
      <Folio title="Me" back={back}>
        {null}
      </Folio>
    );
  const level = course.levels.find((l) => l.id === id);
  if (section === 'activity') {
    const topics = focusTopics(state.memory, bankOf(state.finished), today);
    return (
      <Folio title="Your activity" back={back}>
        {state.loaded && (
          <>
            <StreakWidget streak={state.streak} today={today} />
            {topics.length > 0 && (
              <LeafLink
                label="Worth a look"
                detail={topics[0].reason}
                onPress={() => router.push({ pathname: '/me-detail', params: { section: 'revisit' } })}
              />
            )}
          </>
        )}
      </Folio>
    );
  }
  if (section === 'week')
    return (
      <Folio title="Your week" back={back}>
        {state.loaded && <StreakWidget streak={state.streak} today={today} />}
      </Folio>
    );
  if (section === 'revisit') {
    const topics = focusTopics(state.memory, bankOf(state.finished), today);
    return (
      <Folio title="Worth a look" back={back}>
        {state.loaded &&
          (topics.length ? (
            <WorthALook topics={topics} />
          ) : (
            <Text style={{ fontFamily: font.body, fontSize: 17, lineHeight: 24, color: p.muted }}>
              Nothing needs another look yet.
            </Text>
          ))}
      </Folio>
    );
  }
  const part = section === 'skills' || section === 'record' || section === 'lessons' ? section : 'focus';
  const heading =
    part === 'focus' ? 'Your next move' : part === 'skills' ? 'Skill checks' : part === 'record' ? 'Your answer record' : 'Lessons';
  return (
    <Folio title={heading} back={back}>
      {state.loaded &&
        (level ? (
          <LevelSection
            key={`${level.id}/${part}/${skill ?? ''}`}
            state={state}
            today={today}
            section={part}
            levelId={level.id}
            selected={skill}
          />
        ) : (
          <Text style={{ fontFamily: font.body, fontSize: 17, lineHeight: 24, color: p.muted }}>
            Choose a level on Me to see its skills.
          </Text>
        ))}
    </Folio>
  );
}
