import { useEffect } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { useTutorAttempt } from '@/tutor/AttemptContext';
import { TutorPreview } from '@/tutor/TutorPreview';

export default function TutorAttemptRoute() {
  const router = useRouter();
  const state = useTutorAttempt();
  const clear = state?.setAttempt;
  useEffect(() => () => clear?.(null), [clear]);

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/tutor');
  }

  if (!state?.attempt) return <Redirect href="/tutor" />;
  return <TutorPreview attempt={state.attempt} onClose={back} />;
}
