import type { Metadata } from 'next';
import { FloatingKingdomClient } from '@/story/FloatingKingdomClient';

export const metadata: Metadata = {
  title: 'The Floating Kingdom | Abhishek S Nair — Story Portfolio',
  description:
    'A cinematic, scroll-driven fantasy journey through seven floating realms showcasing the software engineering work and story of Abhishek S Nair.',
};

export default function StoryPage() {
  return <FloatingKingdomClient />;
}
