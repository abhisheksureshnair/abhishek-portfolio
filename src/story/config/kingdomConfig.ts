import { SKILL_CATEGORIES, PERSONAL_INFO, INNSPARK_EMPLOYMENT } from '@/data/portfolioData';
import type { CameraKeyframe, ChapterDefinition } from '../types/kingdom.types';

/** Reversible feature flag for Phase 3.5.1 Gateway of Awakening v2. */
export const USE_GATEWAY_V2 = true;

/** Reversible feature flag for Phase 3.6 Realistic Courtyard v2. */
export const USE_COURTYARD_V2 = true;

/** Reversible feature flag for Phase 3.7 Floating Island Terrain v2. */
export const USE_HERO_ISLAND_V2 = true;

/** Reversible feature flag for Phase 3.8 Realistic Viaduct Bridge v2. */
export const USE_VIADUCT_V2 = true;

/** Reversible feature flag for Phase 3.11 Stylized Fantasy Traveller v2. */
export const USE_TRAVELLER_V2 = true;

const portfolioSkills = SKILL_CATEGORIES.flatMap((category) => category.skills).map((skill) => skill.toLowerCase());
const knowledgeTechnologyTags = [
  { label: 'React.js', matches: ['react.js', 'react'] },
  { label: 'React Native', matches: ['react native', 'react-native'] },
  { label: 'Flutter', matches: ['flutter'] },
  { label: 'JavaScript', matches: ['javascript'] },
  { label: 'Node.js', matches: ['node.js', 'node'] },
].filter((entry) => entry.matches.some((technology) => portfolioSkills.some((skill) => skill.startsWith(technology))));

/** Cohesive golden-hour fantasy palette shared across materials and shaders. */
export const KINGDOM_PALETTE = {
  limestoneLight: '#EFE6D5',
  limestoneMid: '#DCD0B9',
  limestoneShadow: '#A29580',
  sandstoneWarm: '#D6B78D',
  goldAccent: '#D9AE5B',
  goldBright: '#F6DA99',
  mossDeep: '#4C6843',
  sageGrass: '#7C9662',
  foliageSun: '#9AB26F',
  foliagePine: '#36543E',
  cliffSlate: '#8F877B',
  cliffCool: '#746F68',
  terracotta: '#B26F50',
  skyZenith: '#214A7D',
  skyMid: '#72A6CF',
  skyHorizon: '#F5C98E',
  sunGlow: '#FFF2CE',
  cloudLit: '#FFF6E6',
  cloudShadow: '#A0B1C6',
  fogColor: '#DDD0BF',
  waterShallow: '#9CE4F5',
  waterDeep: '#2E6FA8',
} as const;

/** Normalized direction toward the low golden-hour sun. */
export const SUN_POSITION = [120, 68, -240] as const;

/** Total scroll distance in viewport-height units (comfortable cinematic pace). */
export const STORY_SCROLL_VH = 800;

/**
 * Tightened archipelago layout so neighboring destinations, connecting bridges,
 * and floating stepping islets always remain visible in the midground.
 * Broader plateau depths (smaller depth-to-radius ratio) prevent cone silhouettes.
 */
export const KINGDOM_CHAPTERS: readonly ChapterDefinition[] = [
  {
    index: 0,
    id: 'awakening',
    code: '01',
    title: PERSONAL_INFO.name.toUpperCase(),
    subtitle: 'Software Developer',
    description: 'Every great journey begins with a single idea.',
    detailTags: ['React', 'React Native', 'Flutter', 'Full Stack'],
    range: [0.0, 0.052],
    focusProgress: 0.0,
    islandPosition: [0, 0, 0],
    islandRadius: 30,
    islandDepth: 20,
    seed: 1011,
    align: 'center',
  },
  {
    index: 1,
    id: 'origins',
    code: '02',
    title: 'Island of Origins',
    subtitle: 'Pathanamthitta, Kerala • Foundations',
    description:
      'From BSc Computer Science at Mannam Memorial NSS College (2020–2023) to MCA in Artificial Intelligence at Manipal University Jaipur (2024–2026) — turning early curiosity in software into practical engineering.',
    detailTags: ['Pathanamthitta, Kerala', 'BSc CS (2020–2023)', 'MCA (2024–2026)'],
    range: [0.16, 0.3],
    focusProgress: 0.25,
    islandPosition: [-36, 7, -58],
    islandRadius: 23,
    islandDepth: 16,
    seed: 2029,
    align: 'left',
  },
  {
    index: 2,
    id: 'experience',
    code: '03',
    title: 'Citadel of Experience',
    subtitle: `${INNSPARK_EMPLOYMENT.company} • ${INNSPARK_EMPLOYMENT.shortPeriod}`,
    description: `${INNSPARK_EMPLOYMENT.officialTitle} (~3.5+ years) — engineering production web and mobile applications across React.js, React Native, Flutter, JavaScript, Node.js, REST APIs, and real-time WebSocket systems.`,
    detailTags: ['React.js', 'React Native', 'Flutter', 'Node.js', 'REST APIs'],
    range: [0.33, 0.47],
    focusProgress: 0.42,
    islandPosition: [28, 13, -112],
    islandRadius: 26,
    islandDepth: 19,
    seed: 3047,
    align: 'left',
  },
  {
    index: 3,
    id: 'knowledge',
    code: '04',
    title: 'Isles of Knowledge',
    subtitle: 'Technical Craft & Architecture',
    description:
      'A connected library of web systems, cross-platform applications, backend craft, and an observatory reserved for ongoing Python and AI/ML study.',
    detailTags: [
      ...knowledgeTechnologyTags.map((entry) => entry.label),
      'Next.js (portfolio)',
      'Python (learning)',
      'AI/ML learning',
    ],
    range: [0.49, 0.59],
    focusProgress: 0.58,
    islandPosition: [-26, 20, -168],
    islandRadius: 22,
    islandDepth: 16,
    seed: 4073,
    align: 'left',
  },
  {
    index: 4,
    id: 'creations',
    code: '05',
    title: 'Realm of Creations',
    subtitle: 'Selected Software Projects',
    description:
      'Bridging full-stack collaboration platforms, fleet tracking mobile systems, and real-time developer utilities into cohesive products.',
    detailTags: ['FlowSync', 'WebSockets', 'Cross-Platform'],
    range: [0.65, 0.78],
    focusProgress: 0.75,
    islandPosition: [30, 17, -226],
    islandRadius: 24,
    islandDepth: 18,
    seed: 5099,
    align: 'left',
  },
  {
    index: 5,
    id: 'observatory',
    code: '06',
    title: 'Observatory of Tomorrow',
    subtitle: 'Python, AI & Future Research',
    description:
      'Exploring practical AI workflows, LLM integrations, retrieval pipelines, and intelligent developer tooling for what comes next.',
    detailTags: ['Python', 'LLM Systems', 'AI Workflows'],
    range: [0.81, 0.92],
    focusProgress: 0.89,
    islandPosition: [-14, 28, -284],
    islandRadius: 23,
    islandDepth: 17,
    seed: 6131,
    align: 'right',
  },
  {
    index: 6,
    id: 'horizon',
    code: '07',
    title: 'Beyond the Horizon',
    subtitle: 'Connect & Build Together',
    description: PERSONAL_INFO.availability,
    detailTags: [PERSONAL_INFO.email, PERSONAL_INFO.location],
    range: [0.94, 1.0],
    focusProgress: 1.0,
    islandPosition: [0, 34, -346],
    islandRadius: 22,
    islandDepth: 16,
    seed: 7177,
    align: 'center',
  },
] as const;

/**
 * Deliberately composed wide-to-medium cinematic camera keyframes.
 * Every landmark sits completely inside the frame with generous sky headroom.
 */
export const CAMERA_KEYFRAMES: readonly CameraKeyframe[] = [
  // Chapter 01 — Shot C (Arrival Courtyard) -> Shot D (Low-Angle Gateway) -> Shot E (Arch Passage) -> Shot F (Kingdom Reveal) -> Shot G (Viaduct Transition)
  { t: 0.0, position: [-4.5, 5.4, 39.0], lookAt: [-2.0, 9.7, -3.0], fov: 45 },
  { t: 0.035, position: [2.2, 4.9, 20.5], lookAt: [0.2, 7.6, -3.0], fov: 47 },
  { t: 0.07, position: [0, 6.8, 1.5], lookAt: [0, 7.4, -18.0], fov: 46 },
  { t: 0.105, position: [-5.5, 7.8, -19.0], lookAt: [-18, 7.2, -46.0], fov: 47 },
  { t: 0.145, position: [-13.5, 11.5, -34.0], lookAt: [-36, 9.8, -58.0], fov: 46 },
  // Chapter 02 — Island of Origins (pulled slightly back & wider right so Kulam pond & Padippura breathe cleanly beside card)
  { t: 0.17, position: [-8, 18.0, -21], lookAt: [-39, 10.2, -58], fov: 46 },
  { t: 0.25, position: [-18, 23.0, -22], lookAt: [-42, 10.2, -58], fov: 45 },
  // Chapter 03 — Citadel of Experience (sweeping panoramic reveal showing full 52m spire, viaduct & waterfall)
  { t: 0.34, position: [-14, 28.0, -56], lookAt: [26, 26, -112], fov: 46 },
  { t: 0.42, position: [-12, 34.0, -54], lookAt: [22, 26, -112], fov: 45 },
  // Chapter 04 — wide reveal, bridge approach, four study isles, and the dome.
  { t: 0.49, position: [10, 34.0, -114], lookAt: [-26, 26, -168], fov: 46 },
  { t: 0.51, position: [5, 32.0, -130], lookAt: [-26, 25, -168], fov: 46 },
  { t: 0.53, position: [8, 29.0, -137], lookAt: [3, 24, -170], fov: 45 },
  { t: 0.545, position: [0, 29.0, -128], lookAt: [-26, 24, -168], fov: 45 },
  { t: 0.56, position: [-11, 30.0, -127], lookAt: [-15, 24, -196], fov: 45 },
  { t: 0.575, position: [-12, 32.0, -126], lookAt: [-50, 24, -196], fov: 45 },
  { t: 0.58, position: [-7, 36.0, -126], lookAt: [-40, 30, -175], fov: 45 },
  { t: 0.61, position: [-13, 34.0, -147], lookAt: [-26, 27, -175], fov: 45 },
  { t: 0.63, position: [-7, 33.0, -165], lookAt: [-4, 25, -198], fov: 45 },
  { t: 0.65, position: [-5, 35.0, -180], lookAt: [20, 22, -218], fov: 45 },
  // Chapter 05 — Realm of Creations
  { t: 0.67, position: [-6, 35.0, -176], lookAt: [30, 22, -226], fov: 46 },
  { t: 0.75, position: [-8, 33.5, -182], lookAt: [30, 22, -226], fov: 45 },
  // Chapter 06 — Observatory of Tomorrow
  { t: 0.84, position: [18, 44.0, -236], lookAt: [-14, 38, -284], fov: 46 },
  { t: 0.89, position: [22, 46.5, -246], lookAt: [-14, 38, -284], fov: 45 },
  // Chapter 07 — Panoramic Dawn Sanctuary Finale
  { t: 0.95, position: [14, 48.0, -296], lookAt: [0, 39, -346], fov: 46 },
  { t: 1.0, position: [0, 49.5, -304], lookAt: [0, 39, -356], fov: 46 },
] as const;

/** Mid-route stepping islets so the journey never crosses empty dead space. */
export const STEPPING_ISLETS: readonly {
  position: readonly [number, number, number];
  scale: readonly [number, number, number];
  seed: number;
}[] = [
  { position: [-18, 2, -32], scale: [7.5, 5.2, 6.8], seed: 601 },
  { position: [-4, 10, -86], scale: [8.5, 6.0, 7.2], seed: 607 },
  { position: [4, 16, -142], scale: [8.0, 5.5, 7.5], seed: 613 },
  { position: [4, 18, -198], scale: [7.8, 5.4, 6.8], seed: 619 },
  { position: [8, 22, -256], scale: [8.2, 5.6, 7.2], seed: 631 },
  { position: [-6, 30, -316], scale: [7.4, 5.0, 6.8], seed: 641 },
] as const;

/** Distant atmospheric silhouette islands framing the horizon. */
export const DISTANT_SILHOUETTE_ISLANDS: readonly {
  position: readonly [number, number, number];
  radius: number;
  depth: number;
  seed: number;
}[] = [
  { position: [-82, 12, -38], radius: 19, depth: 13, seed: 801 },
  { position: [78, 8, -32], radius: 16, depth: 11, seed: 809 },
  { position: [84, 20, -106], radius: 22, depth: 15, seed: 823 },
  { position: [-88, 24, -152], radius: 20, depth: 14, seed: 831 },
  { position: [86, 26, -214], radius: 19, depth: 13, seed: 847 },
  { position: [-78, 34, -274], radius: 23, depth: 16, seed: 859 },
  { position: [68, 38, -334], radius: 18, depth: 12, seed: 863 },
  { position: [-58, 40, -396], radius: 22, depth: 15, seed: 877 },
  { position: [42, 42, -432], radius: 26, depth: 17, seed: 883 },
] as const;
