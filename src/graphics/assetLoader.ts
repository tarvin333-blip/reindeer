/**
 * Hybrid Asset Loader:
 * Loads real transparent PNG sprites from /assets/... when available,
 * and seamlessly falls back to procedural pixel-art Canvas rendering otherwise.
 */
const imageCache = new Map<string, HTMLImageElement | null>();
const pendingLoads = new Set<string>();

export function isSpriteCached(path: string): boolean {
  return imageCache.has(path);
}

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
      const done = (): void => {
        imageCache.set(path, img);
        resolve(img);
      };
      if (typeof img.decode === 'function') {
        img.decode().then(done, done);
      } else {
        done();
      }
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

export function getCutInAssetPath(theme: string, abStage = 0, isAttack = false): string {
  const suffix = abStage >= 1 ? `_s${Math.min(3, abStage)}${isAttack ? '_atk' : ''}` : (isAttack ? '_atk' : '');
  return `${import.meta.env.BASE_URL}assets/cutins/${theme}${suffix}.png`;
}

/**
 * Full-Art path for an enemy stage.
 * Bosses use assets/bosses/boss_{artId}.png; regular enemies look for optional
 * drop-in art at assets/enemies/{type}.png (falls back to pixel sprite if missing).
 * For Armor-Break stages (abStage >= 1):
 *   - Hurt / Armor-Break hit: _s{N}.png
 *   - Attacking while damaged: _s{N}_atk.png
 */
export function getBossCutInAssetPath(
  stage: { artId?: number; type: string },
  abStage = 0,
  isAttack = false
): string {
  const suffix = abStage >= 1 ? `_s${Math.min(3, abStage)}${isAttack ? '_atk' : ''}` : '';
  if (stage.artId) {
    return `${import.meta.env.BASE_URL}assets/bosses/boss_${stage.artId}${suffix}.png`;
  }
  return `${import.meta.env.BASE_URL}assets/enemies/${stage.type}${suffix}.png`;
}

export function getBossStandAssetPath(stage: { artId?: number; type: string }): string {
  if (stage.artId) {
    return `${import.meta.env.BASE_URL}assets/bosses/boss_${stage.artId}_stand.png`;
  }
  return `${import.meta.env.BASE_URL}assets/enemies/${stage.type}_stand.png`;
}
