import { COLOR_GROUP_STYLE, getUnitById, getUnitColorGroup, type UnitColorGroup } from '../data/units';
import { getLoadedSprite, getUnitAssetPath } from './assetLoader';
import { px, shadeHex } from './pixelPrimitives';
import { getUnitSprite16 } from './unitSpriteCatalog';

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

/**
 * Draws a stepped 100% pixel-art gem/tile frame (NO vector arc() circles!).
 */
function drawPixelRoundedTile(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bg: string,
  rim: string,
  hi: string,
  pxStep = 2
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const p = Math.max(2, pxStep);

  // Outer stepped silhouette (cut 1 pixel-step off each corner for cozy pixel-art gem shape)
  c.fillStyle = rim;
  c.fillRect(rx + p, ry, rw - p * 2, rh);
  c.fillRect(rx, ry + p, rw, rh - p * 2);

  // Inner shaded fill
  c.fillStyle = bg;
  c.fillRect(rx + p, ry + p, rw - p * 2, rh - p * 2);

  // Top-left pixel highlight bevel (lineless shading)
  c.fillStyle = hi;
  c.fillRect(rx + p, ry + p, rw - p * 3, p);
  c.fillRect(rx + p, ry + p, p, rh - p * 3);
}

/**
 * Draws a normal unit tile on the 6x8 pixel grid.
 */
export function drawGridUnitTile(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  unitId: string,
  opts: {
    cursed?: boolean;
    overcharged?: boolean;
    fusedW?: number;
    fusedH?: number;
    pulse?: number;
  } = {}
): void {
  const u = getUnitById(unitId);
  const colStyle = COLOR_GROUP_STYLE[getUnitColorGroup(u)];
  const fw = opts.fusedW || 1;
  const fh = opts.fusedH || 1;
  const totalW = size * fw;
  const totalH = size * fh;
  const pad = 2;
  const pxStep = Math.max(2, Math.round(size / 14));

  c.save();
  c.imageSmoothingEnabled = false;

  const mult = fw * fh;
  const isPower = fw >= 2 && fh >= 2;
  const isFused = mult >= 2;
  const rimCol = opts.overcharged ? '#dfb96e' : isPower ? '#c99b44' : isFused ? shadeHex(colStyle.rim, 16) : colStyle.rim;
  const bgCol = isPower ? shadeHex(colStyle.bg, 14) : isFused ? shadeHex(colStyle.bg, 8) : colStyle.bg;
  const hiCol = shadeHex(bgCol, 22);

  drawPixelRoundedTile(
    c,
    x + pad,
    y + pad,
    totalW - pad * 2,
    totalH - pad * 2,
    bgCol,
    rimCol,
    hiCol,
    pxStep
  );

  // Subtle decorative inner energy bar for tall/wide fused blocks
  if (isFused && !isPower) {
    c.fillStyle = shadeHex(bgCol, 16);
    if (fh > fw) {
      c.fillRect(x + Math.round(totalW * 0.35), y + pad + pxStep * 2, Math.round(totalW * 0.3), totalH - pad * 2 - pxStep * 4);
    } else {
      c.fillRect(x + pad + pxStep * 2, y + Math.round(totalH * 0.35), totalW - pad * 2 - pxStep * 4, Math.round(totalH * 0.3));
    }
  }

  // Draw crisp 16x16 unit pixel sprite scaled cleanly inside (noticeably larger when fused!)
  const baseDim = Math.min(totalW, totalH);
  const spriteSz = Math.max(
    16,
    Math.round(isPower ? baseDim * 0.80 : isFused ? baseDim * 0.86 : baseDim * 0.72)
  );
  const sx = Math.round(x + (totalW - spriteSz) / 2);
  const sy = Math.round(y + (totalH - spriteSz) / 2);
  const png = getLoadedSprite(getUnitAssetPath(unitId));
  if (png) {
    c.drawImage(png, sx, sy, spriteSz, spriteSz);
  } else {
    c.drawImage(getUnitSprite16(unitId), sx, sy, spriteSz, spriteSz);
  }

  // Fused & Power Block glints + multiplier badge (x2, x3, x4, x6, x9...)
  if (isFused) {
    const gl = isPower
      ? opts.pulse && opts.pulse > 0.5
        ? '#faecc2'
        : '#dfb96e'
      : shadeHex(colStyle.accent, 24);
    c.fillStyle = gl;
    c.fillRect(x + pad + pxStep, y + pad + pxStep, pxStep * 2, pxStep);
    c.fillRect(x + totalW - pad - pxStep * 3, y + totalH - pad - pxStep * 2, pxStep * 2, pxStep);

    c.fillStyle = isPower ? '#43394f' : 'rgba(67, 57, 79, 0.88)';
    c.fillRect(x + totalW - 22, y + totalH - 13, 18, 10);
    c.fillStyle = isPower ? '#ffe380' : '#faecc2';
    c.font = '12px "Jersey 15", monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(`x${mult}`, x + totalW - 13, y + totalH - 8);
  }

  // Overcharged golden shimmer
  if (opts.overcharged) {
    c.fillStyle = '#faecc2';
    c.fillRect(x + pad + 2, y + pad + 2, 4, 4);
    c.fillRect(x + totalW - pad - 6, y + pad + 2, 4, 4);
  }

  // Cursed Lock pixel chains overlay
  if (opts.cursed) {
    const ch = getObstacleSprite16('curse', 1);
    c.drawImage(ch, x + 2, y + 2, totalW - 4, totalH - 4);
  }

  c.restore();
}

/**
 * Draws a Crash Detonator Orb (100% pixel-art pulsing crystal star orb — triggers ALL matching color-element units!).
 */
export function drawCrashOrbTile(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  unitId: string,
  tSec: number
): void {
  const u = getUnitById(unitId);
  const colStyle = COLOR_GROUP_STYLE[getUnitColorGroup(u)];
  const pulse = Math.sin(tSec * 7) * 0.5 + 0.5;
  const cx = Math.round(x + size / 2);
  const cy = Math.round(y + size / 2);
  const p = Math.max(2, Math.round(size / 14));

  c.save();
  c.imageSmoothingEnabled = false;

  // Stepped pixel diamond / star core (100% pixel art, zero vector circles!)
  const rad = Math.round(size * 0.34);
  c.fillStyle = colStyle.rim;
  c.fillRect(cx - rad, cy - p * 2, rad * 2, p * 4);
  c.fillRect(cx - p * 2, cy - rad, p * 4, rad * 2);
  c.fillRect(cx - rad + p, cy - rad + p, (rad - p) * 2, (rad - p) * 2);

  // Inner bright crystal core
  c.fillStyle = pulse > 0.5 ? shadeHex(colStyle.bg, 26) : colStyle.bg;
  c.fillRect(cx - rad + p, cy - p, (rad - p) * 2, p * 2);
  c.fillRect(cx - p, cy - rad + p, p * 2, (rad - p) * 2);
  c.fillRect(cx - p * 2, cy - p * 2, p * 4, p * 4);

  // Bright cream star sparkle center
  c.fillStyle = '#faecc2';
  c.fillRect(cx - p, cy - p, p * 2, p * 2);

  // Orbiting 2px sparkle dots
  const spOff = Math.round(rad * 0.85);
  c.fillStyle = pulse > 0.5 ? '#faecc2' : colStyle.accent;
  c.fillRect(cx - spOff, cy - spOff, p, p);
  c.fillRect(cx + spOff - p, cy + spOff - p, p, p);

  // Tiny "!" detonator mark at bottom-right
  c.fillStyle = '#43394f';
  c.fillRect(x + size - 11, y + size - 11, 9, 9);
  c.fillStyle = '#ffe380';
  c.font = '12px "Jersey 15", monospace';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('!', x + size - 6.5, y + size - 6);

  c.restore();
}

/**
 * Draws a Special Combo Rainbow Star Bomb (3x3 Nova Detonator!).
 */
export function drawStarBombTile(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  tSec: number
): void {
  const p = Math.max(2, Math.round(size / 14));
  const pulse = Math.floor(tSec * 6) % 3;
  const cols = ['#e07b67', '#dfb96e', '#a58fbc'];
  const rim = cols[pulse];
  const bg = cols[(pulse + 1) % 3];

  c.save();
  c.imageSmoothingEnabled = false;
  drawPixelRoundedTile(c, x + 2, y + 2, size - 4, size - 4, bg, rim, '#faecc2', p);

  const cx = Math.round(x + size / 2);
  const cy = Math.round(y + size / 2);
  // Crisp pixel 4-point star
  c.fillStyle = '#faecc2';
  c.fillRect(cx - p, cy - p * 4, p * 2, p * 8);
  c.fillRect(cx - p * 4, cy - p, p * 8, p * 2);
  c.fillRect(cx - p * 2, cy - p * 2, p * 4, p * 4);
  c.fillStyle = '#43394f';
  c.fillRect(cx - Math.floor(p / 2), cy - Math.floor(p / 2), p, p);
  c.restore();
}

/**
 * Draws an Enemy Obstacle on the grid with countdown / HP indicator.
 */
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
  c.save();
  c.imageSmoothingEnabled = false;

  const sp = getObstacleSprite16(type, hp, color);
  const pad = 2;
  c.drawImage(sp, Math.round(x + pad), Math.round(y + pad), Math.round(size - pad * 2), Math.round(size - pad * 2));

  if (type === 'bomb' && timer !== undefined) {
    c.fillStyle = timer <= 1 ? '#b53a46' : '#43394f';
    c.fillRect(x + size - 13, y + size - 12, 11, 10);
    c.fillStyle = '#faecc2';
    c.font = '13px "Jersey 15", monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(timer), x + size - 7.5, y + size - 6.5);
  } else if (type === 'armor') {
    // Small shield pip dots showing remaining hits
    for (let i = 0; i < hp; i++) {
      c.fillStyle = '#43394f';
      c.fillRect(x + 4 + i * 7, y + size - 8, 6, 6);
      c.fillStyle = '#dfb96e';
      c.fillRect(x + 5 + i * 7, y + size - 7, 4, 4);
    }
  }
  c.restore();
}
