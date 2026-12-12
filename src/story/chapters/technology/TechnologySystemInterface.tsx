'use client';

import React from 'react';
import { TechnologyPlanetPreset } from '@/story/config/technologyPlanetPresets';
import { TechnologyNarrative } from '@/story/chapters/technology/TechnologyNarrative';
import { PlanetNavigation } from '@/story/chapters/technology/PlanetNavigation';
import { PlanetDetails } from '@/story/chapters/technology/PlanetDetails';

interface TechnologySystemInterfaceProps {
  selectedPlanetId: TechnologyPlanetPreset['id'] | null;
  onSelectPlanet: (id: TechnologyPlanetPreset['id'] | null) => void;
  onContinueJourney: () => void;
}

export const TechnologySystemInterface: React.FC<
  TechnologySystemInterfaceProps
> = ({ selectedPlanetId, onSelectPlanet, onContinueJourney }) => {
  return (
    <div
      data-interactive-ui="true"
      data-protected-region="true"
      className="space-y-5 bg-[#050810]/72 sm:bg-[#050810]/58 p-4 sm:p-6 rounded-xl border border-[#E7ECF4]/10"
    >
      <TechnologyNarrative />
      <PlanetNavigation
        selectedPlanetId={selectedPlanetId}
        onSelectPlanet={onSelectPlanet}
        onContinueJourney={onContinueJourney}
      />
      <PlanetDetails selectedPlanetId={selectedPlanetId} />
    </div>
  );
};
