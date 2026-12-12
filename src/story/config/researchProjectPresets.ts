import { ALL_PROJECTS } from '@/data/portfolioData';

export type ResearchProjectId =
  | 'vts-gps-tracking'
  | 'flowsync'
  | 'echo-desktop-ai'
  | 'telemedicine-platform'
  | 'safenet-parental-control'
  | 'bluetooth-debugger';

export type ResearchProjectClassification =
  | 'Production Mobile Application'
  | 'Independent Personal Build'
  | 'Internal Engineering Tool';

export interface ResearchProjectLink {
  label: string;
  url: string;
  kind: 'play-store' | 'app-store' | 'github' | 'live';
}

export interface ResearchProjectPreset {
  id: ResearchProjectId;
  code: string;
  moduleCode: string;
  title: string;
  shortTitle: string;
  classification: ResearchProjectClassification;
  subtitle: string;
  year: string;
  role: string;
  description: string;
  technologies: string[];
  features: string[];
  highlights: string[];
  architectureFlow: string[];
  challenges: string[];
  solutions: string[];
  links: ResearchProjectLink[];
  confidentialNotice?: string;
  migrationNote?: string;
  /** Station-relative 3D mount offset for the dedicated ORS-05 research module */
  moduleOffset: [number, number, number];
  /** Focus radius for camera framing */
  focusRadius: number;
}

const byId = new Map(ALL_PROJECTS.map((p) => [p.id, p]));

const vts = byId.get('vts-gps-tracking')!;
const flowsync = byId.get('flowsync')!;
const echo = byId.get('echo-desktop-ai')!;
const telemedicine = byId.get('telemedicine-platform')!;
const safenet = byId.get('safenet-parental-control')!;
const bleDebugger = byId.get('bluetooth-debugger')!;

export const RESEARCH_PROJECTS: ResearchProjectPreset[] = [
  {
    id: 'vts-gps-tracking',
    code: '01',
    moduleCode: 'LAB-01',
    title: 'TraqInn SchoolBus & VTS',
    shortTitle: 'TraqInn & VTS',
    classification: 'Production Mobile Application',
    subtitle: 'Real-Time GPS Tracking, SchoolBus Locator & Fleet Monitoring',
    year: vts.year,
    role: vts.role,
    description: vts.description,
    technologies: vts.technologies,
    features: vts.features,
    highlights: vts.highlights,
    architectureFlow: [
      'GPS Telemetry',
      'WebSockets Stream',
      'Flutter / React Native',
      'Google Maps & Alerts',
    ],
    challenges: [
      'Maintaining smooth live map marker rendering and route playback across mobile devices.',
      'Handling real-time geofence breach detection and continuous vehicle status transitions.',
    ],
    solutions: [
      'Migrated the core mobile codebase from React Native to Flutter for improved rendering performance.',
      'Streamed live GPS coordinates and vehicle telemetry over WebSockets with polygon geofence checks.',
    ],
    links: [
      {
        label: 'Google Play (TraqInn Parent)',
        url: 'https://play.google.com/store/apps/details?id=com.innspark.traqinnparent',
        kind: 'play-store',
      },
      {
        label: 'App Store (TraqInn SchoolBus)',
        url: 'https://apps.apple.com/in/app/traqinn-schoolbus/id6740975062',
        kind: 'app-store',
      },
    ],
    confidentialNotice: vts.confidentialNotice,
    migrationNote: vts.migrationNote,
    moduleOffset: [-1.15, 0.45, -1.65],
    focusRadius: 0.48,
  },
  {
    id: 'flowsync',
    code: '02',
    moduleCode: 'LAB-02',
    title: flowsync.title,
    shortTitle: 'FlowSync',
    classification: 'Independent Personal Build',
    subtitle: flowsync.subtitle,
    year: flowsync.year,
    role: flowsync.role,
    description: flowsync.description,
    technologies: flowsync.technologies,
    features: flowsync.features,
    highlights: flowsync.highlights,
    architectureFlow: [
      'React + Vite SPA',
      'Node.js & Socket.IO',
      'MongoDB Atlas + JWT',
      'NVIDIA NIM & Routing',
    ],
    challenges: flowsync.caseStudy?.challenges ?? [],
    solutions: [
      flowsync.solution ?? 'Built unified real-time Socket.IO workspace with async NVIDIA NIM risk evaluation.',
      'Designed REST APIs with Express, JWT authorization, and MongoDB Atlas persistence.',
    ],
    links: flowsync.githubUrl
      ? [
          {
            label: 'GitHub Profile',
            url: flowsync.githubUrl,
            kind: 'github',
          },
        ]
      : [],
    moduleOffset: [1.15, 0.45, -1.65],
    focusRadius: 0.48,
  },
  {
    id: 'echo-desktop-ai',
    code: '03',
    moduleCode: 'LAB-03',
    title: echo.title,
    shortTitle: 'Echo Desktop AI',
    classification: 'Independent Personal Build',
    subtitle: echo.subtitle,
    year: echo.year,
    role: echo.role,
    description: echo.description,
    technologies: echo.technologies,
    features: echo.features,
    highlights: echo.highlights,
    architectureFlow: [
      'Browser Extensions',
      'Electron IPC Bridge',
      'React Floating UI',
      'LLM Provider APIs',
    ],
    challenges: [
      'Bridging active web page context from multiple browsers into a desktop overlay without copy-paste friction.',
    ],
    solutions: [
      echo.solution ?? 'Built Electron desktop assistant paired with Chrome, Brave, Edge, and Firefox extensions.',
    ],
    links: echo.githubUrl
      ? [
          {
            label: 'GitHub Repository',
            url: echo.githubUrl,
            kind: 'github',
          },
        ]
      : [],
    moduleOffset: [-1.15, -0.45, -0.35],
    focusRadius: 0.48,
  },
  {
    id: 'telemedicine-platform',
    code: '04',
    moduleCode: 'LAB-04',
    title: telemedicine.title,
    shortTitle: 'Telemedicine',
    classification: 'Production Mobile Application',
    subtitle: telemedicine.subtitle,
    year: telemedicine.year,
    role: telemedicine.role,
    description: telemedicine.description,
    technologies: telemedicine.technologies,
    features: telemedicine.features,
    highlights: telemedicine.highlights,
    architectureFlow: [
      'BLE Medical Devices',
      'React Native Client',
      'Socket.IO / WebSockets',
      'Virtual Care Sync',
    ],
    challenges: [
      'Capturing live vitals from diagnostic BLE hardware while keeping virtual consultation signaling responsive.',
    ],
    solutions: [
      'Integrated Bluetooth Low Energy hardware vitals capture with Socket.IO and WebSocket synchronization.',
    ],
    links: [],
    confidentialNotice: telemedicine.confidentialNotice,
    moduleOffset: [1.15, -0.45, -0.35],
    focusRadius: 0.48,
  },
  {
    id: 'safenet-parental-control',
    code: '05',
    moduleCode: 'LAB-05',
    title: safenet.title,
    shortTitle: 'SafeNet',
    classification: 'Production Mobile Application',
    subtitle: safenet.subtitle,
    year: safenet.year,
    role: safenet.role,
    description: safenet.description,
    technologies: safenet.technologies,
    features: safenet.features,
    highlights: safenet.highlights,
    architectureFlow: [
      'Android Device Admin',
      'Accessibility Bridge',
      'React Native Policy',
      'Usage Telemetry UI',
    ],
    challenges: [
      'Enforcing reliable screen-time schedules and app restrictions across Android OS behaviors.',
    ],
    solutions: [
      'Implemented React Native bridges to Android Device Admin APIs and Accessibility Services.',
    ],
    links: [],
    confidentialNotice: safenet.confidentialNotice,
    moduleOffset: [-1.15, 0.45, 0.95],
    focusRadius: 0.48,
  },
  {
    id: 'bluetooth-debugger',
    code: '06',
    moduleCode: 'LAB-06',
    title: bleDebugger.title,
    shortTitle: 'BLE Debugger',
    classification: 'Internal Engineering Tool',
    subtitle: bleDebugger.subtitle,
    year: bleDebugger.year,
    role: bleDebugger.role,
    description: bleDebugger.description,
    technologies: bleDebugger.technologies,
    features: bleDebugger.features,
    highlights: bleDebugger.highlights,
    architectureFlow: [
      'BLE Hardware',
      'react-native-ble-manager',
      'GATT Service Tree',
      'RSSI & Payload View',
    ],
    challenges: [
      'Inspecting hierarchical GATT services and binary payloads during embedded IoT firmware verification.',
    ],
    solutions: [
      'Built a dedicated React Native BLE discovery utility with live RSSI monitoring and GATT read/write inspection.',
    ],
    links: [],
    confidentialNotice: bleDebugger.confidentialNotice,
    moduleOffset: [1.15, 0.45, 0.95],
    focusRadius: 0.48,
  },
];
