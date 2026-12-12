export type StoryChapterId =
  | 'launch'
  | 'origin'
  | 'mission-control'
  | 'technology'
  | 'completed-missions'
  | 'beyond'
  | 'contact';

export interface StoryChapterMeta {
  id: StoryChapterId;
  index: number;
  code: string;
  title: string;
  navLabel: string;
  subtitle: string;
  coordinates: string;
  /** Reserved for Phase 2+ cinematic camera & environment orchestration */
  environmentPreset: {
    depthFactor: number;
    accentToken: 'solar' | 'orbital';
  };
}

export interface StoryScrollState {
  /** Normalized scroll progress across the entire Story View (0 to 1) */
  progress: number;
  /** Current scroll Y position in pixels */
  scrollY: number;
}
