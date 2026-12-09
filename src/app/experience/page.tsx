'use client';

import React, { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { StoryLoadingScreen } from '@/components/experience/StoryPageClient';

function ExperienceRedirectInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const view = searchParams?.get('view') || searchParams?.get('mode');
    if (view === 'world') {
      router.replace('/world');
    } else {
      router.replace('/story');
    }
  }, [router, searchParams]);

  return <StoryLoadingScreen />;
}

export default function ExperiencePage() {
  return (
    <Suspense fallback={<StoryLoadingScreen />}>
      <ExperienceRedirectInner />
    </Suspense>
  );
}
