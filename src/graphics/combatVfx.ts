/**
 * Crisp Full-Stage Pixel-Art Combat & Ultimate Skill VFX
 * Rendered on #stageVfxCanvas (240x120 integer pixel grid, imageSmoothingEnabled = false)
 * directly over the Hero & Boss sprites in #battleStage!
 */

export type CombatVfxType =
  | 'slash'
  | 'pierce'
  | 'smash'
  | 'magic'
  | 'heal'
  | 'shield'
  | 'boss_hit'
  | 'frost_skill'
  | 'cleric_skill'
  | 'striker_skill'
  | 'vanguard_skill';

interface ActiveVfx {
  target: 'hero' | 'boss';
  type: CombatVfxType;
  t0: number;
  dur: number;
}

const W = 240;
const H = 120;
const HERO_X = 58;
const BOSS_X = 182;
const CENTER_Y = 74;
const GROUND_Y = 104;

let activeEffects: ActiveVfx[] = [];
let rafId = 0;

function getStageCtx(): CanvasRenderingContext2D | null {
  const cv = document.getElementById('stageVfxCanvas') as HTMLCanvasElement | null;
  if (!cv) return null;
  const cx = cv.getContext('2d');
  if (cx) cx.imageSmoothingEnabled = false;
  return cx;
}

export function warmUpStageVfx(): void {
  const cx = getStageCtx();
  if (!cx) return;
  cx.clearRect(0, 0, W, H);
}

export function clearStageVfx(): void {
  activeEffects = [];
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  const cx = getStageCtx();
  if (cx) cx.clearRect(0, 0, W, H);
}

export function spawnCombatVfx(
  target: 'hero' | 'boss',
  type: CombatVfxType,
  durationMs = 520
): void {
  activeEffects.push({
    target,
    type,
    t0: performance.now(),
    dur: Math.max(240, durationMs)
  });
  if (!rafId) {
    rafId = requestAnimationFrame(tickVfx);
  }
}

function tickVfx(now: number): void {
  const cx = getStageCtx();
  if (!cx) {
    activeEffects = [];
    rafId = 0;
    return;
  }
  cx.clearRect(0, 0, W, H);
  cx.imageSmoothingEnabled = false;

  const next: ActiveVfx[] = [];
  for (const fx of activeEffects) {
    const p = (now - fx.t0) / fx.dur;
    if (p >= 1) continue;
    next.push(fx);
    const clampedP = Math.max(0, Math.min(1, p));
    const tx = fx.target === 'hero' ? HERO_X : BOSS_X;
    const ty = CENTER_Y;

    cx.save();
    switch (fx.type) {
      case 'frost_skill':
        drawFrostWaveUltimate(cx, clampedP);
        break;
      case 'cleric_skill':
        drawClericWingsHealUltimate(cx, clampedP);
        break;
      case 'striker_skill':
        drawStrikerFlurryUltimate(cx, clampedP);
        break;
      case 'vanguard_skill':
        drawVanguardHammerUltimate(cx, clampedP);
        break;
      case 'slash':
        drawPixelSlash(cx, tx, ty, clampedP, false);
        break;
      case 'boss_hit':
        drawPixelSlash(cx, tx, ty, clampedP, true);
        break;
      case 'pierce':
        drawPixelPierce(cx, tx, ty, clampedP);
        break;
      case 'smash':
        drawPixelSmash(cx, tx, ty, clampedP);
        break;
      case 'magic':
        drawPixelIceSpikes(cx, tx, clampedP);
        break;
      case 'heal':
        drawPixelHealBeams(cx, tx, clampedP, false);
        break;
      case 'shield':
        drawPixelShield(cx, tx, ty, clampedP);
        break;
    }
    cx.restore();
  }

  activeEffects = next;
  if (activeEffects.length > 0) {
    rafId = requestAnimationFrame(tickVfx);
  } else {
    rafId = 0;
  }
}

function px(cx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string): void {
  cx.fillStyle = col;
  cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/**
 * Draw a crisp jagged pixel-art ice crystal pillar erupting upward from (baseX, baseY).
 */
function drawIceCrystalPillar(
  cx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  maxH: number,
  halfW: number,
  grow: number
): void {
  if (grow <= 0.02) return;
  const h = Math.max(4, Math.round(maxH * grow));
  const topY = baseY - h;

  // Stepped pixel pyramid/crystal silhouette
  for (let row = 0; row < h; row += 2) {
    const frac = row / Math.max(1, h); // 0 = tip, 1 = base
    const w = Math.max(2, Math.round((frac < 0.35 ? frac / 0.35 : 1 - (frac - 0.35) * 0.25) * halfW * 2));
    const x0 = Math.round(baseX - w / 2);
    const y0 = topY + row;
    // Deep ice navy outline
    px(cx, x0 - 1, y0, w + 2, 2, '#244b73');
    // Main glacier cyan body
    px(cx, x0, y0, w, 2, '#73ccf5');
    // Bright right facet
    if (w >= 4) {
      px(cx, x0 + Math.floor(w * 0.45), y0, Math.ceil(w * 0.55), 2, '#b9eeff');
    }
    // Crisp white specular highlight along leading edge
    px(cx, x0 + 1, y0, Math.max(1, Math.floor(w * 0.22)), 2, '#f4fcff');
  }
  // Sharp crystal tip pixel
  px(cx, baseX - 1, topY - 2, 2, 2, '#ffffff');
}

/**
 * FROST MAGE ULTIMATE — Sweeping wave of jagged pixel-art ice crystal pillars
 * erupting from the ground across the arena to impale & freeze the boss!
 */
function drawFrostWaveUltimate(cx: CanvasRenderingContext2D, p: number): void {
  const fade = p < 0.78 ? 1 : (1 - p) / 0.22;
  cx.globalAlpha = Math.max(0, fade);

  // Chilling ground frost wave streak
  const waveHeadX = HERO_X + 16 + Math.min(1, p * 1.65) * 145;
  px(cx, HERO_X + 12, GROUND_Y - 2, Math.max(4, waveHeadX - (HERO_X + 12)), 4, 'rgba(147, 218, 250, 0.55)');
  px(cx, HERO_X + 16, GROUND_Y - 1, Math.max(2, waveHeadX - (HERO_X + 16)), 2, '#e6f9ff');

  // 7 sequential ice pillars erupting out of the ground from hero -> boss!
  const pillars = [
    { x: 82, h: 24, w: 6, delay: 0.0 },
    { x: 102, h: 34, w: 7, delay: 0.08 },
    { x: 124, h: 42, w: 8, delay: 0.16 },
    { x: 146, h: 52, w: 9, delay: 0.24 },
    { x: 168, h: 64, w: 11, delay: 0.32 },
    { x: 186, h: 74, w: 13, delay: 0.38 },
    { x: 204, h: 50, w: 9, delay: 0.44 }
  ];

  for (const pil of pillars) {
    const localP = (p - pil.delay) / 0.22;
    if (localP <= 0) continue;
    const grow = localP < 1 ? Math.sin(localP * (Math.PI / 2)) : 1;
    drawIceCrystalPillar(cx, pil.x, GROUND_Y, pil.h, pil.w, grow);
  }

  // Crystalline frost burst & snowflakes around the boss on impact
  if (p > 0.36) {
    const bp = Math.min(1, (p - 0.36) / 0.64);
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + bp * 1.4;
      const dist = 10 + bp * 36;
      const sx = BOSS_X + Math.cos(ang) * dist;
      const sy = CENTER_Y - 4 + Math.sin(ang) * dist * 0.72;
      px(cx, sx, sy, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2, i % 2 === 0 ? '#ffffff' : '#93ddf9');
    }
    // Pixel snowflake star above boss
    const starY = 26 - Math.round(bp * 8);
    px(cx, BOSS_X - 1, starY - 7, 2, 14, '#e6f9ff');
    px(cx, BOSS_X - 7, starY - 1, 14, 2, '#e6f9ff');
    px(cx, BOSS_X - 4, starY - 4, 2, 2, '#73ccf5');
    px(cx, BOSS_X + 2, starY + 2, 2, 2, '#73ccf5');
    px(cx, BOSS_X + 2, starY - 4, 2, 2, '#73ccf5');
    px(cx, BOSS_X - 4, starY + 2, 2, 2, '#73ccf5');
  }
}

/**
 * Basic Frost / Magic Attack: mini rising ice spikes erupting under target!
 */
function drawPixelIceSpikes(cx: CanvasRenderingContext2D, tx: number, p: number): void {
  const fade = p < 0.72 ? 1 : (1 - p) / 0.28;
  cx.globalAlpha = Math.max(0, fade);
  const spikes = [
    { dx: -18, h: 30, w: 6, delay: 0.0 },
    { dx: 0, h: 46, w: 9, delay: 0.1 },
    { dx: 18, h: 34, w: 7, delay: 0.18 }
  ];
  for (const sp of spikes) {
    const lp = Math.min(1, Math.max(0, (p - sp.delay) / 0.28));
    drawIceCrystalPillar(cx, tx + sp.dx, GROUND_Y, sp.h, sp.w, Math.sin(lp * (Math.PI / 2)));
  }
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + p * 3.2;
    const dist = 8 + p * 22;
    px(cx, tx + Math.cos(ang) * dist, CENTER_Y + Math.sin(ang) * dist * 0.7, 2, 2, i % 2 === 0 ? '#ffffff' : '#85d5f7');
  }
}

/**
 * Draw a crisp pixel-art '+' healing cross
 */
function drawPixelPlus(cx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const r = Math.max(2, Math.round(size));
  // Dark emerald outline
  px(cx, x - 2, y - r - 1, 4, r * 2 + 2, '#2d6b47');
  px(cx, x - r - 1, y - 2, r * 2 + 2, 4, '#2d6b47');
  // Vivid emerald core
  px(cx, x - 1, y - r, 2, r * 2, '#6df0a2');
  px(cx, x - r, y - 1, r * 2, 2, '#6df0a2');
  // Bright highlight center
  px(cx, x - 1, y - 1, 2, 2, '#ecfff3');
}

/**
 * Draw luminous unfurling pixel-art angel wings behind/around (cx0, cy0)
 */
function drawPixelAngelWings(cx: CanvasRenderingContext2D, cx0: number, cy0: number, spread: number): void {
  if (spread <= 0.05) return;
  const maxSpan = Math.round(44 * spread);
  // 4 layered feather tiers on both left and right sides
  const tiers = [
    { dy: -16, len: 1.0, thick: 5, lift: 14 },
    { dy: -9, len: 0.88, thick: 5, lift: 9 },
    { dy: -2, len: 0.72, thick: 4, lift: 4 },
    { dy: 5, len: 0.52, thick: 3, lift: 1 }
  ];

  for (const side of [-1, 1] as const) {
    for (const tr of tiers) {
      const segs = Math.max(3, Math.round((maxSpan * tr.len) / 4));
      for (let i = 0; i < segs; i++) {
        const f = i / Math.max(1, segs - 1);
        const fx = cx0 + side * (10 + i * 4);
        const curveY = Math.sin(f * Math.PI * 0.85) * tr.lift;
        const fy = cy0 + tr.dy - curveY;
        const th = Math.max(2, Math.round(tr.thick * (1 - f * 0.45)));
        // Emerald/gold outline
        px(cx, fx - 1, fy - 1, 5, th + 2, '#4ba877');
        // Soft mint inner feathers
        px(cx, fx, fy, 4, th, f > 0.72 ? '#fff4be' : '#b8f7d0');
        // Pure white top highlight
        px(cx, fx, fy, 3, Math.max(1, Math.floor(th * 0.45)), '#ffffff');
      }
    }
  }
}

/**
 * CLERIC ULTIMATE — Rising emerald light beams from the ground + unfurling pixel angel wings
 * + glowing green '+' crosses & golden sparkles!
 */
function drawClericWingsHealUltimate(cx: CanvasRenderingContext2D, p: number): void {
  drawPixelHealBeams(cx, HERO_X, p, true);
}

function drawPixelHealBeams(cx: CanvasRenderingContext2D, tx: number, p: number, withWings: boolean): void {
  const fade = p < 0.76 ? 1 : (1 - p) / 0.24;
  cx.globalAlpha = Math.max(0, fade);

  // 1) Radiant ground aura ring
  const ringW = Math.round(34 + Math.sin(p * Math.PI) * 16);
  px(cx, tx - ringW / 2, GROUND_Y - 2, ringW, 4, 'rgba(92, 224, 146, 0.55)');
  px(cx, tx - ringW / 2 + 4, GROUND_Y - 1, Math.max(4, ringW - 8), 2, '#e6fff0');

  // 2) Rising emerald & golden pixel light streaks shooting up from the ground!
  const beamOffsets = withWings
    ? [-24, -14, -6, 0, 7, 15, 24]
    : [-16, -7, 0, 8, 16];
  for (let i = 0; i < beamOffsets.length; i++) {
    const bx = tx + beamOffsets[i];
    const phase = (p * 1.4 + i * 0.14) % 1;
    const bh = Math.round((withWings ? 62 : 42) * Math.sin(Math.min(1, p * 1.5) * (Math.PI / 2)));
    const by = GROUND_Y - bh - Math.round(phase * 16);
    const col = i % 3 === 0 ? 'rgba(247, 230, 156, 0.72)' : 'rgba(109, 240, 162, 0.65)';
    px(cx, bx - 1, by, 3, bh, col);
    px(cx, bx, by + 2, 1, Math.max(4, bh - 4), '#f2fff7');
  }

  // 3) Unfurling pixel-art angel wings (Cleric Ultimate!)
  if (withWings) {
    const spread = Math.min(1, Math.sin(Math.min(1, p * 1.7) * (Math.PI / 2)));
    drawPixelAngelWings(cx, tx, CENTER_Y - 4, spread);
  }

  // 4) Floating emerald-green pixel '+' crosses rising upward
  const crosses = withWings
    ? [
        { dx: -26, y0: 94, spd: 56, sz: 4 },
        { dx: -10, y0: 98, spd: 68, sz: 5 },
        { dx: 12, y0: 96, spd: 62, sz: 5 },
        { dx: 28, y0: 90, spd: 52, sz: 4 },
        { dx: 0, y0: 82, spd: 58, sz: 6 }
      ]
    : [
        { dx: -16, y0: 92, spd: 44, sz: 4 },
        { dx: 0, y0: 96, spd: 52, sz: 5 },
        { dx: 16, y0: 90, spd: 46, sz: 4 }
      ];

  for (const cr of crosses) {
    drawPixelPlus(cx, tx + cr.dx, cr.y0 - p * cr.spd, cr.sz);
  }
}

/**
 * STRIKER ULTIMATE — High-speed crimson-gold dash streaks + triple katana X-slash flurry on boss!
 */
function drawStrikerFlurryUltimate(cx: CanvasRenderingContext2D, p: number): void {
  const fade = p < 0.78 ? 1 : (1 - p) / 0.22;
  cx.globalAlpha = Math.max(0, fade);

  // Speed dash afterimage streaks from hero -> boss
  if (p < 0.55) {
    const dp = p / 0.55;
    for (let i = 0; i < 5; i++) {
      const y = 52 + i * 10;
      const x0 = HERO_X + dp * 75 + (i % 2) * 10;
      const len = 34 + (i % 3) * 12;
      px(cx, x0, y, len, 3, i % 2 === 0 ? '#f2cf72' : '#ff6b78');
      px(cx, x0 + 4, y + 1, len - 8, 1, '#fff9e6');
    }
  }

  // Triple overlapping pixel slash arcs across the boss
  if (p > 0.12) drawPixelSlash(cx, BOSS_X, CENTER_Y - 6, Math.min(1, (p - 0.12) / 0.5), false);
  if (p > 0.28) drawPixelSlash(cx, BOSS_X, CENTER_Y + 4, Math.min(1, (p - 0.28) / 0.5), true);
  if (p > 0.42) drawPixelPierce(cx, BOSS_X, CENTER_Y, Math.min(1, (p - 0.42) / 0.52));
}

/**
 * VANGUARD ULTIMATE — Giant golden pixel warhammer slam on boss + radiant pixel shield on hero!
 */
function drawVanguardHammerUltimate(cx: CanvasRenderingContext2D, p: number): void {
  const fade = p < 0.8 ? 1 : (1 - p) / 0.2;
  cx.globalAlpha = Math.max(0, fade);

  // Protective pixel shield barrier on Hero
  drawPixelShield(cx, HERO_X, CENTER_Y, p);

  // Crashing golden shockwave slam on Boss
  const slamP = Math.min(1, p / 0.35);
  if (p < 0.55) {
    const hy = Math.round(10 + slamP * slamP * 56);
    // Giant pixel warhammer head
    px(cx, BOSS_X - 18, hy - 12, 36, 18, '#543b2a');
    px(cx, BOSS_X - 16, hy - 10, 32, 14, '#e6b84c');
    px(cx, BOSS_X - 14, hy - 8, 28, 5, '#fff0b3');
    // Handle
    px(cx, BOSS_X - 3, hy + 6, 6, 14, '#7d503a');
  }
  if (p > 0.28) {
    const ip = Math.min(1, (p - 0.28) / 0.72);
    drawPixelSmash(cx, BOSS_X, CENTER_Y + 8, ip);
    // Expanding ground tremor shockwave
    const sw = Math.round(24 + ip * 76);
    px(cx, BOSS_X - sw / 2, GROUND_Y - 3, sw, 4, '#f2cf72');
    px(cx, BOSS_X - sw / 2 + 6, GROUND_Y - 2, Math.max(4, sw - 12), 2, '#fff9e6');
  }
}

function drawPixelSlash(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number, reverse: boolean): void {
  const alpha = p < 0.7 ? 1 : (1 - p) / 0.3;
  cx.globalAlpha = Math.max(0, alpha);
  const outer = reverse ? '#9c3a56' : '#d6525e';
  const mid = reverse ? '#f08298' : '#f2cf72';
  const core = '#fffaf0';

  const steps = 18;
  const maxIdx = Math.min(steps, Math.floor(p * (steps + 6)));
  const minIdx = Math.max(0, Math.floor((p - 0.42) * (steps + 6)));
  for (let i = minIdx; i < maxIdx; i++) {
    const t = i / steps;
    const x = tx + (reverse ? 28 - t * 56 : -28 + t * 56);
    const curve = Math.sin(t * Math.PI) * 14;
    const y = ty - 24 + t * 48 - curve;
    const thick = Math.max(2, Math.round(Math.sin(t * Math.PI) * 6));
    px(cx, x - 1, y - 1, thick + 2, thick + 2, outer);
    px(cx, x, y, thick, thick, mid);
    px(cx, x, y, Math.max(1, thick - 2), 2, core);
  }
  for (let s = 0; s < 8; s++) {
    const ang = s * 0.8 + 0.25;
    const dist = 8 + p * 28;
    px(cx, tx + Math.cos(ang) * dist, ty + Math.sin(ang) * dist, 3, 3, s % 2 === 0 ? core : mid);
  }
}

function drawPixelPierce(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number): void {
  const alpha = p < 0.68 ? 1 : (1 - p) / 0.32;
  cx.globalAlpha = Math.max(0, alpha);
  const len = Math.round(16 + Math.min(1, p * 2.1) * 56);
  const x0 = Math.round(tx - 38 + p * 14);
  px(cx, x0, ty - 4, len, 9, '#ba954a');
  px(cx, x0 + 2, ty - 3, Math.max(4, len - 4), 7, '#f2cf72');
  px(cx, x0 + 4, ty - 1, Math.max(4, len - 8), 3, '#fffaf0');

  if (p > 0.22) {
    const r = Math.round((p - 0.22) * 26);
    const tipX = Math.min(tx + 34, x0 + len);
    px(cx, tipX - 1, ty - r, 3, r * 2 + 2, '#fffaf0');
    px(cx, tipX - r, ty - 1, r * 2 + 2, 3, '#fffaf0');
    px(cx, tipX - Math.round(r * 0.7), ty - Math.round(r * 0.7), 3, 3, '#f2cf72');
    px(cx, tipX + Math.round(r * 0.7), ty + Math.round(r * 0.7), 3, 3, '#f2cf72');
    px(cx, tipX + Math.round(r * 0.7), ty - Math.round(r * 0.7), 3, 3, '#f2cf72');
    px(cx, tipX - Math.round(r * 0.7), ty + Math.round(r * 0.7), 3, 3, '#f2cf72');
  }
}

function drawPixelSmash(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number): void {
  const alpha = p < 0.68 ? 1 : (1 - p) / 0.32;
  cx.globalAlpha = Math.max(0, alpha);
  const r = Math.round(6 + p * 32);
  for (let a = 0; a < 22; a++) {
    const ang = (a / 22) * Math.PI * 2;
    const rx = tx + Math.cos(ang) * r;
    const ry = ty + 4 + Math.sin(ang) * (r * 0.68);
    px(cx, rx - 1, ry - 1, 4, 4, a % 2 === 0 ? '#f2cf72' : '#d68954');
  }
  if (p < 0.45) {
    const s = Math.round((1 - p / 0.45) * 16);
    px(cx, tx - s, ty - s + 4, s * 2, s * 2, '#fff9e6');
  }
  for (let i = 0; i < 8; i++) {
    const dx = (i - 3.5) * 9;
    const bx = tx + dx * p * 1.45;
    const by = ty + 8 - Math.sin(p * Math.PI) * (18 + (i % 3) * 8) + p * 14;
    px(cx, bx, by, 4, 4, i % 2 === 0 ? '#ba954a' : '#f2cf72');
  }
}

function drawPixelShield(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number): void {
  const alpha = p < 0.74 ? 1 : (1 - p) / 0.26;
  cx.globalAlpha = Math.max(0, alpha);
  const r = Math.round(20 + Math.sin(p * Math.PI) * 8);
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2 + p * 1.2;
    const x = tx + Math.cos(ang) * r;
    const y = ty + Math.sin(ang) * r * 0.9;
    px(cx, x - 1, y - 1, 3, 3, i % 3 === 0 ? '#f2cf72' : '#85d5f7');
  }
  // Crystalline pixel kite-shield emblem
  px(cx, tx - 7, ty - 9, 14, 14, 'rgba(133, 213, 247, 0.45)');
  px(cx, tx - 5, ty - 7, 10, 10, '#f9f3e3');
  px(cx, tx - 3, ty + 3, 6, 3, '#f9f3e3');
  px(cx, tx - 1, ty + 6, 2, 2, '#f9f3e3');
}
