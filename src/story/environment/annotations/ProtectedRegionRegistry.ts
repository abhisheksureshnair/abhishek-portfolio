export interface ProtectedRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Tracks DOM elements marked with `data-protected-region="true"` using
 * ResizeObserver, MutationObserver, and rAF-throttled scroll/resize listeners
 * so WebGL annotation projection avoids overlapping UI panels without reading
 * DOM layout inside the 60fps Three.js render loop.
 */
export class ProtectedRegionRegistry {
  private cachedRects: ProtectedRect[] = [];
  private resizeObserver: ResizeObserver | null = null;
  private mutationObserver: MutationObserver | null = null;
  private readonly marginPx: number;
  private bound = false;

  constructor(marginPx = 18) {
    this.marginPx = marginPx;
  }

  public bind(): () => void {
    if (typeof window === 'undefined' || this.bound) {
      return () => {};
    }
    this.bound = true;

    let rafId: number | null = null;

    const measure = () => {
      rafId = null;
      const els = document.querySelectorAll<HTMLElement>('[data-protected-region="true"]');
      const next: ProtectedRect[] = [];
      els.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        next.push({
          left: rect.left - this.marginPx,
          top: rect.top - this.marginPx,
          right: rect.right + this.marginPx,
          bottom: rect.bottom + this.marginPx,
        });
      });
      this.cachedRects = next;
    };

    const scheduleMeasure = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(measure);
    };

    const observeElements = () => {
      if (this.resizeObserver) {
        this.resizeObserver.disconnect();
        document
          .querySelectorAll<HTMLElement>('[data-protected-region="true"]')
          .forEach((el) => this.resizeObserver?.observe(el));
      }
      scheduleMeasure();
    };

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(scheduleMeasure);
    }

    if (typeof MutationObserver !== 'undefined') {
      this.mutationObserver = new MutationObserver(observeElements);
      this.mutationObserver.observe(document.body, {
        childList: true,
        subtree: true,
      });
    }

    observeElements();
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    window.addEventListener('scroll', scheduleMeasure, { passive: true });

    return () => {
      this.bound = false;
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      this.mutationObserver?.disconnect();
      this.mutationObserver = null;
      this.cachedRects = [];
    };
  }

  public getProtectedRegions(): readonly ProtectedRect[] {
    return this.cachedRects;
  }

  public isPointProtected(x: number, y: number): boolean {
    for (let i = 0; i < this.cachedRects.length; i++) {
      const r = this.cachedRects[i];
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        return true;
      }
    }
    return false;
  }
}
