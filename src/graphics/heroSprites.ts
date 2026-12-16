// Full pixel-art battle sprites for hero classes (64x64 frames, facing RIGHT).
// Classes without a set keep the procedural 24px hero from heroRenderer.ts.
import { drawHero24, type HeroRenderOptions } from './heroRenderer';
import { save } from '../state/saveStore';

interface HeroSpriteSet {
  file: string;
  idle: number[];      // frame indices of the idle loop
  idleMs: number;      // ms per idle frame
  atk: number;
  hurt: number;
}

const FRAME = 64;
const SETS: Record<string, HeroSpriteSet> = {
  frost: { file: 'assets/sprites/frost.png', idle: [0, 1, 2, 3], idleMs: 170, atk: 5, hurt: 6 }
};

const cache = new Map<string, HTMLImageElement>();

function sheet(classId: string): HTMLImageElement | null {
  const set = SETS[classId];
  if (!set) return null;
  let img = cache.get(classId);
  if (!img) {
    img = new Image();
    img.src = `${import.meta.env.BASE_URL}${set.file}`;
    cache.set(classId, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

export function heroSpritePath(classId: string): string | null {
  const set = SETS[classId];
  return set ? `${import.meta.env.BASE_URL}${set.file}` : null;
}

/** Draws the battle hero: sprite set when the class has one (and it is loaded), otherwise the 24px hero. */
export function drawBattleHero(canvasEl: HTMLCanvasElement | null, opts: HeroRenderOptions = {}): void {
  if (!canvasEl) return;
  const classId = opts.classId || save.classId;
  const set = SETS[classId];
  const img = set ? sheet(classId) : null;
  if (!set || !img) {
    if (canvasEl.width !== 24) { canvasEl.width = 24; canvasEl.height = 24; canvasEl.classList.remove('hero-sprite'); }
    drawHero24(canvasEl, opts);
    return;
  }
  if (canvasEl.width !== FRAME) { canvasEl.width = FRAME; canvasEl.height = FRAME; canvasEl.classList.add('hero-sprite'); }
  const c = canvasEl.getContext('2d');
  if (!c) return;
  const hurt = !!canvasEl.closest('.recoil-p');
  const frame = opts.swing ? set.atk
    : hurt ? set.hurt
    : set.idle[Math.floor(performance.now() / set.idleMs) % set.idle.length];
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, FRAME, FRAME);
  c.save();
  if (opts.flipX) { c.translate(FRAME, 0); c.scale(-1, 1); }
  c.drawImage(img, frame * FRAME, 0, FRAME, FRAME, 0, 0, FRAME, FRAME);
  c.restore();
}

// Small 32x32 map sprites (Wilds + village): frame 0 = rest, frame 1 = bob/up, facing RIGHT.
const MAP_SETS: Record<string, string> = { frost: 'assets/sprites/frost_map.png' };
const mapCache = new Map<string, HTMLImageElement>();

function mapSheet(classId: string): HTMLImageElement | null {
  const file = MAP_SETS[classId];
  if (!file) return null;
  let img = mapCache.get(classId);
  if (!img) {
    img = new Image();
    img.src = `${import.meta.env.BASE_URL}${file}`;
    mapCache.set(classId, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

/** Key part for sprite caches: changes once the class's map sprite has loaded. */
export function mapHeroReady(classId: string = save.classId): string {
  return MAP_SETS[classId] ? (mapSheet(classId) ? 'map1' : 'map0') : '';
}

/** Draws the map hero into a cache canvas (resizes it to 32 for sprite classes, 24 otherwise). */
export function drawMapHero(canvasEl: HTMLCanvasElement, bob: boolean): void {
  const img = mapSheet(save.classId);
  if (!img) {
    canvasEl.width = canvasEl.height = 24;
    drawHero24(canvasEl, { abStage: 0, bob });
    return;
  }
  canvasEl.width = canvasEl.height = 32;
  const c = canvasEl.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.drawImage(img, bob ? 32 : 0, 0, 32, 32, 0, 0, 32, 32);
}
