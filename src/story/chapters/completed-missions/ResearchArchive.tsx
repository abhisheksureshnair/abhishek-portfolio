'use client';

import React from 'react';
import { ResearchProjectId } from '@/story/config/researchProjectPresets';
import { ResearchNarrative } from '@/story/chapters/completed-missions/ResearchNarrative';
import { ProjectNavigation } from '@/story/chapters/completed-missions/ProjectNavigation';
import { ProjectDetails } from '@/story/chapters/completed-missions/ProjectDetails';

interface ResearchArchiveProps {
  selectedProjectId: ResearchProjectId | null;
  onSelectProject: (id: ResearchProjectId | null) => void;
  onContinueJourney: () => void;
}

export const ResearchArchive: React.FC<ResearchArchiveProps> = ({
  selectedProjectId,
  onSelectProject,
  onContinueJourney,
}) => {
  return (
    <div
      data-interactive-ui="true"
      data-protected-region="true"
      className="space-y-5 bg-[#050810]/74 sm:bg-[#050810]/60 p-4 sm:p-6 rounded-xl border border-[#E7ECF4]/10"
    >
      <ResearchNarrative />
      <ProjectNavigation
        selectedProjectId={selectedProjectId}
        onSelectProject={onSelectProject}
        onContinueJourney={onContinueJourney}
      />
      <ProjectDetails selectedProjectId={selectedProjectId} />
    </div>
  );
};
