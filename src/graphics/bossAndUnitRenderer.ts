import type { StageDef } from '../data/itemsAndStages';
import { DEFAULT_DECK_IDS, getUnitById } from '../data/units';
import { save } from '../state/saveStore';
import { getLoadedSprite, getUnitAssetPath } from './assetLoader';
import { px, shadeHex } from './pixelPrimitives';
import { getUnitSprite16 } from './unitSpriteCatalog';
import { drawMinion24, isMinionType } from './minionSprites';

export { getUnitSprite16 };

export function drawBoss24(
  canvasEl: HTMLCanvasElement | null,
  stageObj: StageDef | null,
  abStage = 0,
  isFrozen = false
): void {
  if (!canvasEl) return;
  const type = stageObj ? stageObj.type : 'ginger';
  // regular monsters never change between HUD updates unless stage / freeze changes: skip the repaint
  const mKey = isMinionType(type) ? `${type}|${stageObj?.trial?.color ?? ''}|${abStage}|${isFrozen ? 1 : 0}` : '';
  if (mKey && canvasEl.dataset.bossKey === mKey) return;
  canvasEl.dataset.bossKey = mKey;
  const c = canvasEl.getContext('2d', { willReadFrequently: true });
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, 24, 24);
  const eye = '#43394f';

  // Ground shadow
  px(c, 5, 22, '#7b8e9c', 14, 1);
  px(c, 6, 21, '#8a9eab', 12, 1);

  if (isMinionType(type)) {
    drawMinion24(c, type, abStage);
    if (stageObj?.trial) {
      const glow = stageObj.trial.color;
      for (const x of [2,21]) {
        px(c,x,6,glow,1,5); px(c,x-1,7,glow,3,3); px(c,x,8,'#fff8cd');
        px(c,x,12,glow); px(c,x,14,glow);
      }
      px(c,8,22,glow,8,1);
    }
  } else if (type === 'ginger') {
    // BOSS 1: ขุนพลขนมปังขิง — Muscular bronze warrior in crimson-icing armor + frosted double battle axe!
    const sk = '#c48654', skL = '#dca06e', skD = '#8f5932', red = '#b84852', ice = '#f0e8dc';
    // Flowing crimson cape behind
    px(c, 15, 11, '#943540', 6, 8); px(c, 17, 13, '#cf5d68', 4, 5);
    // Head & spiky brown hair
    px(c, 8, 4, sk, 8, 6); px(c, 9, 4, skL, 5, 2);
    px(c, 7, 2, '#754629', 10, 3); px(c, 9, 1, '#945c38', 5, 2);
    px(c, 9, 6, eye, 1, 2); px(c, 13, 6, eye, 1, 2);
    px(c, 10, 9, '#754629', 3, 1); // Fierce jaw/beard
    // Muscular torso & crimson-icing pauldrons
    px(c, 6, 10, sk, 12, 8);
    if (abStage === 0) {
      px(c, 6, 10, red, 12, 7); px(c, 5, 10, '#d49a57', 4, 4); px(c, 15, 10, '#d49a57', 4, 4);
      px(c, 7, 11, ice, 10, 1); px(c, 11, 12, ice, 2, 4); // Icing trim
      px(c, 10, 16, '#cf5d68', 4, 2); px(c, 11, 16, ice, 2, 2); // Peppermint belt
    } else if (abStage === 1) {
      px(c, 6, 11, red, 8, 6); px(c, 14, 11, skL, 4, 4); px(c, 7, 11, ice, 6, 1);
    } else {
      px(c, 7, 10, skL, 10, 5); px(c, 7, 15, red, 10, 3);
    }
    px(c, 7, 18, skD, 4, 4); px(c, 13, 18, skD, 4, 4);
    // Giant Frosted Double-Headed Battle Axe on left (facing hero!)
    px(c, 3, 4, '#8f5932', 2, 16);
    px(c, 1, 4, '#c2d8e8', 6, 6); px(c, 2, 5, '#b57b52', 4, 4); px(c, 1, 5, '#edf4fa', 1, 4);
  } else if (type === 'snowman') {
    // BOSS 2: ราชาตุ๊กตาหิมะ — Broad muscular frost giant with dark top hat + holly + crimson scarf + spiked ice mace!
    const sn = '#dde8f0', snL = '#f0f5fa', snD = '#a3b8c9';
    // Dark top hat with holly berry
    if (abStage < 2) {
      px(c, 8, 1, '#4a3f57', 8, 4); px(c, 6, 4, '#4a3f57', 12, 1);
      px(c, 13, 3, '#5d8f73', 2, 1); px(c, 14, 3, '#cf5d68', 1, 1);
    }
    // Frost-bearded head with glowing ice eyes
    px(c, 8, 5, sn, 8, 5); px(c, 9, 5, snL, 5, 2);
    px(c, 9, 7, '#64b2e8', 2, 1); px(c, 13, 7, '#64b2e8', 2, 1);
    px(c, 8, 9, snD, 8, 2);
    // Flowing crimson scarf
    if (abStage < 2) {
      px(c, 6, 10, '#b84852', 12, 2); px(c, 17, 10, '#cf5d68', 4, 3);
    }
    // Chiseled muscular icy torso + rugged fur belt
    px(c, 5, 12, sn, 14, 6); px(c, 6, 12, snL, 5, 4); px(c, 12, 12, snL, 5, 4);
    px(c, 6, 17, '#755c4d', 12, 2);
    px(c, 6, 19, snD, 4, 3); px(c, 14, 19, snD, 4, 3);
    // Giant Spiked Crystalline Ice Mace on left!
    px(c, 2, 9, '#83a8c2', 2, 11);
    px(c, 0, 5, '#a8d4f0', 6, 6); px(c, 1, 6, '#e6f4fc', 4, 4);
    px(c, 2, 4, '#e6f4fc', 2, 1); px(c, 0, 7, '#e6f4fc', 1, 2);
  } else if (type === 'nutcracker') {
    // BOSS 3: จอมพลนัทแคร็กเกอร์ — Handsome muscular officer in black shako hat + red plume + open crimson/gold coat + saber!
    const sk = '#e0b896', skL = '#f0ceb0', red = '#b8424c', gold = '#dfb96e', hat = '#43394f';
    // Tall black shako hat with red plume & gold badge
    if (abStage < 2) {
      px(c, 11, 0, '#cf5d68', 2, 2);
      px(c, 8, 2, hat, 8, 4); px(c, 7, 5, hat, 10, 1);
      px(c, 10, 3, gold, 4, 2);
    }
    // Handsome face + neat mustache
    px(c, 8, 6, sk, 8, 5); px(c, 9, 6, skL, 5, 2);
    px(c, 9, 7, eye, 1, 2); px(c, 13, 7, eye, 1, 2);
    px(c, 9, 9, '#5e4032', 6, 1); // Officer mustache!
    // Open ornate crimson-gold coat over muscular chest
    px(c, 6, 11, red, 12, 8);
    px(c, 5, 11, gold, 3, 2); px(c, 16, 11, gold, 3, 2); // Gold epaulettes
    if (abStage === 0) {
      px(c, 9, 11, sk, 6, 6); px(c, 10, 12, '#efe6d8', 4, 5); // Cross strap
      px(c, 8, 12, gold, 1, 5); px(c, 15, 12, gold, 1, 5);
    } else {
      px(c, 8, 11, skL, 8, 6);
    }
    px(c, 7, 19, '#43394f', 4, 3); px(c, 13, 19, '#43394f', 4, 3);
    // Gleaming Golden Saber pointing left!
    px(c, 0, 12, '#f5e4b3', 6, 2); px(c, 5, 11, gold, 2, 4);
  } else if (type === 'icequeen') {
    // BOSS 4: ราชินีหิมะเยือกแข็ง — Silver-blue hair + crystal ice crown + pastel-blue/lavender gown + floating ice blades!
    const hair = '#d2e4f0', hairD = '#9eb8cc', sk = '#f2d8c9', gown = '#8fb8d9', lav = '#b4a0cc';
    // Flowing silver-blue hair behind
    px(c, 6, 5, hairD, 13, 12); px(c, 15, 7, hair, 5, 9);
    // Crystalline ice crown
    px(c, 8, 2, '#a8d4f0', 8, 3); px(c, 11, 1, '#e6f4fc', 2, 2);
    px(c, 8, 1, '#e6f4fc', 1, 2); px(c, 15, 1, '#e6f4fc', 1, 2);
    // Face & frost-blue eyes
    px(c, 8, 5, sk, 8, 5); px(c, 7, 5, hair, 2, 4); px(c, 15, 5, hair, 2, 4);
    px(c, 9, 7, '#4d92c4', 1, 2); px(c, 13, 7, '#4d92c4', 1, 2);
    // Ornate frost-lavender gown & fur cape
    if (abStage === 0) {
      px(c, 6, 10, '#edf4fa', 12, 2);
      px(c, 7, 12, gown, 10, 9); px(c, 9, 12, lav, 6, 8); px(c, 11, 13, '#e6f4fc', 2, 4);
    } else if (abStage === 1) {
      px(c, 7, 11, sk, 10, 3); px(c, 7, 13, gown, 10, 8); px(c, 9, 14, lav, 6, 6);
    } else {
      px(c, 7, 11, sk, 10, 5); px(c, 7, 16, lav, 10, 5);
    }
    // Floating razor-sharp ice blades on left!
    px(c, 1, 6, '#e6f4fc', 4, 2); px(c, 0, 10, '#a8d4f0', 5, 2); px(c, 2, 14, '#e6f4fc', 3, 2);
  } else {
    // BOSS 5: จอมมารแครมปัส — Muscular horned demon lord with massive curved dark-gold horns + crimson fur cloak + frost-flame hammer!
    const sk = '#b88d76', skL = '#d4a992', skD = '#855f4c', cloak = '#8f3640', horn = '#8c7246';
    // Massive curved dark-gold horns
    px(c, 4, 2, horn, 4, 2); px(c, 6, 3, '#c4a468', 3, 3);
    px(c, 16, 2, horn, 4, 2); px(c, 15, 3, '#c4a468', 3, 3);
    // Fierce dark-haired head & glowing amber eyes
    px(c, 7, 4, '#3d3347', 10, 3);
    px(c, 8, 6, sk, 8, 5); px(c, 9, 7, '#f5c25b', 2, 1); px(c, 13, 7, '#f5c25b', 2, 1);
    px(c, 9, 9, '#3d3347', 6, 2);
    // Tattered crimson fur cloak & heavily muscular torso with iron chains
    px(c, 15, 11, cloak, 6, 9);
    px(c, 5, 11, sk, 14, 8); px(c, 6, 12, skL, 5, 4); px(c, 12, 12, skL, 5, 4);
    if (abStage < 2) {
      px(c, 5, 11, '#54475e', 4, 3); px(c, 15, 11, '#54475e', 4, 3); // Pauldrons
      px(c, 7, 14, '#7c748a', 10, 1); // Iron chest chain!
    }
    px(c, 6, 18, '#4a3d52', 12, 4);
    // Frost-Flame Warhammer on left!
    px(c, 2, 6, '#75503a', 2, 14);
    px(c, 0, 2, '#7ec2f0', 6, 5); px(c, 1, 3, '#54475e', 4, 3); px(c, 2, 1, '#e6f4fc', 2, 2);
  }

  if (isFrozen) {
    // frozen solid: flat dark-ice silhouette (the Deep Freeze crystal is drawn in front, see freezeFx.ts)
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = '#2c5a86';
    c.fillRect(0, 0, 24, 24);
    c.restore();
  }
}

export function getDeckUnitIdForTier(tier: number): string {
  const idx = Math.max(0, Math.min(4, tier - 1));
  return save.deck[idx] || DEFAULT_DECK_IDS[idx];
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

  const unitId = getDeckUnitIdForTier(tier);
  const u = getUnitById(unitId);
  const isSuper = tier >= 6;

  // Stepped pixel medallion backdrop (golden halo ring for Tier 6 Super Crown!)
  c.fillStyle = isSuper ? '#dfb96e' : u.rim;
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = isSuper ? '#f5e1a8' : u.bg;
  c.beginPath(); c.arc(0, 0, Math.max(4, r - 3), 0, Math.PI * 2); c.fill();
  c.fillStyle = shadeHex(isSuper ? '#f5e1a8' : u.bg, 16);
  c.beginPath(); c.arc(-r * 0.22, -r * 0.22, Math.max(2, r * 0.45), 0, Math.PI * 2); c.fill();

  const drawSz = Math.max(16, Math.round(r * 1.48));
  c.imageSmoothingEnabled = false;
  const pngSprite = getLoadedSprite(getUnitAssetPath(unitId));
  if (pngSprite) {
    c.drawImage(pngSprite, -Math.round(drawSz / 2), -Math.round(drawSz / 2), drawSz, drawSz);
  } else {
    const sp = getUnitSprite16(unitId);
    c.drawImage(sp, -Math.round(drawSz / 2), -Math.round(drawSz / 2), drawSz, drawSz);
  }

  if (r >= 15) {
    const bx = Math.round(r * 0.44), by = Math.round(r * 0.44);
    c.fillStyle = isSuper ? '#a37b36' : u.rim;
    c.fillRect(bx - 5, by - 5, 10, 10);
    c.fillStyle = '#efe6d8';
    c.font = '13px "Jersey 15", monospace';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(isSuper ? '★' : String(tier), bx + 0.5, by + 0.5);
  }
  c.restore();
}
