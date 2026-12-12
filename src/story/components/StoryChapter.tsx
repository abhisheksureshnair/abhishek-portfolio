'use client';

import React, { useEffect, useRef, useState } from 'react';
import { StoryChapterMeta } from '@/story/types/story.types';

interface StoryChapterProps {
  chapter: StoryChapterMeta;
  immediateVisible?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const StoryChapter: React.FC<StoryChapterProps> = ({
  chapter,
  immediateVisible = false,
  className = '',
  children,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [isVisible, setIsVisible] = useState(immediateVisible);

  useEffect(() => {
    if (immediateVisible) return;

    const node = sectionRef.current;
    if (!node || typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      {
        rootMargin: '0px 0px -10% 0px',
        threshold: 0.08,
      }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, [immediateVisible]);

  const visible = immediateVisible || isVisible;

  return (
    <section
      ref={sectionRef}
      id={`chapter-${chapter.id}`}
      data-chapter-id={chapter.id}
      data-chapter-index={chapter.index}
      aria-labelledby={`chapter-heading-${chapter.id}`}
      className={`relative min-h-screen w-full flex flex-col justify-center py-20 sm:py-24 lg:py-28 px-4 sm:px-8 lg:px-12 xl:px-16 scroll-mt-16 ${className}`}
    >
      <div
        className="story-reveal max-w-[1600px] w-full mx-auto"
        data-visible={visible ? 'true' : 'false'}
      >
        {children}
      </div>
    </section>
  );
};
