'use client';

import React from 'react';
import {
  RESEARCH_PROJECTS,
  ResearchProjectId,
} from '@/story/config/researchProjectPresets';
import { ProjectArchitecture } from '@/story/chapters/completed-missions/ProjectArchitecture';
import { ProjectMediaGallery } from '@/story/chapters/completed-missions/ProjectMediaGallery';
import { ProjectEvidenceLinks } from '@/story/chapters/completed-missions/ProjectEvidenceLinks';

interface ProjectDetailsProps {
  selectedProjectId: ResearchProjectId | null;
}

export const ProjectDetails: React.FC<ProjectDetailsProps> = ({
  selectedProjectId,
}) => {
  const project =
    RESEARCH_PROJECTS.find((p) => p.id === selectedProjectId) ??
    RESEARCH_PROJECTS[0];

  const isPersonal = project.classification === 'Independent Personal Build';

  return (
    <div
      role="tabpanel"
      aria-labelledby={`research-tab-${project.id}`}
      className="border-t border-[#E7ECF4]/12 pt-4 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="story-mono text-[10px] uppercase tracking-[0.2em] text-[#C69C63]">
            SELECTED MISSION — {project.code} • {project.moduleCode}
          </p>
          <h3 className="story-heading text-xl sm:text-2xl font-bold text-[#E7ECF4] mt-1">
            {project.title}
          </h3>
          <p className="text-xs text-[#6499C9] mt-0.5">{project.subtitle}</p>
        </div>

        <span
          className={`story-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1 rounded border ${
            isPersonal
              ? 'text-[#C69C63] border-[#C69C63]/35 bg-[#C69C63]/10'
              : 'text-[#6499C9] border-[#6499C9]/35 bg-[#6499C9]/10'
          }`}
        >
          {project.classification}
        </span>
      </div>

      <p className="text-sm text-[#94A3B8] leading-relaxed">
        {project.description}
      </p>

      {project.migrationNote && (
        <p className="text-xs text-[#C69C63] border-l-2 border-[#C69C63]/55 pl-3 leading-relaxed">
          {project.migrationNote}
        </p>
      )}

      <div>
        <p className="story-mono text-[10px] uppercase tracking-[0.18em] text-[#94A3B8] mb-2">
          TECHNOLOGIES &amp; ROLE — {project.role}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {project.technologies.map((tech) => (
            <span
              key={tech}
              className="story-mono text-[11px] text-[#E7ECF4] bg-[#0B101B] border border-[#E7ECF4]/14 px-2.5 py-1 rounded"
            >
              {tech}
            </span>
          ))}
        </div>
      </div>

      <ProjectArchitecture nodes={project.architectureFlow} />

      <ProjectMediaGallery
        projectTitle={project.title}
        highlights={project.highlights}
      />

      {project.solutions.length > 0 && (
        <div className="space-y-1.5">
          <p className="story-mono text-[10px] uppercase tracking-[0.18em] text-[#94A3B8]">
            KEY ENGINEERING SOLUTIONS
          </p>
          <ul className="space-y-1">
            {project.solutions.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-xs text-[#94A3B8] leading-relaxed"
              >
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#6499C9] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ProjectEvidenceLinks
        links={project.links}
        confidentialNotice={project.confidentialNotice}
      />
    </div>
  );
};
