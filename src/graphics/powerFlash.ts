/**
 * Super flash (PATCH 264, user: "say the name, a short wait, CHING with a sparkle, then the move comes out").
 * The stage darkens for a moment behind the fighters and a star blinks on the weapon of the one who is about to act.
 */
import { heroCastState } from './heroSprites';
import { cel, clamp, easeOut, type Draw } from './hitFx';

/** From the call until the move comes out, and the moment the star is widest. */
export const FLASH_MS = 480, FLASH_PEAK = 150;

export function powerFlash(who: 'hero' | 'boss', len = FLASH_MS + 120): { ms: number; draw: Draw } {
  let at: [number, number] | null = null;
  return {
    ms: len,
    draw: (s, real) => {
      const ms = real * (FLASH_MS + 120) / len; // a longer wind-up = the same flash, slower
      const u = s.half * 2, cv = s.front.canvas, dim = Math.min(clamp(ms / 70), clamp((FLASH_MS + 120 - ms) / 150));
      s.back.save();
      s.back.fillStyle = `rgba(14,10,32,${(0.74 * dim).toFixed(3)})`;
      s.back.fillRect(0, 0, s.back.canvas.width, s.back.canvas.height);
      s.back.restore();
      if (who === 'boss') at = [s.bb.cx - s.bb.w * 0.3, s.bb.cy - s.bb.h * 0.22];
      else {
        const tip = heroCastState(), r = tip && cv.getBoundingClientRect();
        if (tip && r && r.width) at = [((tip.x - r.left) * cv.width) / r.width, ((tip.y - r.top) * cv.height) / r.height];
        else at ??= [s.hb.cx + s.hb.w * 0.42, s.hb.cy - s.hb.h * 0.2];
      }
      const t = ms - 60;
      if (!at || t < 0 || t > 330) return;
      const [x, y] = at, grow = easeOut(t / (FLASH_PEAK - 60)), fade = 1 - clamp((t - 170) / 160), c = s.front;
      // rays taper in steps of whole hero pixels: long and flat sideways, shorter up and down
      const ray = (len: number, dx: number, dy: number): void => {
        for (let i = 1; i <= len; i++) {
          const thick = i < len * 0.18 ? 4 : i < len * 0.45 ? 2 : 1, h = Math.max(1, Math.round(u * thick / 2));
          c.fillStyle = i < len * 0.62 ? '#ffffff' : who === 'hero' ? '#ffe9a0' : '#ff9ab0';
          for (const d of [-1, 1]) c.fillRect(Math.round(x + d * dx * i * u - (dx ? u / 2 : h / 2)), Math.round(y + d * dy * i * u - (dy ? u / 2 : h / 2)), dx ? u : h, dy ? u : h);
        }
      };
      c.save();
      c.globalAlpha *= fade;
      ray(Math.round(34 * grow * (0.5 + 0.5 * fade)), 1, 0);
      ray(Math.round(17 * grow * (0.5 + 0.5 * fade)), 0, 1);
      c.restore();
      cel(c, u, 'star', t < 30 || t > 230 ? 1 : 0, x, y, { a: fade });
    }
  };
}
