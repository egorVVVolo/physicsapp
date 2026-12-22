import { useCallback } from 'react';
import { Redirect, router } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { useDailyLab } from '@/daily/DailyLabSession';
import { ChangeOneThing } from '@/daily/ChangeOneThing';
import { variationFor } from '@/daily/variation';
import { usePracticeEscape } from '@/practice/usePracticeEscape';

export default function ChangeOneThingScreen() {
  const { selection, result } = useDailyLab();
  const back = useCallback(() => router.dismissTo('/daily-lab'), []);
  usePracticeEscape(back);
  if (!selection) return <ActivityIndicator accessibilityLabel="Loading experiment" />;
  const kind = variationFor(selection.lab.id);
  if (!kind || !result) return <Redirect href="/daily-lab" />;
  return <ChangeOneThing kind={kind} back={back} />;
}
