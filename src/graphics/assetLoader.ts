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

export function getUnitAssetPath(styleKey: string, tier: number): string {
  return `${import.meta.env.BASE_URL}assets/units/${styleKey}_t${tier}.png`;
}

export function getCutInAssetPath(theme: string): string {
  return `${import.meta.env.BASE_URL}assets/cutins/${theme}.png`;
}
