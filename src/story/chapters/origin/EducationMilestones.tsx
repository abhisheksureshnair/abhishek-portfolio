'use client';

import React from 'react';
import { EDUCATION_DATA, PERSONAL_INFO } from '@/data/portfolioData';

interface MilestoneEntry {
  step: string;
  label: string;
  title: string;
  organization: string;
  period: string;
  status: string;
  detail: string;
}

export const EducationMilestones: React.FC = () => {
  const bsc = EDUCATION_DATA.find((e) => e.id === 'bsc-mannam');
  const mca = EDUCATION_DATA.find((e) => e.id === 'mca-manipal');

  const milestones: MilestoneEntry[] = [
    {
      step: '01',
      label: 'Computer Science Foundations',
      title: bsc?.degree ?? 'Bachelor of Science (BSc) in Computer Science',
      organization: bsc?.institution ?? 'Mannam Memorial NSS College',
      period: bsc?.period ?? '2020 – 2023',
      status: bsc?.status ?? 'Graduated',
      detail:
        bsc?.focus ??
        'Computer Science, Data Structures & Algorithms, DBMS',
    },
    {
      step: '02',
      label: 'Advanced Computing & Application Development',
      title: mca?.degree ?? 'Master of Computer Applications (MCA)',
      organization: mca?.institution ?? 'Manipal University Jaipur',
      period: mca?.period ?? '2024 – 2026',
      status: 'Completed in 2026',
      detail:
        mca?.focus ??
        'Artificial Intelligence, Deep Learning, Distributed Computing',
    },
    {
      step: '03',
      label: 'Professional Development Journey',
      title: PERSONAL_INFO.experienceStatement,
      organization: 'Full Stack • Mobile • Real-Time • AI Systems',
      period: '2023 – 2026',
      status: 'Software Engineering',
      detail:
        'Transitioned from core computer science fundamentals into shipping production web, mobile, desktop, and AI-assisted applications.',
    },
  ];

  return (
    <div className="pt-4">
      <p className="story-mono text-[10px] uppercase tracking-[0.22em] text-[#6499C9] mb-5">
        MISSION LOG — EDUCATIONAL FOUNDATION
      </p>

      <ol className="relative border-l border-[#E7ECF4]/15 pl-6 space-y-7">
        {milestones.map((item) => (
          <li key={item.step} className="relative">
            {/* Orbital node indicator */}
            <span
              aria-hidden="true"
              className="absolute -left-[29px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#050810] border border-[#C69C63]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <span className="story-mono text-[10px] uppercase tracking-[0.18em] text-[#C69C63]">
                {item.step} — {item.label}
              </span>
              <span className="story-mono text-[10px] uppercase tracking-[0.14em] text-[#6499C9]">
                {item.period} • {item.status}
              </span>
            </div>

            <h4 className="story-heading text-base sm:text-lg font-semibold text-[#E7ECF4]">
              {item.title}
            </h4>
            <p className="text-xs sm:text-sm text-[#E7ECF4]/80 mt-0.5">
              {item.organization}
            </p>
            <p className="text-xs sm:text-sm text-[#94A3B8] mt-1.5 leading-relaxed">
              {item.detail}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
};
