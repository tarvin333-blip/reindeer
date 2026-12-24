import type { MinionType, StageDef } from '../data/itemsAndStages';
import { minionSheetPath, sharedImage } from './assetLoader';
import { sheetFrame } from './chibiBoss';
import { realmKinds } from '../data/realmFoes';

/**
 * Regular monsters (PATCH 181): one animated sheet, `public/assets/enemies/minions-64.png`.
 * 14 columns x 64px like the bosses (0-3 idle, 4 rest, 5-8 wind-up, 9-11 strike, 12-13 hurt), one row per type.
 * Bodies are ~32px tall (the heroes' pixel size) and stand on row 59. All of them attack toward the LEFT.
 */
export const MINION_TYPES: MinionType[] = [
  'cookie', 'candyslime', 'snowimp', 'frostwolf', 'toysoldier',
  'ratknight', 'icewisp', 'crystalgolem', 'coalimp', 'shadowelf',
  'thornpine', 'driftyeti', 'cavehex', 'riftowl', 'forkimp',
  ...realmKinds
];
export const isMinionType = (t: string): t is MinionType => (MINION_TYPES as string[]).includes(t);

const CELL = 64, ICON = 36, OX = 16, OY = 25;

/** Small still / idle icon (Wilds map, portraits): the 36px around the body. */
export function drawMinionIcon(cv: HTMLCanvasElement, type: MinionType, frame = 0): void {
  const img = sharedImage(minionSheetPath());
  const key = `${type}|${frame}`;
  if (cv.dataset.bossKey === key) return;
  if (!img.naturalWidth) {
    img.addEventListener('load', () => drawMinionIcon(cv, type, frame), { once: true });
    return;
  }
  cv.dataset.bossKey = key;
  if (cv.width !== ICON) cv.width = cv.height = ICON;
  const c = cv.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, ICON, ICON);
  c.drawImage(img, frame * CELL + OX, MINION_TYPES.indexOf(type) * CELL + OY, ICON, ICON, 0, 0, ICON, ICON);
}

/** Battle sprite: plays idle / wind-up / strike / hurt from the wrapper classes; repaints only when the frame changes. */
export function drawMinionBattle(cv: HTMLCanvasElement, stage: StageDef, damage: number, frozen: boolean): void {
  const img = sharedImage(minionSheetPath());
  const row = MINION_TYPES.indexOf(stage.type as MinionType);
  const f = sheetFrame(cv, row, frozen);
  const key = ['minion', row, f, damage, frozen, stage.trial?.color ?? ''].join('/');
  if (cv.dataset.bossKey === key || !img.naturalWidth) return;
  cv.dataset.bossKey = key;
  if (cv.width !== CELL) cv.width = cv.height = CELL;
  delete cv.dataset.heroKey;
  cv.classList.remove('hero-sprite', 'boss-chibi');
  cv.classList.add('minion-sprite');
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, CELL, CELL);
  c.drawImage(img, f * CELL, row * CELL, CELL, CELL, 0, 0, CELL, CELL);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  if (frozen) { // trapped targets are a silhouette inside the ice
    c.fillStyle = '#2c5a86';
    c.fillRect(0, 0, CELL, CELL);
  } else if (damage > 0) {
    const cracks = [[33, 47], [32, 48], [33, 49], [34, 50], [33, 51]];
    if (damage > 1) cracks.push([39, 45], [40, 46], [39, 47], [38, 48], [28, 50], [27, 51], [28, 52]);
    for (const [x, y] of cracks) {
      c.fillStyle = '#30203e'; c.fillRect(x, y, 1, 1);
      c.fillStyle = '#fff3d6'; c.fillRect(x + 1, y, 1, 1);
    }
  }
  c.restore();
  if (stage.trial && !frozen) {
    // site guardians carry two glowing sigils
    c.fillStyle = stage.trial.color;
    for (const x of [16, 53]) { c.fillRect(x, 32, 1, 5); c.fillRect(x - 1, 33, 3, 3); c.fillRect(x, 39, 1, 1); c.fillRect(x, 41, 1, 1); }
    c.fillStyle = '#fff8cd';
    for (const x of [16, 53]) c.fillRect(x, 34, 1, 1);
  }
}
