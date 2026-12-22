import { KINGDOM_CHAPTERS } from '../config/kingdomConfig';
import type { StoryPerformanceStats } from '../types/kingdom.types';

type ChapterListener = (chapterIndex: number | null) => void;
type ProgressListener = (progress: number) => void;
type IntroListener = (complete: boolean) => void;

/**
 * Lightweight ref-based pub/sub store for Floating Kingdom scroll & intro progress.
 * Keeps high-frequency scroll/camera updates out of React state so the UI
 * only re-renders on discrete chapter or intro-completion changes.
 */
class FloatingKingdomStore {
  private progress = 0;
  private introProgress = 0; // 0 -> 1 during the 4.5s cinematic opening reveal
  private introComplete = false;
  private activeChapterIndex: number | null = 0;
  private reducedMotion = false;
  private sceneReady = false;
  private chapterListeners = new Set<ChapterListener>();
  private progressListeners = new Set<ProgressListener>();
  private readyListeners = new Set<(ready: boolean) => void>();
  private introListeners = new Set<IntroListener>();
  private perfStats: StoryPerformanceStats = {
    fps: 0,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
  };

  public getProgress(): number {
    return this.progress;
  }

  public setProgress(next: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(next) ? next : 0));
    this.progress = clamped;

    for (const listener of this.progressListeners) {
      listener(clamped);
    }

    const nextChapter = this.resolveChapterIndex(clamped);
    if (nextChapter !== this.activeChapterIndex) {
      this.activeChapterIndex = nextChapter;
      for (const listener of this.chapterListeners) {
        listener(nextChapter);
      }
    }
  }

  public getActiveChapterIndex(): number | null {
    return this.activeChapterIndex;
  }

  public getReducedMotion(): boolean {
    return this.reducedMotion;
  }

  public setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
  }

  public isSceneReady(): boolean {
    return this.sceneReady;
  }

  public setSceneReady(ready: boolean): void {
    if (this.sceneReady === ready) return;
    this.sceneReady = ready;
    for (const listener of this.readyListeners) {
      listener(ready);
    }
  }

  public getPerfStats(): StoryPerformanceStats {
    return this.perfStats;
  }

  public setPerfStats(stats: StoryPerformanceStats): void {
    this.perfStats = stats;
  }

  public subscribeChapter(listener: ChapterListener): () => void {
    this.chapterListeners.add(listener);
    return () => {
      this.chapterListeners.delete(listener);
    };
  }

  public subscribeProgress(listener: ProgressListener): () => void {
    this.progressListeners.add(listener);
    return () => {
      this.progressListeners.delete(listener);
    };
  }

  public subscribeReady(listener: (ready: boolean) => void): () => void {
    this.readyListeners.add(listener);
    return () => {
      this.readyListeners.delete(listener);
    };
  }

  public getIntroProgress(): number {
    return this.introProgress;
  }

  public setIntroProgress(value: number): void {
    const clamped = Math.max(0, Math.min(1, value));
    this.introProgress = clamped;
    if (clamped >= 1 && !this.introComplete) {
      this.introComplete = true;
      for (const listener of this.introListeners) {
        listener(true);
      }
    }
  }

  public isIntroComplete(): boolean {
    return this.introComplete;
  }

  public skipIntro(): void {
    this.setIntroProgress(1);
  }

  public subscribeIntroComplete(listener: IntroListener): () => void {
    this.introListeners.add(listener);
    return () => {
      this.introListeners.delete(listener);
    };
  }

  public reset(): void {
    this.progress = 0;
    this.introProgress = 0;
    this.introComplete = false;
    this.activeChapterIndex = 0;
    this.sceneReady = false;
  }

  private resolveChapterIndex(p: number): number | null {
    for (let i = 0; i < KINGDOM_CHAPTERS.length; i++) {
      const ch = KINGDOM_CHAPTERS[i];
      if (p >= ch.range[0] && p <= ch.range[1]) {
        return i;
      }
    }
    return null;
  }
}

export const storyStore = new FloatingKingdomStore();
