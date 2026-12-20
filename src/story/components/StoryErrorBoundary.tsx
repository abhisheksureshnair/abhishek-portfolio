'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { KINGDOM_CHAPTERS } from '../config/kingdomConfig';

interface State {
  hasError: boolean;
}

export class StoryErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error): void {
    console.error('Floating Kingdom render error:', error);
  }

  public render(): React.ReactNode {
    if (this.state.hasError) {
      return <StoryStaticFallback reason="The 3D scene could not be initialized on this device." />;
    }
    return this.props.children;
  }
}

export const StoryStaticFallback: React.FC<{ reason?: string }> = ({ reason }) => {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#1e3a5f] via-[#4f7ba3] to-[#e6c396] text-[#1c1a16] px-6 py-12">
      <div className="max-w-3xl mx-auto space-y-10">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/80 hover:bg-white text-[#1c1a16] text-xs font-mono tracking-wider uppercase transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Portfolio
          </Link>
          <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-white/90">
            The Floating Kingdom
          </span>
        </div>

        <header className="space-y-3 text-white drop-shadow-sm">
          <p className="text-xs font-mono uppercase tracking-[0.26em] text-[#ffe9be]">
            Story Edition
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">Abhishek S Nair</h1>
          <p className="text-lg text-white/90">
            Software Developer · React • React Native • Flutter • Full Stack
          </p>
          {reason && (
            <p className="text-xs font-mono text-white/80 pt-2">{reason}</p>
          )}
        </header>

        <ol className="space-y-4">
          {KINGDOM_CHAPTERS.map((ch) => (
            <li
              key={ch.id}
              className="rounded-2xl bg-[#fbf6ec]/92 backdrop-blur-md border border-white/60 p-6 shadow-lg"
            >
              <div className="flex items-baseline gap-3 mb-1.5">
                <span className="text-xs font-mono font-bold text-[#9c6f2d]">{ch.code}</span>
                <h2 className="text-xl font-semibold text-[#1f1c16]">{ch.title}</h2>
              </div>
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#6d6251] mb-2">
                {ch.subtitle}
              </p>
              <p className="text-sm leading-relaxed text-[#3b352c]">{ch.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
};
