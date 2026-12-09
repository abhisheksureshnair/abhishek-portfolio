'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { WorldLoadingFallback } from '@/world/loading/WorldLoadingScreen';

const WorldScene = dynamic(
  () => import('@/world/WorldScene').then((m) => m.WorldScene),
  {
    ssr: false,
    loading: () => <WorldLoadingFallback />,
  }
);

export const WorldPageClient: React.FC = () => {
  return <WorldScene />;
};
