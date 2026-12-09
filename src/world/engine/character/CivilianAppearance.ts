export type CivilianHairStyle = 'short' | 'parted' | 'bob' | 'bun' | 'long';
export type CivilianAccessory = 'none' | 'backpack' | 'briefcase';

export interface CivilianPreset {
  id: string;
  label: string;
  gender: 'male' | 'female';
  archetype: 'casual' | 'office' | 'business';
  heightScale: number;
  shoulderScale: number;
  skinColor: string;
  hairStyle: CivilianHairStyle;
  hairColor: string;
  topColor: string;
  bottomColor: string;
  shoeColor: string;
  accessory: CivilianAccessory;
  baseWalkSpeed: number;
  phaseOffset: number;
}

/**
 * 10 project-owned civilian character presets (MIT, 0 external binary assets).
 * Completely distinct from the main player's futuristic dark armor.
 */
export const CIVILIAN_PRESETS: readonly CivilianPreset[] = [
  {
    id: 'civ-casual-male-1',
    label: 'Casual Male (Denim Jacket)',
    gender: 'male',
    archetype: 'casual',
    heightScale: 1.0,
    shoulderScale: 1.04,
    skinColor: '#e0ac69',
    hairStyle: 'short',
    hairColor: '#2c1e16',
    topColor: '#2563eb',
    bottomColor: '#1e293b',
    shoeColor: '#f8fafc',
    accessory: 'backpack',
    baseWalkSpeed: 1.32,
    phaseOffset: 0.0,
  },
  {
    id: 'civ-casual-female-1',
    label: 'Casual Female (Olive Hoodie)',
    gender: 'female',
    archetype: 'casual',
    heightScale: 0.94,
    shoulderScale: 0.9,
    skinColor: '#f1c27d',
    hairStyle: 'bob',
    hairColor: '#4a2c1d',
    topColor: '#3f6212',
    bottomColor: '#334155',
    shoeColor: '#e2e8f0',
    accessory: 'backpack',
    baseWalkSpeed: 1.28,
    phaseOffset: 1.1,
  },
  {
    id: 'civ-office-male-1',
    label: 'Office Worker (Sky Shirt)',
    gender: 'male',
    archetype: 'office',
    heightScale: 1.02,
    shoulderScale: 1.02,
    skinColor: '#8d5524',
    hairStyle: 'parted',
    hairColor: '#18181b',
    topColor: '#bae6fd',
    bottomColor: '#1f2937',
    shoeColor: '#27272a',
    accessory: 'briefcase',
    baseWalkSpeed: 1.42,
    phaseOffset: 2.2,
  },
  {
    id: 'civ-office-female-1',
    label: 'Office Worker (Cream Blouse)',
    gender: 'female',
    archetype: 'office',
    heightScale: 0.95,
    shoulderScale: 0.92,
    skinColor: '#c68642',
    hairStyle: 'bun',
    hairColor: '#1c1917',
    topColor: '#fef3c7',
    bottomColor: '#1e293b',
    shoeColor: '#18181b',
    accessory: 'none',
    baseWalkSpeed: 1.35,
    phaseOffset: 3.3,
  },
  {
    id: 'civ-business-male-1',
    label: 'Business Professional (Charcoal Suit)',
    gender: 'male',
    archetype: 'business',
    heightScale: 1.04,
    shoulderScale: 1.06,
    skinColor: '#ffdbac',
    hairStyle: 'parted',
    hairColor: '#78350f',
    topColor: '#334155',
    bottomColor: '#1e293b',
    shoeColor: '#0f172a',
    accessory: 'briefcase',
    baseWalkSpeed: 1.48,
    phaseOffset: 4.1,
  },
  {
    id: 'civ-business-female-1',
    label: 'Business Professional (Burgundy Blazer)',
    gender: 'female',
    archetype: 'business',
    heightScale: 0.97,
    shoulderScale: 0.94,
    skinColor: '#e0ac69',
    hairStyle: 'long',
    hairColor: '#27272a',
    topColor: '#881337',
    bottomColor: '#0f172a',
    shoeColor: '#1e293b',
    accessory: 'briefcase',
    baseWalkSpeed: 1.44,
    phaseOffset: 5.0,
  },
  {
    id: 'civ-casual-male-2',
    label: 'Casual Male (Coral Tee)',
    gender: 'male',
    archetype: 'casual',
    heightScale: 0.98,
    shoulderScale: 1.0,
    skinColor: '#c68642',
    hairStyle: 'short',
    hairColor: '#09090b',
    topColor: '#ea580c',
    bottomColor: '#3f3f46',
    shoeColor: '#f1f5f9',
    accessory: 'none',
    baseWalkSpeed: 1.24,
    phaseOffset: 0.7,
  },
  {
    id: 'civ-casual-female-2',
    label: 'Casual Female (Teal Sweater)',
    gender: 'female',
    archetype: 'casual',
    heightScale: 0.93,
    shoulderScale: 0.89,
    skinColor: '#8d5524',
    hairStyle: 'long',
    hairColor: '#18181b',
    topColor: '#0d9488',
    bottomColor: '#1e293b',
    shoeColor: '#f8fafc',
    accessory: 'backpack',
    baseWalkSpeed: 1.26,
    phaseOffset: 1.8,
  },
  {
    id: 'civ-office-male-2',
    label: 'Office Worker (Slate Knit)',
    gender: 'male',
    archetype: 'office',
    heightScale: 1.01,
    shoulderScale: 1.03,
    skinColor: '#f1c27d',
    hairStyle: 'short',
    hairColor: '#92400e',
    topColor: '#475569',
    bottomColor: '#0f172a',
    shoeColor: '#1c1917',
    accessory: 'none',
    baseWalkSpeed: 1.38,
    phaseOffset: 2.9,
  },
  {
    id: 'civ-business-female-2',
    label: 'Business Professional (Navy Blazer)',
    gender: 'female',
    archetype: 'business',
    heightScale: 0.96,
    shoulderScale: 0.93,
    skinColor: '#ffdbac',
    hairStyle: 'bob',
    hairColor: '#b45309',
    topColor: '#1e3a8a',
    bottomColor: '#1e293b',
    shoeColor: '#09090b',
    accessory: 'briefcase',
    baseWalkSpeed: 1.4,
    phaseOffset: 3.9,
  },
];

export function getCivilianPreset(index: number): CivilianPreset {
  return CIVILIAN_PRESETS[((index % CIVILIAN_PRESETS.length) + CIVILIAN_PRESETS.length) % CIVILIAN_PRESETS.length];
}
