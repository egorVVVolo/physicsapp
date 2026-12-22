import { useCallback } from 'react';
import { router } from 'expo-router';
import { DailyLabView } from '@/daily/DailyLabView';
import { useDailyLab } from '@/daily/DailyLabSession';
import { variationFor } from '@/daily/variation';
import { usePracticeEscape } from '@/practice/usePracticeEscape';

export default function DailyLabScreen() {
  const { selection, picked, result, saving, choose, submit } = useDailyLab();
  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);
  usePracticeEscape(close);
  return <DailyLabView lab={selection?.lab} picked={picked} result={result} saving={saving}
    onPick={choose} onCheck={submit} onClose={close}
    onVary={result && variationFor(selection?.lab.id) ? () => router.push('/daily-lab/change') : undefined} />;
}
