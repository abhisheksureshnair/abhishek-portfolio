'use client';

import React, { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function ExperienceRedirectFallback() {
  return (
    <div className="min-h-screen bg-[#050810] text-[#E7ECF4] flex items-center justify-center p-6 font-mono">
      <div className="text-center space-y-2">
        <p className="text-sm text-[#94A3B8]">Redirecting...</p>
      </div>
    </div>
  );
}

function ExperienceRedirectInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const view = searchParams?.get('view') || searchParams?.get('mode');
    if (view === 'world') {
      router.replace('/world');
    } else {
      router.replace('/');
    }
  }, [router, searchParams]);

  return <ExperienceRedirectFallback />;
}

export default function ExperiencePage() {
  return (
    <Suspense fallback={<ExperienceRedirectFallback />}>
      <ExperienceRedirectInner />
    </Suspense>
  );
}
