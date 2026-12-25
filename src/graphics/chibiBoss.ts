import { stageNow } from './stageClock';
import { REALMS } from '../data/realms';
import { bossSheetPath, getBossStandAssetPath, sharedImage } from './assetLoader';
import type { StageDef } from '../data/itemsAndStages';

type Lord = 'ginger' | 'snowman' | 'nutcracker' | 'icequeen' | 'krampus';
type Kind = Lord | `realm${number}`;
export function isChibi(s: StageDef): s is StageDef & { type: Kind } {
  return (s.isBoss || !!s.captain) && (s.type.startsWith("realm") || SHEET_ROWS.includes(s.type));
}
// PATCH 179: zones 1-10 share one animated sheet (public/assets/bosses/chibi-64.png), one row per boss.
// Columns: 0-3 layered idle, 4 blink, 5-8 wind-up, 9-11 strike, 12-13 hurt. Feet stand on row 59.
const SHEET_ROWS: string[] = ['ginger', 'snowman', 'nutcracker', 'icequeen', 'krampus', 'realm6', 'realm7', 'realm8', 'realm9', 'realm10'];
export const hasBossSheet = (type: string) => SHEET_ROWS.includes(type);
const IDLE = [0, 0, 1, 2, 2, 3];
const poseClock = new WeakMap<HTMLCanvasElement, { name: string; t: number }>();

export function sheetFrame(cv: HTMLCanvasElement, row: number, frozen: boolean): number {
  const wrap = cv.parentElement?.classList;
  const now = stageNow();
  const has = (k: string) => !!wrap?.contains(k);
  const name = has('recoil-heavy') || has('recoil-light') ? 'hurt' : has('strike-b') ? 'strike' : has('cast-b') ? 'cast'
    : has('windup-b') ? 'wind' : has('return-b') ? 'return' : 'idle';
  let k = poseClock.get(cv);
  if (!k || k.name !== name) poseClock.set(cv, k = { name, t: now });
  const t = now - k.t;
  if (name === 'hurt') return t < 260 ? 12 : 13;
  if (frozen) return 0;
  if (name === 'wind') return 5 + Math.min(3, Math.floor(t / 95));
  if (name === 'cast') return 7 + Math.floor(t / 150) % 2;
  if (name === 'strike') {
    // finishers hang in the air first and land at 130 ms
    const s = [...wrap!].some(c => c.startsWith('finisher-')) ? t - 110 : t;
    return s < 0 ? 8 : s < 130 ? 9 : s < 250 ? 10 : 11;
  }
  if (name === 'return' && t < 220) return 11;
  if ((now + row * 370) % 3300 < 110) return 4;
  return IDLE[Math.floor((now + row * 130) / 210) % IDLE.length];
}

function drawSheetBoss(cv: HTMLCanvasElement, row: number, damage: number, frozen: boolean, preview?: Pose): void {
  const img = sharedImage(bossSheetPath());
  const f = preview ? { idle: 0, bob: 1, wind: 7, attack: 9, hurt: 12, blink: 4 }[preview] : sheetFrame(cv, row, frozen);
  const key = ['sheet', row, f, damage, frozen].join('/');
  if (cv.dataset.bossKey === key) return;
  cv.dataset.bossKey = key;
  // The battle stage keeps the whole 64px frame so swings fit; icons and the Wilds crop to the body.
  const battle = cv.id === 'bBossCanvas';
  const size = battle ? 64 : preview === 'attack' ? 58 : 46;
  const ox = battle ? 0 : preview === 'attack' ? 2 : 11, oy = battle ? 0 : preview === 'attack' ? 5 : 16;
  if (cv.width !== size || cv.height !== size) cv.width = cv.height = size;
  cv.classList.remove('hero-sprite');
  cv.classList.add('boss-chibi');
  delete cv.dataset.heroKey;
  const paint = () => {
    // A locked Gate card drops its key after drawing the silhouette.
    const locked = cv.dataset.locked === 'true';
    if (!locked && cv.dataset.bossKey !== key) return;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, size, size);
    c.drawImage(img, f * 64 + ox, row * 64 + oy, size, size, 0, 0, size, size);
    c.save();
    c.globalCompositeOperation = 'source-atop';
    if (locked || frozen) {
      c.fillStyle = locked ? '#000' : '#499df69c';
      c.fillRect(0, 0, size, size);
    } else if (damage > 0) {
      // armor break: cracks spread over the torso
      const cracks = [[33, 47], [32, 48], [33, 49], [34, 50], [33, 51], [32, 52]];
      if (damage > 1) cracks.push([38, 46], [39, 47], [38, 48], [37, 49], [38, 50], [28, 50], [27, 51], [28, 52], [29, 53]);
      for (const [x, y] of cracks) {
        c.fillStyle = '#30203e'; c.fillRect(x - ox, y - oy, 1, 1);
        c.fillStyle = '#fff3d6'; c.fillRect(x - ox + 1, y - oy, 1, 1);
      }
    }
    c.restore();
  };
  if (img.complete && img.naturalWidth) paint();
  else img.addEventListener('load', paint, { once: true });
}

export type Pose = 'idle' | 'bob' | 'wind' | 'attack' | 'hurt' | 'blink';
export function drawChibi(
  cv: HTMLCanvasElement,
  kind: Kind,
  damage: number,
  frozen: boolean,
  preview?: Pose,
) {
  const row = SHEET_ROWS.indexOf(kind);
  if (row >= 0) {
    drawSheetBoss(cv, row, damage, frozen, preview);
    return;
  }
  const now = performance.now(),
    wrap = cv.parentElement?.classList;
  const breath = 940;
  const pose =
    preview ??
    (wrap?.contains('recoil-heavy') || wrap?.contains('recoil-light')
      ? 'hurt'
      : wrap?.contains('strike-b') || wrap?.contains('cast-b')
        ? 'attack'
        : wrap?.contains('windup-b')
          ? 'wind'
          : frozen
            ? 'idle'
            : now % 3300 < 105
              ? 'blink'
              : now % breath < breath / 2
                ? 'idle'
                : 'bob');
  const key = [kind, damage, frozen, pose].join('/');
  if (cv.dataset.bossKey === key) return;
  cv.dataset.bossKey = key;
  {
    const realm = REALMS[Number(kind.slice(5)) - 6];
    const sprite = sharedImage(getBossStandAssetPath(realm));
    const frame = realm.artId - 6;
    const size = 64;
    if (cv.width !== size || cv.height !== size) cv.width = cv.height = size;
    cv.classList.remove('hero-sprite');
    cv.classList.add('boss-chibi');
    const paint = () => {
      // A locked Gate card drops its key after drawing the silhouette.
      const locked = cv.dataset.locked === 'true';
      if (!locked && cv.dataset.bossKey !== key) return;
      const ctx = cv.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, size, size);
      const cols = sprite.naturalWidth / size;
      const dx = pose === 'attack' ? -2 : pose === 'hurt' || pose === 'wind' ? 2 : 0;
      ctx.drawImage(sprite, frame % cols * size, Math.floor(frame / cols) * size,
        size, size, dx, pose === 'bob' ? -1 : 0, size, size);
      if (locked || frozen || pose === 'hurt') {
        ctx.save();
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = locked ? '#000' : frozen ? '#66dfff88' : '#fff9';
        ctx.fillRect(0, 0, size, size);
        ctx.restore();
      }
    };
    if (sprite.naturalWidth) paint();
    else sprite.addEventListener('load',paint,{once:true});
    return;
  }
}
