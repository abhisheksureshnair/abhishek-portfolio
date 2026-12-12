import { ResearchModuleScreenAnnotation } from '@/story/environment/research/OrbitalResearchStation';

export function syncResearchAnnotationOverlay(
  container: HTMLDivElement | null,
  annotations: ResearchModuleScreenAnnotation[]
): void {
  if (!container) return;

  if (annotations.length === 0) {
    container.style.opacity = '0';
    return;
  }

  container.style.opacity = '1';
  const children = container.children;
  for (let i = 0; i < annotations.length && i < children.length; i++) {
    const el = children[i] as HTMLElement;
    const item = annotations[i];
    if (item.visible) {
      el.style.opacity = item.selected ? '1' : '0.78';
      el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0)`;
      el.setAttribute('data-selected', item.selected ? 'true' : 'false');
    } else {
      el.style.opacity = '0';
    }
  }
}
