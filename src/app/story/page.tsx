import { Metadata } from 'next';
import { StoryExperience } from '@/story/components/StoryExperience';

export const metadata: Metadata = {
  title: 'Abhishek S Nair | Beyond the Horizon — Story View',
  description:
    'Beyond the Horizon — An interstellar, chapter-driven portfolio of Abhishek S Nair covering full-stack, mobile, real-time systems, and AI engineering.',
  openGraph: {
    title: 'Abhishek S Nair | Beyond the Horizon',
    description:
      'Explore the chapter-driven developer story of Abhishek S Nair.',
    images: ['/profile.webp'],
  },
};

export default function StoryPage() {
  return <StoryExperience />;
}
