/**
 * Hybrid Asset Loader:
 * Loads real transparent PNG sprites from /assets/... when available,
 * and seamlessly falls back to procedural pixel-art Canvas rendering otherwise.
 */
const imageCache = new Map<string, HTMLImageElement | null>();
const pendingLoads = new Set<string>();

export function getLoadedSprite(path: string): HTMLImageElement | null {
  if (imageCache.has(path)) {
    return imageCache.get(path) ?? null;
  }
  if (!pendingLoads.has(path)) {
    pendingLoads.add(path);
    const img = new Image();
    img.onload = () => {
      imageCache.set(path, img);
      pendingLoads.delete(path);
    };
    img.onerror = () => {
      imageCache.set(path, null);
      pendingLoads.delete(path);
    };
    img.src = path;
  }
  return null;
}

export function preloadSprite(path: string): Promise<HTMLImageElement | null> {
  if (imageCache.has(path)) {
    return Promise.resolve(imageCache.get(path) ?? null);
  }
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      imageCache.set(path, img);
      resolve(img);
    };
    img.onerror = () => {
      imageCache.set(path, null);
      resolve(null);
    };
    img.src = path;
  });
}

export function getUnitAssetPath(unitId: string): string {
  return `${import.meta.env.BASE_URL}assets/units/${unitId}.png`;
}

export function getCutInAssetPath(theme: string, abStage = 0): string {
  const suffix = abStage >= 1 ? `_s${Math.min(3, abStage)}` : '';
  return `${import.meta.env.BASE_URL}assets/cutins/${theme}${suffix}.png`;
}

export function getBossCutInAssetPath(stageId: number, abStage = 0): string {
  const id = Math.max(1, Math.min(5, Math.round(stageId || 1)));
  const suffix = abStage >= 1 ? `_s${Math.min(3, abStage)}` : '';
  return `${import.meta.env.BASE_URL}assets/bosses/boss_${id}${suffix}.png`;
}
