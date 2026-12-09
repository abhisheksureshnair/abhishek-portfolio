import { Metadata } from 'next';
import { StoryPageClient } from '@/components/experience/StoryPageClient';

export const metadata: Metadata = {
  title: 'Abhishek S Nair | Developer Story & Journey',
  description:
    'Explore the interactive scrollytelling journey of Abhishek S Nair — full-stack engineering, mobile systems, and AI applications.',
  openGraph: {
    title: 'Abhishek S Nair | Developer Story & Journey',
    description:
      'Explore the interactive scrollytelling journey of Abhishek S Nair.',
    images: ['/profile.webp'],
  },
};

export default function StoryPage() {
  return <StoryPageClient />;
}
