export type PlanetArchetype =
  | 'ocean-banded'
  | 'terrestrial'
  | 'rocky-amber'
  | 'gas-ringed'
  | 'volcanic-dark'
  | 'ice-world';

export interface TechnologyPlanetPreset {
  id: 'aether' | 'meridian' | 'titan' | 'nexus' | 'forge' | 'horizon';
  code: string;
  name: string;
  domain: string;
  archetype: PlanetArchetype;
  radius: number;
  orbitalRadius: number;
  orbitalInclination: number;
  orbitalPhase: number;
  orbitalSpeed: number;
  rotationSpeed: number;
  hasClouds: boolean;
  hasRings: boolean;
  atmosphereColor: string;
  accentColor: string;
  summary: string;
  experienceType: 'Production & Personal' | 'Production Experience' | 'Applied & Active Learning';
  technologies: string[];
  verifiedContext: string[];
  relatedProjects: string[];
}

export const TECHNOLOGY_PLANETS: TechnologyPlanetPreset[] = [
  {
    id: 'aether',
    code: '01',
    name: 'Aether',
    domain: 'Frontend Engineering',
    archetype: 'ocean-banded',
    radius: 0.62,
    orbitalRadius: 2.35,
    orbitalInclination: 0.06,
    orbitalPhase: 0.4,
    orbitalSpeed: 0.045,
    rotationSpeed: 0.06,
    hasClouds: true,
    hasRings: false,
    atmosphereColor: '#6499C9',
    accentColor: '#6499C9',
    summary:
      'Modern reactive web interfaces, component architectures, and responsive UI engineering across full-stack applications.',
    experienceType: 'Production & Personal',
    technologies: [
      'React.js',
      'JavaScript (ES6+)',
      'TypeScript',
      'HTML5',
      'CSS3',
      'Vite',
      'Responsive UI Development',
    ],
    verifiedContext: [
      'Built responsive React + Vite SPAs for FlowSync and Echo Desktop AI.',
      'Packt certified in React Basics and Initial Projects (Component Architecture, Hooks, State Management).',
    ],
    relatedProjects: ['FlowSync', 'Echo Desktop AI'],
  },
  {
    id: 'meridian',
    code: '02',
    name: 'Meridian',
    domain: 'Mobile Application Engineering',
    archetype: 'terrestrial',
    radius: 0.68,
    orbitalRadius: 3.35,
    orbitalInclination: -0.05,
    orbitalPhase: 1.55,
    orbitalSpeed: 0.036,
    rotationSpeed: 0.05,
    hasClouds: true,
    hasRings: false,
    atmosphereColor: '#4E9EB8',
    accentColor: '#6499C9',
    summary:
      'Cross-platform Android and iOS application engineering delivered in production environments.',
    experienceType: 'Production Experience',
    technologies: [
      'React Native',
      'Flutter',
      'Android',
      'iOS',
      'Android Platform APIs',
      'Cross-Platform Architecture',
    ],
    verifiedContext: [
      'Implemented cross-platform features using React Native and Flutter at InnSpark Solutions Pvt. Ltd.',
      'Migrated core Vehicle Tracking System (VTS) codebase from React Native to Flutter for optimized map rendering.',
    ],
    relatedProjects: [
      'Vehicle Tracking System (VTS)',
      'Telemedicine Application',
      'SafeNet',
    ],
  },
  {
    id: 'titan',
    code: '03',
    name: 'Titan',
    domain: 'Backend Engineering',
    archetype: 'rocky-amber',
    radius: 0.56,
    orbitalRadius: 4.35,
    orbitalInclination: 0.08,
    orbitalPhase: 2.65,
    orbitalSpeed: 0.029,
    rotationSpeed: 0.04,
    hasClouds: false,
    hasRings: false,
    atmosphereColor: '#C69C63',
    accentColor: '#C69C63',
    summary:
      'Server-side architectures, REST API contracts, authentication security, and scalable backend services.',
    experienceType: 'Production & Personal',
    technologies: [
      'Node.js',
      'Express.js',
      'REST APIs',
      'JWT Authentication',
      'Server-Side Development',
    ],
    verifiedContext: [
      'Engineered Express.js & Node.js REST APIs with JWT authorization in FlowSync.',
      'Designed robust REST API client integrations and local caching mechanisms in production mobile apps.',
    ],
    relatedProjects: ['FlowSync', 'Echo Desktop AI'],
  },
  {
    id: 'nexus',
    code: '04',
    name: 'Nexus',
    domain: 'Databases & Connectivity',
    archetype: 'gas-ringed',
    radius: 0.84,
    orbitalRadius: 5.55,
    orbitalInclination: -0.07,
    orbitalPhase: 3.85,
    orbitalSpeed: 0.022,
    rotationSpeed: 0.035,
    hasClouds: false,
    hasRings: true,
    atmosphereColor: '#8FB6DC',
    accentColor: '#6499C9',
    summary:
      'Relational and document data stores, real-time WebSocket synchronization, GPS telematics, and Bluetooth BLE protocols.',
    experienceType: 'Production & Personal',
    technologies: [
      'MongoDB',
      'MySQL',
      'Firebase Realtime Database',
      'WebSockets',
      'Socket.IO',
      'Google Maps API & GPS',
      'Bluetooth BLE',
      'Push Notifications',
    ],
    verifiedContext: [
      'Streamed real-time GPS telemetry and virtual care consultations over Socket.IO and WebSockets.',
      'Integrated Bluetooth Low Energy (BLE) medical device vitals capture and GATT diagnostics.',
    ],
    relatedProjects: [
      'Telemedicine Application',
      'Vehicle Tracking System (VTS)',
      'Bluetooth Debugger',
      'FlowSync',
    ],
  },
  {
    id: 'forge',
    code: '05',
    name: 'Forge',
    domain: 'Development & Production Engineering',
    archetype: 'volcanic-dark',
    radius: 0.54,
    orbitalRadius: 6.65,
    orbitalInclination: 0.05,
    orbitalPhase: 5.05,
    orbitalSpeed: 0.018,
    rotationSpeed: 0.045,
    hasClouds: false,
    hasRings: false,
    atmosphereColor: '#A86E4E',
    accentColor: '#C69C63',
    summary:
      'Engineering workflows, hardware diagnostics, debugging, cross-platform compatibility, and production releases.',
    experienceType: 'Production Experience',
    technologies: [
      'Git',
      'GitHub',
      'VS Code',
      'Postman',
      'Electron.js',
      'Debugging & Optimization',
      'Production Releases',
    ],
    verifiedContext: [
      'Diagnosed and resolved complex production issues across enterprise mobile and desktop deployments.',
      'Built specialized BLE GATT hardware diagnostics tooling for embedded firmware verification.',
    ],
    relatedProjects: ['Bluetooth Debugger', 'SafeNet', 'Echo Desktop AI'],
  },
  {
    id: 'horizon',
    code: '06',
    name: 'Horizon',
    domain: 'Emerging Technologies',
    archetype: 'ice-world',
    radius: 0.6,
    orbitalRadius: 7.7,
    orbitalInclination: -0.06,
    orbitalPhase: 5.95,
    orbitalSpeed: 0.014,
    rotationSpeed: 0.03,
    hasClouds: false,
    hasRings: false,
    atmosphereColor: '#A8D0F0',
    accentColor: '#6499C9',
    summary:
      'Applied LLM integrations in personal software builds alongside active academic and certification study in Python, ML, and RAG.',
    experienceType: 'Applied & Active Learning',
    technologies: [
      'LLM Integration & Prompt Engineering (Built)',
      'NVIDIA NIM / LLM APIs (Built)',
      'Python (IBM Certified • Active Study)',
      'Machine Learning (MCA & IBM/Microsoft)',
      'RAG Architectures (Exploring)',
    ],
    verifiedContext: [
      'Applied in personal builds: NVIDIA NIM task risk scoring in FlowSync and multi-model co-pilot workflows in Echo Desktop AI.',
      'Active learning & coursework: MCA AI Specialization (completed 2026), IBM Python & ML Capstones, Microsoft AI/ML Capstone, and RAG study.',
    ],
    relatedProjects: ['FlowSync', 'Echo Desktop AI'],
  },
];
