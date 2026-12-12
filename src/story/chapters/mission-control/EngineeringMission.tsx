'use client';

import React from 'react';
import { ArrowDownRight, Layers } from 'lucide-react';
import { EngineeringMissionItem } from '@/story/config/engineeringMissions';

interface EngineeringMissionProps {
  mission: EngineeringMissionItem;
  onExploreCompletedMissions: () => void;
}

export const EngineeringMission: React.FC<EngineeringMissionProps> = ({
  mission,
  onExploreCompletedMissions,
}) => {
  return (
    <div
      role="tabpanel"
      id={`mission-panel-${mission.id}`}
      aria-labelledby={`mission-tab-${mission.id}`}
      className="pt-4 space-y-5"
    >
      <div>
        <p className="story-mono text-[10px] uppercase tracking-[0.2em] text-[#C69C63]">
          ENGINEERING RECORD {mission.code}
        </p>
        <h4 className="story-heading text-lg sm:text-xl font-semibold text-[#E7ECF4] mt-1">
          {mission.title}
        </h4>
        <p className="text-sm text-[#94A3B8] mt-1.5 leading-relaxed">
          {mission.summary}
        </p>
      </div>

      {/* Verified Responsibilities */}
      <div>
        <p className="story-mono text-[10px] uppercase tracking-[0.18em] text-[#6499C9] mb-2.5">
          Key Responsibilities &amp; Contributions
        </p>
        <ul className="space-y-2">
          {mission.responsibilities.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2.5 text-xs sm:text-sm text-[#E7ECF4]/90 leading-relaxed"
            >
              <span
                className="mt-2 w-1.5 h-1.5 rounded-full bg-[#C69C63] shrink-0"
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Technologies */}
      <div className="flex flex-wrap gap-1.5">
        {mission.technologies.map((tech) => (
          <span
            key={tech}
            className="story-mono text-[11px] text-[#E7ECF4] bg-[#0B101B]/90 border border-[#E7ECF4]/14 px-2.5 py-1 rounded"
          >
            {tech}
          </span>
        ))}
      </div>

      {/* Associated Production Applications */}
      {mission.relatedProjects.length > 0 && (
        <div className="pt-3 border-t border-[#E7ECF4]/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 story-mono text-[10px] uppercase tracking-[0.18em] text-[#94A3B8]">
              <Layers className="w-3.5 h-3.5 text-[#6499C9]" />
              <span>Associated Applications</span>
            </span>

            <button
              type="button"
              onClick={onExploreCompletedMissions}
              className="inline-flex items-center gap-1 story-mono text-[10px] uppercase tracking-[0.16em] text-[#C69C63] hover:text-[#E7ECF4] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63] rounded px-1"
            >
              <span>Explore Completed Missions</span>
              <ArrowDownRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {mission.relatedProjects.map((proj) => (
              <div
                key={proj.id}
                className="bg-[#0B101B]/80 border border-[#E7ECF4]/10 rounded px-3 py-2"
              >
                <p className="text-xs font-medium text-[#E7ECF4]">{proj.title}</p>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">{proj.context}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
