'use client';

import React, { useState } from 'react';
import { ENGINEERING_MISSIONS } from '@/story/config/engineeringMissions';
import { EngineeringMission } from '@/story/chapters/mission-control/EngineeringMission';

interface MissionArchiveProps {
  onExploreCompletedMissions: () => void;
}

export const MissionArchive: React.FC<MissionArchiveProps> = ({
  onExploreCompletedMissions,
}) => {
  const [selectedId, setSelectedId] = useState<string>(
    ENGINEERING_MISSIONS[0].id
  );

  const activeMission =
    ENGINEERING_MISSIONS.find((m) => m.id === selectedId) ??
    ENGINEERING_MISSIONS[0];

  return (
    <div className="pt-2">
      <div className="flex items-center justify-between gap-2 mb-3">
        <p className="story-mono text-[10px] uppercase tracking-[0.22em] text-[#6499C9]">
          ENGINEERING RECORDS — MISSION ARCHIVE
        </p>
      </div>

      {/* Accessible Mission Selector */}
      <div
        role="tablist"
        aria-label="Engineering mission archive"
        className="grid grid-cols-2 sm:grid-cols-4 gap-2"
      >
        {ENGINEERING_MISSIONS.map((mission) => {
          const isSelected = mission.id === activeMission.id;
          return (
            <button
              key={mission.id}
              id={`mission-tab-${mission.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`mission-panel-${mission.id}`}
              onClick={() => setSelectedId(mission.id)}
              className={`text-left px-3 py-2.5 rounded border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63] ${
                isSelected
                  ? 'bg-[#142238]/85 border-[#C69C63]/55 text-[#E7ECF4]'
                  : 'bg-[#0B101B]/80 border-[#E7ECF4]/12 text-[#94A3B8] hover:text-[#E7ECF4] hover:border-[#6499C9]/40'
              }`}
            >
              <span className="block story-mono text-[10px] text-[#C69C63]">
                {mission.code}
              </span>
              <span className="block text-xs font-medium mt-0.5 truncate">
                {mission.shortTitle}
              </span>
            </button>
          );
        })}
      </div>

      <EngineeringMission
        mission={activeMission}
        onExploreCompletedMissions={onExploreCompletedMissions}
      />
    </div>
  );
};
