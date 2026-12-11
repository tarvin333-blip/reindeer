import type { StageDef } from '../data/itemsAndStages';
import { UNIT_STYLES, type UnitStyleKey } from '../data/units';
import { save } from '../state/saveStore';
import { getLoadedSprite, getUnitAssetPath } from './assetLoader';
import { px, shadeHex } from './pixelPrimitives';

export function drawBoss24(
  canvasEl: HTMLCanvasElement | null,
  stageObj: StageDef | null,
  abStage = 0,
  isFrozen = false
): void {
  if (!canvasEl) return;
  const c = canvasEl.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, 24, 24);
  const type = stageObj ? stageObj.type : 'ginger';
  const eye = '#43394f';

  px(c, 5, 22, '#7b8e9c', 14, 1);
  px(c, 6, 21, '#8a9eab', 12, 1);

  if (type === 'ginger') {
    const ck = '#c48654', ckL = '#dca06e', ckD = '#945f36', ice = '#efe6d8';
    px(c, 7, 4, ck, 10, 8); px(c, 6, 5, ck, 12, 6); px(c, 8, 4, ckL, 6, 2);
    px(c, 9, 7, eye, 1, 2); px(c, 14, 7, eye, 1, 2); px(c, 10, 10, '#cf7278', 4, 1);
    px(c, 4, 12, ck, 16, 4); px(c, 6, 12, ck, 12, 7); px(c, 6, 18, ckD, 12, 1);
    px(c, 7, 19, ckD, 4, 3); px(c, 13, 19, ckD, 4, 3);
    if (abStage === 0) {
      px(c, 7, 13, ice, 10, 1); px(c, 11, 14, '#cf7278', 2, 2); px(c, 11, 16, '#7ea890', 2, 2);
      px(c, 4, 13, ice, 2, 2); px(c, 18, 13, ice, 2, 2);
    } else if (abStage === 1) {
      px(c, 7, 13, ice, 6, 1); px(c, 11, 15, '#cf7278', 2, 2);
      px(c, 14, 13, ckD, 2, 3); px(c, 8, 6, ckD, 2, 1);
    } else {
      px(c, 8, 5, ckD, 2, 3); px(c, 14, 13, ckD, 3, 4); px(c, 16, 12, '#9eb2c0', 2, 2);
    }
  } else if (type === 'snowman') {
    const sn = '#ece5da', snL = '#f5eee0', snD = '#c7bfb2';
    if (abStage < 2) {
      px(c, 8, 2, '#5a4d66', 8, 4); px(c, 6, 5, '#5a4d66', 12, 1); px(c, 8, 4, '#cf7278', 8, 1);
    }
    px(c, 7, 6, sn, 10, 6); px(c, 8, 6, snL, 6, 2); px(c, 7, 11, snD, 10, 1);
    px(c, 9, 8, eye, 1, 2); px(c, 14, 8, eye, 1, 2);
    px(c, 11, 9, '#e08b4f', 4, 1);
    if (abStage === 0) px(c, 6, 12, '#cf7278', 12, 2);
    else if (abStage === 1) px(c, 6, 12, '#cf7278', 8, 2);
    px(c, 5, 13, sn, 14, 8); px(c, 6, 14, snL, 6, 4); px(c, 5, 20, snD, 14, 2);
    px(c, 11, 15, eye, 2, 1); px(c, 11, 18, eye, 2, 1);
  } else if (type === 'yeti') {
    const fur = '#dce5eb', furL = '#edf2f5', furD = '#9eb2c0', face = '#83a8c2';
    px(c, 5, 3, '#dfb96e', 2, 4); px(c, 17, 3, '#dfb96e', 2, 4);
    px(c, 6, 5, fur, 12, 7); px(c, 7, 5, furL, 8, 2);
    px(c, 8, 7, face, 8, 4); px(c, 9, 8, eye, 1, 2); px(c, 14, 8, eye, 1, 2);
    px(c, 4, 12, fur, 16, 8); px(c, 5, 12, furL, 6, 4); px(c, 4, 19, furD, 16, 2);
    if (abStage === 0) { px(c, 6, 13, '#cf7278', 12, 5); px(c, 11, 13, '#dfb96e', 2, 5); }
    else if (abStage === 1) { px(c, 6, 14, '#cf7278', 8, 4); px(c, 14, 14, '#e89ba3', 2, 2); }
    else { px(c, 7, 17, '#cf7278', 10, 2); px(c, 15, 8, '#7ea8cc', 1, 2); }
    px(c, 6, 20, furD, 4, 2); px(c, 14, 20, furD, 4, 2);
  } else {
    const sk = '#77628f', skL = '#a58fbc', skD = '#534266';
    px(c, 4, 2, '#aecbe0', 2, 5); px(c, 3, 2, '#e6f0f7', 1, 3);
    px(c, 18, 2, '#aecbe0', 2, 5); px(c, 20, 2, '#e6f0f7', 1, 3);
    px(c, 6, 5, sk, 12, 7); px(c, 7, 5, skL, 6, 2);
    px(c, 9, 8, '#eed59e', 1, 2); px(c, 14, 8, '#eed59e', 1, 2);
    px(c, 8, 10, '#efe6d8', 8, 2);
    px(c, 4, 12, sk, 16, 8); px(c, 4, 19, skD, 16, 2);
    if (abStage === 0) {
      px(c, 5, 12, '#cf7278', 14, 7); px(c, 5, 12, '#efe6d8', 14, 1); px(c, 11, 13, '#dfb96e', 2, 6);
    } else if (abStage === 1) {
      px(c, 5, 13, '#cf7278', 9, 6); px(c, 14, 13, skL, 4, 4);
    } else {
      px(c, 7, 13, skL, 10, 4); px(c, 6, 17, '#cf7278', 12, 2);
    }
    px(c, 6, 20, skD, 4, 2); px(c, 14, 20, skD, 4, 2);
  }

  if (isFrozen) {
    c.fillStyle = 'rgba(131, 168, 194, 0.48)';
    c.fillRect(4, 3, 16, 19);
    px(c, 6, 5, '#e6f0f7', 3, 2); px(c, 15, 14, '#e6f0f7', 3, 2);
  }
}

const unitSpriteCache: Record<string, HTMLCanvasElement> = {};

export function getUnitSprite16(styleKey: UnitStyleKey, tier: number): HTMLCanvasElement {
  const key = `${styleKey}_${tier}`;
  if (unitSpriteCache[key]) return unitSpriteCache[key];

  const off = document.createElement('canvas');
  off.width = 16;
  off.height = 16;
  const c = off.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  const eye = '#43394f';

  if (tier === 3) {
    const fur = styleKey === 'girls' ? '#c98d63' : '#b57445';
    const furL = shadeHex(fur, 22), furD = shadeHex(fur, -26);
    const ant = '#6e472d', antL = '#8c5e3f', chest = '#edd2a6', hoof = '#e8cf9e';
    px(c, 6, 1, ant, 1, 4); px(c, 5, 2, antL, 1, 2); px(c, 7, 3, ant, 2, 2);
    px(c, 11, 1, ant, 1, 4); px(c, 12, 2, antL, 1, 2); px(c, 9, 3, ant, 2, 2);
    px(c, 8, 5, fur, 5, 4); px(c, 12, 6, furD, 2, 2);
    px(c, 10, 6, eye, 1, 1);
    if (styleKey === 'girls') px(c, 9, 7, '#e396a0', 1, 1);
    px(c, 4, 8, fur, 8, 4); px(c, 5, 8, furL, 5, 1);
    px(c, 10, 9, chest, 2, 2); px(c, 3, 9, furD, 1, 2);
    px(c, 4, 12, fur, 2, 2); px(c, 4, 14, hoof, 2, 1);
    px(c, 7, 12, furD, 1, 2); px(c, 7, 14, hoof, 1, 1);
    px(c, 9, 12, fur, 2, 2); px(c, 9, 14, hoof, 2, 1);
    px(c, 11, 12, furD, 1, 2); px(c, 11, 14, hoof, 1, 1);
  } else if (tier === 1) {
    const ck = '#c48654', ckL = '#dca272', ckD = '#915c34';
    px(c, 5, 3, ck, 6, 5); px(c, 6, 3, ckL, 4, 1);
    px(c, 6, 5, eye, 1, 1); px(c, 9, 5, eye, 1, 1);
    px(c, 3, 8, ck, 10, 2); px(c, 5, 8, ck, 6, 5);
    px(c, 5, 13, ckD, 2, 2); px(c, 9, 13, ckD, 2, 2);
    px(c, 7, 9, styleKey === 'girls' ? '#e396a0' : '#cf7278', 2, 1);
    px(c, 7, 11, '#7ea890', 2, 1);
  } else if (tier === 2) {
    px(c, 6, 1, '#537a64', 4, 2); px(c, 4, 3, '#7ea890', 8, 3);
    px(c, 3, 5, '#efe6d8', 10, 1);
    px(c, 5, 6, '#f6decb', 6, 4); px(c, 6, 7, eye, 1, 2); px(c, 9, 7, eye, 1, 2);
    px(c, 4, 10, '#7ea890', 8, 4); px(c, 7, 10, '#dfb96e', 2, 4);
    px(c, 5, 14, '#537a64', 2, 1); px(c, 9, 14, '#537a64', 2, 1);
  } else if (tier === 4) {
    if (styleKey === 'mascots') {
      px(c, 4, 3, '#5c7c99', 8, 10); px(c, 5, 2, '#83a8c2', 6, 2);
      px(c, 5, 7, '#efe6d8', 6, 6); px(c, 6, 5, eye, 1, 2); px(c, 9, 5, eye, 1, 2);
      px(c, 7, 7, '#dfb96e', 2, 1); px(c, 5, 13, '#dfb96e', 2, 2); px(c, 9, 13, '#dfb96e', 2, 2);
    } else {
      px(c, 4, 2, '#83a8c2', 8, 4); px(c, 6, 1, '#e6f0f7', 4, 2);
      px(c, 5, 6, '#f6decb', 6, 4); px(c, 6, 7, eye, 1, 2); px(c, 9, 7, eye, 1, 2);
      px(c, 4, 10, '#557994', 8, 5); px(c, 6, 10, '#b1cee3', 4, 4);
    }
  } else if (tier === 5) {
    if (styleKey === 'mascots') {
      px(c, 5, 1, '#584c66', 6, 3); px(c, 4, 3, '#cf7278', 8, 1);
      px(c, 5, 4, '#efe6d8', 6, 4); px(c, 6, 5, eye, 1, 1); px(c, 9, 5, eye, 1, 1);
      px(c, 7, 6, '#e08b4f', 3, 1); px(c, 4, 8, '#cf7278', 8, 1);
      px(c, 4, 9, '#efe6d8', 8, 6); px(c, 7, 11, eye, 2, 1);
    } else {
      px(c, 4, 2, '#a58fbc', 8, 4); px(c, 6, 1, '#dfb96e', 4, 2);
      px(c, 5, 6, '#f6decb', 6, 4); px(c, 6, 7, eye, 1, 2); px(c, 9, 7, eye, 1, 2);
      px(c, 3, 10, '#77628f', 10, 5); px(c, 6, 10, '#dfb96e', 4, 4);
    }
  } else {
    px(c, 4, 1, '#cf7278', 8, 4); px(c, 3, 4, '#efe6d8', 10, 2); px(c, 11, 1, '#efe6d8', 2, 2);
    px(c, 5, 6, '#f6decb', 6, 4); px(c, 6, 7, eye, 1, 1); px(c, 9, 7, eye, 1, 1);
    if (styleKey === 'boys') px(c, 5, 9, '#efe6d8', 6, 2);
    px(c, 3, 10, '#cf7278', 10, 5); px(c, 7, 10, '#dfb96e', 2, 5);
    px(c, 3, 14, '#efe6d8', 10, 1);
  }

  unitSpriteCache[key] = off;
  return off;
}

export function drawUnitToken(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  tier: number,
  isIce: boolean,
  scale = 1
): void {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(scale, scale);

  if (isIce) {
    const s = Math.round(r * 0.92);
    c.fillStyle = '#557994'; c.fillRect(-s, -s, s * 2, s * 2);
    c.fillStyle = '#83a8c2'; c.fillRect(-s + 2, -s + 2, s * 2 - 4, s * 2 - 4);
    c.fillStyle = '#c2dff2'; c.fillRect(-s + 4, -s + 4, s - 2, s - 4);
    c.fillStyle = '#e6f0f7'; c.fillRect(-s + 5, -s + 5, 4, 4);
    c.restore();
    return;
  }

  const sk: UnitStyleKey = save.deck[tier - 1] || 'mascots';
  const u = UNIT_STYLES[sk][tier - 1];

  c.fillStyle = u.rim;
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = u.bg;
  c.beginPath(); c.arc(0, 0, Math.max(4, r - 3), 0, Math.PI * 2); c.fill();
  c.fillStyle = shadeHex(u.bg, 16);
  c.beginPath(); c.arc(-r * 0.22, -r * 0.22, Math.max(2, r * 0.45), 0, Math.PI * 2); c.fill();

  const drawSz = Math.max(16, Math.round(r * 1.48));
  c.imageSmoothingEnabled = false;
  const pngSprite = getLoadedSprite(getUnitAssetPath(sk, tier));
  if (pngSprite) {
    c.drawImage(pngSprite, -Math.round(drawSz / 2), -Math.round(drawSz / 2), drawSz, drawSz);
  } else {
    const sp = getUnitSprite16(sk, tier);
    c.drawImage(sp, -Math.round(drawSz / 2), -Math.round(drawSz / 2), drawSz, drawSz);
  }

  if (r >= 15) {
    const bx = Math.round(r * 0.44), by = Math.round(r * 0.44);
    c.fillStyle = u.rim; c.fillRect(bx - 5, by - 5, 10, 10);
    c.fillStyle = '#efe6d8';
    c.font = '700 8px "Press Start 2P", monospace';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(tier), bx + 0.5, by + 0.5);
  }
  c.restore();
}
