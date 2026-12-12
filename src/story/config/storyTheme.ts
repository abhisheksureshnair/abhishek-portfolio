export const STORY_THEME = {
  name: 'Beyond the Horizon',
  direction: 'Realistic Cinematic Interstellar Exploration',
  colors: {
    deepSpace: '#050810',
    secondarySpace: '#0B101B',
    nebulaSurface: '#142238',
    primaryText: '#E7ECF4',
    secondaryText: '#94A3B8',
    solarGold: '#C69C63',
    orbitalBlue: '#6499C9',
  },
  typography: {
    heading: 'var(--font-story-heading), "Space Grotesk", sans-serif',
    body: 'var(--font-story-body), "Inter", sans-serif',
    mono: 'var(--font-story-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
  },
} as const;
