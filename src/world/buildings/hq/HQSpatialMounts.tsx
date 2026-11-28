'use client';

export type HQSpatialSlotId = 'identity' | 'projects' | 'journey' | 'tech_lab';

export interface HQExhibitionZone {
  id: HQSpatialSlotId;
  label: string;
  subtitle: string;
  position: [number, number, number];
  focusTarget: [number, number, number];
  accentColor: string;
}

/**
 * Phase 3.5 — Four Interactive Exhibition Zones inside Developer HQ Museum
 * Arranged around the central arrival dais [0, 0.28, 3.8] with clear walking routes.
 */
export const HQ_SPATIAL_PANEL_SLOTS: HQExhibitionZone[] = [
  {
    id: 'identity',
    label: 'Identity',
    subtitle: 'Abhishek S Nair — Software Developer',
    position: [0, 0.22, -0.45],
    focusTarget: [0, 2.05, -0.45],
    accentColor: '#38bdf8',
  },
  {
    id: 'projects',
    label: 'Projects',
    subtitle: 'FlowSync • Echo Desktop AI • VTS',
    position: [-5.6, 0.22, 3.8],
    focusTarget: [-5.6, 1.55, 3.8],
    accentColor: '#38bdf8',
  },
  {
    id: 'journey',
    label: 'Journey',
    subtitle: 'InnSpark Solutions (Jun 2023 – Nov 2026)',
    position: [6.4, 0.22, 2.4],
    focusTarget: [6.4, 1.75, 2.4],
    accentColor: '#f59e0b',
  },
  {
    id: 'tech_lab',
    label: 'Tech Lab',
    subtitle: 'Frontend • Mobile • Backend • AI',
    position: [5.0, 0.22, 5.7],
    focusTarget: [5.0, 1.45, 5.7],
    accentColor: '#22d3ee',
  },
];

export type HQSpatialPanelSlot = HQExhibitionZone;
