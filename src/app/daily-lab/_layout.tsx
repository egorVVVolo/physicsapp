import { Stack } from 'expo-router';
import { DailyLabSession } from '@/daily/DailyLabSession';
import { useTheme } from '@/theme/ThemeContext';
import { useReducedMotionPref } from '@/ui/motion';

export default function DailyStack() {
  const { palette } = useTheme();
  const reduced = useReducedMotionPref();
  return <DailyLabSession><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.page },
    animation: reduced ? 'none' : 'default' }} /></DailyLabSession>;
}
