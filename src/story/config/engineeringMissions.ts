import {
  ALL_PROJECTS,
  PROFESSIONAL_EXPERIENCE_DATA,
} from '@/data/portfolioData';

export interface EngineeringMissionItem {
  id: string;
  code: string;
  title: string;
  shortTitle: string;
  summary: string;
  responsibilities: string[];
  technologies: string[];
  relatedProjects: {
    id: string;
    title: string;
    context: string;
  }[];
}

const innsparkProjects = ALL_PROJECTS.filter((p) => p.type === 'professional');
const flowsync = ALL_PROJECTS.find((p) => p.id === 'flowsync');

export const ENGINEERING_MISSIONS: EngineeringMissionItem[] = [
  {
    id: 'mobile-engineering',
    code: '01',
    title: 'Mobile Application Engineering',
    shortTitle: 'Mobile Engineering',
    summary:
      'Cross-platform Android and iOS application development using React Native and Flutter across enterprise logistics, healthcare, and security domains.',
    responsibilities: [
      PROFESSIONAL_EXPERIENCE_DATA.responsibilities[1],
      'Migrated core Vehicle Tracking System (VTS) mobile codebase from React Native to Flutter for optimized map rendering and telemetry performance.',
      'Integrated Android Platform APIs, Device Admin APIs, and Accessibility Services for screen-time and app restriction enforcement in SafeNet.',
    ],
    technologies: ['React Native', 'Flutter', 'Android', 'iOS', 'Platform APIs'],
    relatedProjects: innsparkProjects
      .filter((p) =>
        ['vts-gps-tracking', 'telemedicine-platform', 'safenet-parental-control'].includes(p.id)
      )
      .map((p) => ({
        id: p.id,
        title: p.title,
        context: p.subtitle,
      })),
  },
  {
    id: 'web-full-stack',
    code: '02',
    title: 'Web & Full Stack Development',
    shortTitle: 'Web & Full Stack',
    summary:
      'Full-stack web application development, REST API client integrations, authentication workflows, and responsive interfaces.',
    responsibilities: [
      PROFESSIONAL_EXPERIENCE_DATA.responsibilities[6],
      'Built full-stack web architectures with React.js, Node.js, Express.js, MongoDB, and JWT authentication.',
      'Collaborated across engineering teams on feature implementation, API contracts, and structured data persistence.',
    ],
    technologies: [
      'React.js',
      'JavaScript (ES6+)',
      'TypeScript',
      'Node.js',
      'Express.js',
      'REST APIs',
      'MongoDB',
    ],
    relatedProjects: flowsync
      ? [
          {
            id: flowsync.id,
            title: flowsync.title,
            context: `${flowsync.subtitle} (Independent Build)`,
          },
        ]
      : [],
  },
  {
    id: 'realtime-connectivity',
    code: '03',
    title: 'Real-Time Systems & Connectivity',
    shortTitle: 'Real-Time Systems',
    summary:
      'Low-latency telemetry, WebSocket/Socket.IO synchronization, live GPS tracking, and Bluetooth Low Energy (BLE) hardware integration.',
    responsibilities: [
      PROFESSIONAL_EXPERIENCE_DATA.responsibilities[2],
      PROFESSIONAL_EXPERIENCE_DATA.responsibilities[3],
      PROFESSIONAL_EXPERIENCE_DATA.responsibilities[4],
    ],
    technologies: [
      'WebSockets',
      'Socket.IO',
      'Bluetooth BLE',
      'GPS & Geofencing',
      'Google Maps API',
      'Firebase Realtime Database',
      'Push Notifications',
    ],
    relatedProjects: innsparkProjects
      .filter((p) =>
        ['vts-gps-tracking', 'telemedicine-platform', 'bluetooth-debugger'].includes(p.id)
      )
      .map((p) => ({
        id: p.id,
        title: p.title,
        context: p.subtitle,
      })),
  },
  {
    id: 'production-engineering',
    code: '04',
    title: 'Production Engineering',
    shortTitle: 'Production Engineering',
    summary:
      'Application debugging, diagnostic tooling, performance optimization, and production reliability across deployed software systems.',
    responsibilities: [
      PROFESSIONAL_EXPERIENCE_DATA.responsibilities[0],
      PROFESSIONAL_EXPERIENCE_DATA.responsibilities[7],
      'Contributed to multiple production software applications deployed across enterprise environments.',
    ],
    technologies: [
      'Debugging',
      'Performance Optimization',
      'Cross-Platform Compatibility',
      'BLE Diagnostics',
      'Git & Postman',
    ],
    relatedProjects: innsparkProjects.map((p) => ({
      id: p.id,
      title: p.title,
      context: p.subtitle,
    })),
  },
];
