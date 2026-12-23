import { COLOR_GROUP_STYLE, type UnitColorGroup } from '../data/units';
import { obstacleBlock, orbBlock, starBlock, unitBlock } from './blockArt';
import { px } from './pixelPrimitives';

export type EnemyObstacleType = import('../battle/obstacleRules').Obstacle | 'curse';

const obstacleCache: Record<string, HTMLCanvasElement> = {};

/**
 * 16x16 True Pixel Art Sprites for Enemy Obstacles & Special Orbs (no smooth vector circles!).
 */
export function getObstacleSprite16(type: EnemyObstacleType, hp = 1, color?: UnitColorGroup): HTMLCanvasElement {
  const key = `${type}_${hp}_${color ?? ''}`;
  if (obstacleCache[key]) return obstacleCache[key];

  const off = document.createElement('canvas');
  off.width = 16;
  off.height = 16;
  const c = off.getContext('2d')!;
  c.imageSmoothingEnabled = false;

  if(type==='mould'){
    // A candy mould: cream tray with a hollow in the colour it wants.
    const tone = COLOR_GROUP_STYLE[color ?? 'crimson'];
    px(c,1,2,'#7a4a3a',14,12); px(c,2,1,'#7a4a3a',12,14);
    px(c,2,3,'#f6dfc0',12,10); px(c,3,2,'#fff1dc',10,1);
    px(c,4,5,tone.rim,8,6); px(c,5,4,tone.rim,6,8);
    px(c,5,6,tone.bg,6,4); px(c,6,5,tone.bg,4,6);
    px(c,6,6,'#ffffff',2,1); px(c,2,13,'#d4a374',12,1);
  } else if (type === 'vine' || type === 'vineroot') {
    px(c,3,1,'#2f5c43',3,5); px(c,5,4,'#2f5c43',7,3); px(c,10,6,'#2f5c43',3,6);
    px(c,4,11,'#2f5c43',8,3); px(c,3,8,'#2f5c43',3,5);
    px(c,4,2,'#76b08c',1,3); px(c,6,5,'#76b08c',5,1); px(c,11,7,'#76b08c',1,4); px(c,5,12,'#76b08c',6,1);
    px(c,1,3,'#a9d9bc',3,2); px(c,12,2,'#a9d9bc',3,3); px(c,12,12,'#a9d9bc',3,2); px(c,1,13,'#a9d9bc',3,2);
    if (type === 'vineroot') {
      px(c,4,5,'#4a2c22',8,8); px(c,5,4,'#4a2c22',6,10);
      px(c,5,6,'#8a5a3c',6,5); px(c,6,5,'#b07c52',3,2);
      px(c,6,8,'#ffcf55',2,2); px(c,9,8,'#ffcf55',2,2);
      px(c,2,13,'#4a2c22',3,2); px(c,11,13,'#4a2c22',3,2);
    }
  } else if(type==='meteor'){
    // A falling star and a landing stripe at the base.
    px(c,2,1,'#301c53',12,11);
    px(c,1,3,'#301c53',14,7);
    for(let i=0;i<5;i++){
      px(c,3+i,5+i,'#ffb03b',10-2*i,1);
      px(c,6,2,'#ffcf55',4,5);
    }
    px(c,7,3,'#fff8ae',2,5);
    px(c,2,13,'#301c53',12,3);
    px(c,3,14,'#72f8ff',10,1);
  } else if (type === 'ice') {
    // Jagged crystalline frost chunk (NOT a flat square!)
    px(c, 6, 1, '#e6f2fa', 4, 2);
    px(c, 4, 3, '#c2dff2', 8, 3);
    px(c, 2, 5, '#83a8c2', 12, 6);
    px(c, 3, 11, '#5a82a1', 10, 3);
    px(c, 5, 14, '#466885', 6, 1);
    // Crystalline facets & specular glints
    px(c, 4, 4, '#e6f2fa', 3, 4);
    px(c, 7, 3, '#a9cce3', 3, 5);
    px(c, 10, 6, '#5a82a1', 3, 5);
    px(c, 6, 8, '#e6f2fa', 2, 2);
    px(c, 8, 10, '#466885', 2, 2); // Internal frost crack
  } else if (type === 'bomb') {
    // Mischievous pixel Frost-Bomb Imp with lit fuse
    px(c, 9, 1, '#f5e1a8', 2, 2); // Spark
    px(c, 8, 2, '#cf7278', 1, 2); // Fuse
    px(c, 7, 3, '#a47d63', 2, 2);
    // Roundish stepped pixel bomb body
    px(c, 5, 4, '#5a4c69', 6, 2);
    px(c, 3, 6, '#5a4c69', 10, 6);
    px(c, 5, 12, '#5a4c69', 6, 2);
    px(c, 4, 6, '#756487', 4, 3); // Highlight facet
    px(c, 5, 7, '#a58fbc', 2, 1);
    // Angry glowing eyes
    px(c, 5, 9, '#f5e1a8', 2, 2);
    px(c, 9, 9, '#f5e1a8', 2, 2);
    px(c, 6, 10, '#cf7278', 1, 1);
    px(c, 9, 10, '#cf7278', 1, 1);
  } else if (type === 'armor') {
    // Armored Lavender-Steel Slime (cracks visibly when hp === 1)
    px(c, 5, 3, '#8b7da1', 6, 2);
    px(c, 3, 5, '#74648c', 10, 7);
    px(c, 2, 9, '#5a4c69', 12, 4);
    // Metallic bevel plates
    px(c, 4, 5, '#b6a7cc', 5, 3);
    px(c, 5, 5, '#dfd4ed', 2, 2);
    // Eyes peeking through visor slit
    px(c, 4, 8, '#43394f', 8, 2);
    px(c, 5, 8, '#e6c67e', 2, 2);
    px(c, 9, 8, '#e6c67e', 2, 2);
    if (hp <= 1) {
      // Visible crack line when damaged!
      px(c, 8, 4, '#43394f', 1, 3);
      px(c, 7, 6, '#43394f', 1, 2);
      px(c, 9, 10, '#43394f', 2, 2);
    }
  } else {
    // Cursed purple pixel chains overlay
    const ch = '#6e4e8c', chL = '#a58fbc', chD = '#43394f';
    for (let i = 0; i < 14; i += 2) {
      px(c, i + 1, i + 1, chD, 2, 2);
      px(c, i + 1, i + 1, ch, 1, 1);
      px(c, 14 - i, i + 1, chD, 2, 2);
      px(c, 14 - i, i + 1, chL, 1, 1);
    }
    px(c, 6, 6, chD, 4, 4);
    px(c, 7, 7, '#cf7278', 2, 2); // Cursed seal gem
  }

  obstacleCache[key] = off;
  return off;
}

/** Blits a cached block; half-pixel snapping keeps falling blocks on the device grid. */
function blit(c: CanvasRenderingContext2D, cv: HTMLCanvasElement, x: number, y: number, w: number, h: number): void {
  c.imageSmoothingEnabled = false;
  c.drawImage(cv, Math.round(x * 2) / 2, Math.round(y * 2) / 2, w, h);
}

/** Dark corner tag with a short text (xN multiplier, bomb timer). */
function cornerTag(c: CanvasRenderingContext2D, right: number, bottom: number, text: string, fg: string, bg = '#2a2040', small = false): void {
  if (small) { // tiny cells on short screens: keep the picture visible
    c.save(); c.translate(right + 2, bottom + 2); c.scale(0.7, 0.7);
    cornerTag(c, 0, 0, text, fg, bg);
    c.restore();
    return;
  }
  c.font = '13px "Jersey 15", monospace';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const w = Math.max(12, text.length * 7 + 4);
  c.fillStyle = bg;
  c.fillRect(right - w + 1, bottom - 12, w - 2, 12);
  c.fillRect(right - w, bottom - 11, w, 10);
  c.fillStyle = fg;
  c.fillText(text, right - w / 2, bottom - 5.5);
}

/** A unit block, or a fused one spanning fusedW x fusedH cells. */
export function drawGridUnitTile(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  unitId: string,
  opts: { cursed?: boolean; overcharged?: boolean; fusedW?: number; fusedH?: number; pulse?: number } = {}
): void {
  const fw = opts.fusedW || 1;
  const fh = opts.fusedH || 1;
  blit(c, unitBlock(unitId, size, fw, fh, !!opts.overcharged, !!opts.cursed), x, y, size * fw, size * fh);
  if (fw * fh >= 2) fusedTag(c, x, y, size, fw, fh, opts.pulse ?? 0);
}
/** "x4" in the corner of a merged block (drawn again on top of a stone or ice shell). */
export function fusedTag(c: CanvasRenderingContext2D, x: number, y: number, size: number, fw: number, fh: number, pulse: number): void {
  cornerTag(c, Math.round(x + size * fw) - 3, Math.round(y + size * fh) - 4, `x${fw * fh}`, pulse > 0.5 ? '#fff4c4' : '#ffd35c');
}

/** Crash Orb: a round bauble whose rim and sparks blink. */
export function drawCrashOrbTile(c: CanvasRenderingContext2D, x: number, y: number, size: number, unitId: string, tSec: number): void {
  blit(c, orbBlock(unitId, size, Math.sin(tSec * 7) > 0), x, y, size, size);
}

/** Star Bomb (3x3 nova): the frame cycles pink, gold, violet. */
export function drawStarBombTile(c: CanvasRenderingContext2D, x: number, y: number, size: number, tSec: number): void {
  blit(c, starBlock(size, Math.floor(tSec * 6) % 3), x, y, size, size);
}

/** Enemy obstacle on a dark slate tile with its timer / hits left. */
export function drawEnemyObstacleTile(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  type: EnemyObstacleType,
  hp: number,
  timer?: number,
  color?: UnitColorGroup
): void {
  // neighbours start their idle at different beats so the pile never blinks in step
  const beat = Math.floor(performance.now() / 240 + Math.round(x / size) * 1.7);
  // ice, gears and moulds only glint now and then
  const glint = type === 'ice' || (type === 'gear' && hp > 1) || type === 'mould';
  const frame = glint ? (beat % 14 < 4 ? beat % 14 : 0) : beat % 4;
  blit(c, obstacleBlock(type, hp, size, color, timer, frame, () => getObstacleSprite16(type, hp, color)), x, y, size, size);
  if ((type === 'bomb' && timer !== undefined) || (type === 'ingot' && timer)) {
    cornerTag(c, Math.round(x + size) - 3, Math.round(y + size) - 4, String(timer), '#ffffff', timer! <= 1 ? '#d8344c' : '#2a2040', size < 34);
  } else if (type === 'armor' || type === 'snowball' || (type === 'ingot' && !timer)) {
    const d = size < 34 ? 4 : 6;
    for (let i = 0; i < hp; i++) {
      c.fillStyle = '#181428';
      c.fillRect(Math.round(x) + 3 + i * (d + 1), Math.round(y + size) - d - 4, d, d);
      c.fillStyle = '#ffd35c';
      c.fillRect(Math.round(x) + 4 + i * (d + 1), Math.round(y + size) - d - 3, d - 2, d - 2);
    }
  }
}
