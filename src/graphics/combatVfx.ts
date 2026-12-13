/**
 * Crisp Pixel-Art Combat VFX rendered directly over Hero & Boss sprites
 * so every attack & skill clearly shows Slash, Pierce, Smash, Magic/Ice, Heal, or Shield!
 */

export type CombatVfxType =
  | 'slash'
  | 'pierce'
  | 'smash'
  | 'magic'
  | 'heal'
  | 'shield'
  | 'boss_hit';

export function spawnCombatVfx(
  target: 'hero' | 'boss',
  type: CombatVfxType,
  durationMs = 440
): void {
  const wrapId = target === 'hero' ? 'bPlayerWrap' : 'bBossWrap';
  const wrap = document.getElementById(wrapId);
  if (!wrap) return;

  const cv = document.createElement('canvas');
  cv.width = 48;
  cv.height = 48;
  cv.className = 'px combat-vfx-canvas';
  wrap.appendChild(cv);

  const cx = cv.getContext('2d');
  if (!cx) {
    cv.remove();
    return;
  }
  cx.imageSmoothingEnabled = false;

  const t0 = performance.now();
  function frame(now: number): void {
    const p = Math.min(1, (now - t0) / durationMs);
    cx!.clearRect(0, 0, 48, 48);

    if (type === 'slash') {
      drawPixelSlash(cx!, p, false);
    } else if (type === 'boss_hit') {
      drawPixelSlash(cx!, p, true);
    } else if (type === 'pierce') {
      drawPixelPierce(cx!, p);
    } else if (type === 'smash') {
      drawPixelSmash(cx!, p);
    } else if (type === 'magic') {
      drawPixelMagic(cx!, p);
    } else if (type === 'heal') {
      drawPixelHeal(cx!, p);
    } else if (type === 'shield') {
      drawPixelShield(cx!, p);
    }

    if (p < 1) {
      requestAnimationFrame(frame);
    } else {
      cv.remove();
    }
  }
  requestAnimationFrame(frame);
}

function drawPixelSlash(cx: CanvasRenderingContext2D, p: number, isBoss: boolean): void {
  const alpha = p < 0.7 ? 1 : (1 - p) / 0.3;
  cx.globalAlpha = Math.max(0, alpha);
  const outer = isBoss ? '#9c4d6b' : '#cf7278';
  const mid = isBoss ? '#e07b8e' : '#f2cf72';
  const core = '#f9f3e3';

  // Sweeping diagonal katana arc
  const steps = 16;
  const maxIdx = Math.min(steps, Math.floor(p * (steps + 6)));
  const minIdx = Math.max(0, Math.floor((p - 0.38) * (steps + 6)));
  for (let i = minIdx; i < maxIdx; i++) {
    const t = i / steps;
    const x = isBoss ? 40 - t * 32 : 8 + t * 32;
    const curve = Math.sin(t * Math.PI) * 9;
    const y = 8 + t * 30 - curve;
    const thick = Math.max(1, Math.round(Math.sin(t * Math.PI) * 4));
    cx.fillStyle = outer;
    cx.fillRect(Math.round(x) - 1, Math.round(y) - 1, thick + 2, thick + 2);
    cx.fillStyle = mid;
    cx.fillRect(Math.round(x), Math.round(y), thick, thick);
    cx.fillStyle = core;
    cx.fillRect(Math.round(x), Math.round(y), Math.max(1, thick - 1), 1);
  }
  // Sparks flying off impact
  for (let s = 0; s < 7; s++) {
    const ang = s * 0.92 + 0.3;
    const dist = 6 + p * 18;
    const sx = 24 + Math.cos(ang) * dist;
    const sy = 24 + Math.sin(ang) * dist;
    cx.fillStyle = s % 2 === 0 ? core : mid;
    cx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
  }
  cx.globalAlpha = 1;
}

function drawPixelPierce(cx: CanvasRenderingContext2D, p: number): void {
  const alpha = p < 0.68 ? 1 : (1 - p) / 0.32;
  cx.globalAlpha = Math.max(0, alpha);
  const len = Math.round(10 + Math.min(1, p * 2.1) * 34);
  const x0 = Math.round(4 + p * 8);
  const y = 23;
  // Horizontal lance thrust streak
  cx.fillStyle = '#ba954a';
  cx.fillRect(x0, y - 2, len, 7);
  cx.fillStyle = '#f2cf72';
  cx.fillRect(x0 + 2, y - 1, Math.max(4, len - 2), 5);
  cx.fillStyle = '#f9f3e3';
  cx.fillRect(x0 + 4, y, Math.max(4, len - 4), 3);

  // Impact starburst ring at tip
  if (p > 0.25) {
    const r = Math.round((p - 0.25) * 18);
    const tipX = Math.min(42, x0 + len);
    cx.fillStyle = '#f9f3e3';
    cx.fillRect(tipX - 1, y - r, 2, r * 2 + 2);
    cx.fillRect(tipX - r, y, r * 2, 2);
    cx.fillStyle = '#f2cf72';
    cx.fillRect(tipX - Math.round(r * 0.7), y - Math.round(r * 0.7), 2, 2);
    cx.fillRect(tipX + Math.round(r * 0.7), y + Math.round(r * 0.7), 2, 2);
    cx.fillRect(tipX + Math.round(r * 0.7), y - Math.round(r * 0.7), 2, 2);
    cx.fillRect(tipX - Math.round(r * 0.7), y + Math.round(r * 0.7), 2, 2);
  }
  cx.globalAlpha = 1;
}

function drawPixelSmash(cx: CanvasRenderingContext2D, p: number): void {
  const alpha = p < 0.65 ? 1 : (1 - p) / 0.35;
  cx.globalAlpha = Math.max(0, alpha);
  const r = Math.round(4 + p * 18);
  // Concentric pixel shockwave ring
  for (let a = 0; a < 20; a++) {
    const ang = (a / 20) * Math.PI * 2;
    const rx = Math.round(24 + Math.cos(ang) * r);
    const ry = Math.round(26 + Math.sin(ang) * (r * 0.72));
    cx.fillStyle = a % 2 === 0 ? '#f2cf72' : '#d68954';
    cx.fillRect(rx - 1, ry - 1, 3, 3);
  }
  // Central heavy impact flash
  if (p < 0.45) {
    const s = Math.round((1 - p / 0.45) * 10);
    cx.fillStyle = '#f9f3e3';
    cx.fillRect(24 - s, 26 - s, s * 2, s * 2);
  }
  // Flying pixel rock/gold debris
  for (let i = 0; i < 6; i++) {
    const dx = (i - 2.5) * 6;
    const px = Math.round(24 + dx * p * 1.4);
    const py = Math.round(28 - Math.sin(p * Math.PI) * (12 + (i % 3) * 5) + p * 10);
    cx.fillStyle = i % 2 === 0 ? '#ba954a' : '#f2cf72';
    cx.fillRect(px, py, 3, 3);
  }
  cx.globalAlpha = 1;
}

function drawPixelMagic(cx: CanvasRenderingContext2D, p: number): void {
  const alpha = p < 0.72 ? 1 : (1 - p) / 0.28;
  cx.globalAlpha = Math.max(0, alpha);
  // Swirling arcane ice rune ring
  const r = 10 + Math.sin(p * Math.PI) * 7;
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + p * 5.2;
    const x = Math.round(24 + Math.cos(ang) * r);
    const y = Math.round(25 + Math.sin(ang) * r);
    cx.fillStyle = i % 2 === 0 ? '#93d5f5' : '#b89ee6';
    cx.fillRect(x - 1, y - 1, 3, 3);
  }
  // Falling crystal ice spears
  for (let k = 0; k < 3; k++) {
    const ix = 13 + k * 11;
    const iy = Math.round(2 + p * 26 + (k % 2) * 4);
    cx.fillStyle = '#4d7b9e';
    cx.fillRect(ix - 1, iy - 1, 4, 11);
    cx.fillStyle = '#93d5f5';
    cx.fillRect(ix, iy, 2, 9);
    cx.fillStyle = '#edf8ff';
    cx.fillRect(ix, iy + 1, 1, 6);
  }
  cx.globalAlpha = 1;
}

function drawPixelHeal(cx: CanvasRenderingContext2D, p: number): void {
  const alpha = p < 0.72 ? 1 : (1 - p) / 0.28;
  cx.globalAlpha = Math.max(0, alpha);
  // Soft emerald light pillar
  cx.fillStyle = 'rgba(126, 208, 160, 0.38)';
  cx.fillRect(14, Math.round(6 + (1 - p) * 10), 20, 36);

  // Rising pixel '+' crosses
  const crosses = [
    { x: 14, y0: 36, spd: 24 },
    { x: 24, y0: 40, spd: 30 },
    { x: 34, y0: 34, spd: 22 },
    { x: 20, y0: 28, spd: 20 }
  ];
  for (const cr of crosses) {
    const y = Math.round(cr.y0 - p * cr.spd);
    cx.fillStyle = '#4d8565';
    cx.fillRect(cr.x - 1, y - 3, 4, 8);
    cx.fillRect(cr.x - 3, y - 1, 8, 4);
    cx.fillStyle = '#8ef0b5';
    cx.fillRect(cr.x, y - 2, 2, 6);
    cx.fillRect(cr.x - 2, y, 6, 2);
  }
  cx.globalAlpha = 1;
}

function drawPixelShield(cx: CanvasRenderingContext2D, p: number): void {
  const alpha = p < 0.7 ? 1 : (1 - p) / 0.3;
  cx.globalAlpha = Math.max(0, alpha);
  const r = Math.round(13 + Math.sin(p * Math.PI) * 5);
  // Crystalline hexagonal barrier dome
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const x = Math.round(24 + Math.cos(ang) * r);
    const y = Math.round(24 + Math.sin(ang) * r);
    cx.fillStyle = i % 3 === 0 ? '#f2cf72' : '#8ac6eb';
    cx.fillRect(x - 1, y - 1, 3, 3);
  }
  // Inner pastel barrier shimmer
  cx.fillStyle = 'rgba(138, 198, 235, 0.3)';
  cx.fillRect(24 - r + 4, 24 - r + 4, (r - 4) * 2, (r - 4) * 2);
  // Center pixel shield emblem
  cx.fillStyle = '#f9f3e3';
  cx.fillRect(21, 19, 6, 8);
  cx.fillRect(22, 27, 4, 2);
  cx.fillRect(23, 29, 2, 1);
  cx.globalAlpha = 1;
}
