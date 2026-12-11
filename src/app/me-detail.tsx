// Compatibility URL. Result views now live in Me rather than pushing a second profile.
import { useEffect } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { course } from '@/content/course';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';

export default function MeDetail() {
  const { level, section } = useLocalSearchParams<{ level?: string; section?: string }>();
  const { palette: p } = useTheme();
  const { loaded } = useCourseState();
  useEffect(() => {
    if (!loaded) return;
    if (section === 'activity' || section === 'week') router.replace({ pathname: '/me', params: { mode: 'week' } });
    else if (section === 'revisit') router.replace({ pathname: '/me', params: { mode: 'revisit' } });
    else if (typeof level === 'string' && course.levels.some(l => l.id === level)) {
      router.replace({ pathname: '/me', params: { level, mode: section === 'lessons' ? 'all' : 'summary' } });
    } else router.replace('/me');
  }, [level, loaded, section]);
  return <View style={{ flex: 1, backgroundColor: p.page }} />;
}
