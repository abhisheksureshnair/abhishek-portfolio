'use client';

import React from 'react';
import Link from 'next/link';
import { Compass, Sparkles, ArrowRight } from 'lucide-react';
import { SmoothScroll } from '@/components/SmoothScroll';
import { useExperienceTransition } from '@/components/ExperienceTransition';
import { ExperienceModeProvider } from './ExperienceModeContext';
import { ExperienceSoundProvider } from './ExperienceSound';
import { ExperienceNavbar } from './ExperienceNavbar';
import { ExperienceScrollyCanvas } from './ExperienceScrollyCanvas';
import { ExperienceOverlay } from './ExperienceOverlay';
import { ExperienceProjects } from './ExperienceProjects';
import { ExperienceTelemetrySlider } from './ExperienceTelemetrySlider';
import { ExperienceTerminal } from './ExperienceTerminal';
import { ExperienceCapabilities } from './ExperienceCapabilities';
import { ExperienceTimeline } from './ExperienceTimeline';
import { ExperienceContact } from './ExperienceContact';
import { ExperienceFooter } from './ExperienceFooter';

export const CinematicExperience: React.FC = () => {
  const { navigateWithTransition } = useExperienceTransition();

  return (
    <ExperienceModeProvider>
      <ExperienceSoundProvider>
        {/* CINEMATIC SCROLLYTELLING STORY EXPERIENCE */}
        <SmoothScroll>
          <div className="relative min-h-screen bg-[#050505] text-[#f5f5f5] selection:bg-amber-500 selection:text-black">
            {/* Navigation Header */}
            <ExperienceNavbar />

            {/* 3D Scrollytelling Canvas Universe (2D Canvas, zero WebGL) */}
            <ExperienceScrollyCanvas>
              <ExperienceOverlay />
            </ExperienceScrollyCanvas>

            {/* Verified Productions: Professional vs Personal */}
            <ExperienceProjects />

            {/* Signature Telemetry Comparison Slider */}
            <ExperienceTelemetrySlider />

            {/* Signature Interactive Developer Terminal */}
            <ExperienceTerminal />

            {/* Engineering Capabilities Matrix */}
            <ExperienceCapabilities />

            {/* Verified Experience Timeline & Education */}
            <ExperienceTimeline />

            {/* Contact Abhishek */}
            <ExperienceContact />

            {/* End-of-Story Cinematic Call-to-Action */}
            <section
              aria-label="Enter 3D Developer Universe"
              className="relative z-20 border-t border-white/10 bg-[#040507] px-6 py-24 sm:px-12 md:px-20 lg:px-28 overflow-hidden"
            >
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.12)_0%,rgba(4,5,7,0.95)_70%)]" />
              <div className="relative mx-auto max-w-4xl rounded-3xl border border-cyan-500/25 bg-gradient-to-br from-zinc-950/90 via-[#070b14] to-indigo-950/40 p-8 sm:p-14 text-center shadow-[0_0_60px_rgba(6,182,212,0.12)] backdrop-blur-xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-4 py-1.5 text-[11px] font-mono uppercase tracking-widest text-cyan-300 mb-6">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Next Chapter // Interactive 3D Universe</span>
                </div>

                <h2 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight text-white leading-tight mb-8">
                  You&apos;ve explored my journey.{' '}
                  <span className="bg-gradient-to-r from-cyan-300 via-indigo-300 to-amber-300 bg-clip-text text-transparent">
                    Now step inside my universe.
                  </span>
                </h2>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <Link
                    href="/world"
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        navigateWithTransition('/world', 'world-enter');
                      }
                    }}
                    className="group inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-cyan-500 via-indigo-500 to-blue-600 px-8 py-4 font-mono text-sm sm:text-base font-bold uppercase tracking-wider text-white shadow-[0_0_35px_rgba(6,182,212,0.4)] transition-all duration-300 hover:scale-105 active:scale-95"
                  >
                    <Compass className="h-5 w-5 text-white transition-transform duration-500 group-hover:rotate-90" />
                    <span>Enter My 3D World</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                  </Link>
                </div>
              </div>
            </section>

            {/* Story Footer */}
            <ExperienceFooter />
          </div>
        </SmoothScroll>
      </ExperienceSoundProvider>
    </ExperienceModeProvider>
  );
};
