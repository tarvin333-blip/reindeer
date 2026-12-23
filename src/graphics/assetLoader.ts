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

/** Elements created by sharedImage(): the SAME element is decoded by preloadSprite, so the first
 *  draw in a fight never stalls on a decode (lag fix, PATCH 46). */
const sharedEls = new Map<string, HTMLImageElement>();

/** One shared <img> per path for code that draws sheets directly (VFX, hero sprites). */
export function sharedImage(path: string): HTMLImageElement {
  const done = imageCache.get(path);
  if (done) return done;
  let img = sharedEls.get(path);
  if (!img) {
    img = new Image();
    sharedEls.set(path, img);
    img.src = path;
  }
  return img;
}

export function preloadSprite(path: string): Promise<HTMLImageElement | null> {
  if (imageCache.has(path)) {
    return Promise.resolve(imageCache.get(path) ?? null);
  }
  return new Promise(resolve => {
    let img = sharedEls.get(path);
    const fresh = !img;
    if (!img) {
      img = new Image();
      sharedEls.set(path, img);
    }
    const el = img;
    const ok = (): void => {
      const done = (): void => {
        imageCache.set(path, el);
        resolve(el);
      };
      if (typeof el.decode === 'function') el.decode().then(done, done);
      else done();
    };
    if (el.complete && el.naturalWidth) { ok(); return; }
    el.addEventListener('load', ok, { once: true });
    el.addEventListener('error', () => { imageCache.set(path, null); resolve(null); }, { once: true });
    if (fresh) el.src = path;
  });
}

/** Every effect / sprite sheet drawn straight from code during a fight: decoded on the loading screen. */
export function battleSheetPaths(): string[] {
  const b = import.meta.env.BASE_URL;
  return ['ice_spike', 'ice_freeze', 'ward_ring', 'ice_bolt', 'ice_block', 'stone_coat', 'snowflake', 'blizzard', 'glacier_spikes', 'flurry_slash', 'wind_veil', 'adrenaline', 'smite', 'judgement', 'holy_light', 'star_bolt', 'warm_milk']
    .map(n => `${b}assets/vfx/${n}.png`).concat(`${b}assets/vfx/class_fx.webp`, `${b}assets/vfx/striker_ult.webp`, `${b}assets/vfx/frost_ult.webp`, `${b}assets/vfx/archer_ult.webp`, `${b}assets/vfx/reaper_ult.webp`, `${b}assets/vfx/vanguard_ult.webp`, `${b}assets/vfx/vanguard_earth.webp`, `${b}assets/vfx/frost_storm.webp`, `${b}assets/vfx/hits.webp`, `${b}assets/vfx/boss_fx.webp`);
}

export function getUnitAssetPath(unitId: string): string {
  return `${import.meta.env.BASE_URL}assets/units/${unitId}.png`;
}

/**
 * Heroes with a full pose set (webp in assets/heroes/{class}/), same layout as BOSS_POSE_SETS:
 * index = armor stage 0..3 (stage 3 hurt = the defeated kneel), bonus = 18+ extra poses.
 */
/** PATCH 198: one drawn set per class (cut_*.webp, all facing right). Index = armor-break stage; bonus = the ★ preview in the Cabin (victory pose, PATCH 201). */
const poseSet = (bonus: string[] = ['cut_win']) => ({
  idle: ['portrait', 'cut_hurt_b', 'cut_down', 'cut_down'],
  atk: ['cut_atk_a', 'cut_atk_b', 'cut_atk_b', 'cut_atk_b'],
  hurt: ['cut_hurt_a', 'cut_hurt_a', 'cut_hurt_b', 'cut_down'],
  bonus
});
export const HERO_POSE_SETS: Record<string, { idle: string[]; atk: string[]; hurt: string[]; bonus: string[] }> = {
  striker: poseSet(), vanguard: poseSet(), archer: poseSet(),
  frost: poseSet(), cleric: poseSet(), scythe: poseSet()
};

export function heroPosePath(cls: string, file: string): string {
  if (file === 'portrait') return `${import.meta.env.BASE_URL}assets/portraits/${cls}.png`;
  return `${import.meta.env.BASE_URL}assets/heroes/${cls}/${file}.webp`;
}

export function getCutInAssetPath(theme: string, abStage = 0, isAttack = false): string {
  const set = HERO_POSE_SETS[theme];
  if (set) {
    const st = Math.max(0, Math.min(3, abStage));
    return heroPosePath(theme, isAttack ? set.atk[st] : st >= 1 ? set.hurt[st] : set.idle[0]);
  }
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
/**
 * Bosses with a full pose set (webp in assets/bosses/b{artId}/): idle / attack / hurt per
 * armor stage, plus bonus poses. Index = armor-break stage 0..3.
 */
export const BOSS_POSE_SETS: Record<number, { idle: string[]; atk: string[]; hurt: string[]; bonus: string[] }> = {
  1: {
    idle: ['idle_0', 'idle_1', 'idle_2', 'idle_2'],
    atk: ['atk_0', 'atk_1', 'atk_2', 'atk_2'],
    hurt: ['hurt_0', 'hurt_1', 'hurt_2', 'bonus_1'],
    bonus: ['bonus_2', 'bonus_3']
  }
};

export function bossPosePath(artId: number, file: string): string {
  return `${import.meta.env.BASE_URL}assets/bosses/b${artId}/${file}.webp`;
}

export function getBossCutInAssetPath(
  stage: { artId?: number; type: string },
  abStage = 0,
  isAttack = false
): string {
  if (stage.artId && stage.artId >= 6) return `${import.meta.env.BASE_URL}assets/bosses/boss_${stage.artId}_attack.webp`;
  const set = stage.artId ? BOSS_POSE_SETS[stage.artId] : undefined;
  if (set && stage.artId) {
    const st = Math.max(0, Math.min(3, abStage));
    return bossPosePath(stage.artId, isAttack ? set.atk[st] : st >= 1 ? set.hurt[st] : set.idle[0]);
  }
  const suffix = abStage >= 1 ? `_s${Math.min(3, abStage)}${isAttack ? '_atk' : ''}` : '';
  if (stage.artId) {
    return `${import.meta.env.BASE_URL}assets/bosses/boss_${stage.artId}${suffix}.png`;
  }
  return `${import.meta.env.BASE_URL}assets/enemies/${stage.type}${suffix}.png`;
}

export const minionSheetPath = () => `${import.meta.env.BASE_URL}assets/enemies/minions-64.png`;
export const bossSheetPath = () => `${import.meta.env.BASE_URL}assets/bosses/chibi-64.png`;
export function getBossStandAssetPath(stage: { artId?: number; type: string }): string {
  if (/^(ginger|snowman|nutcracker|icequeen|krampus|realm([6-9]|10))$/.test(stage.type)) return bossSheetPath();
  if (stage.artId && stage.artId >= 6) return `${import.meta.env.BASE_URL}assets/bosses/realm-64.webp`;
  if (stage.artId) {
    return `${import.meta.env.BASE_URL}assets/bosses/boss_${stage.artId}_stand.png`;
  }
  return `${import.meta.env.BASE_URL}assets/enemies/${stage.type}_stand.png`;
}
