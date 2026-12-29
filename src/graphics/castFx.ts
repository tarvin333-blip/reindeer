/**
 * Casting (PATCH 329, art by ChatGPT, user: "adjust it, then put it in the game"): before every skill the hero's own element
 * rises round the body (behind it above the chin, in front of it below), is drawn into the end of whatever weapon is worn,
 * and opens there as the sign of the class. No glow, no loose dots, no dashed rings: only drawn pieces, moved smoothly.
 */
import type { FxStage } from './classFx';
import { CAST } from './castAtlas';
import { makeAtlas, type Spr } from './spriteAtlas';
import { earth } from './goldEarth';
import { colossus } from './vanguardUlt';
import { heroWeaponTip } from './heroSprites';
import { clamp, easeIn, easeOut, smooth, type Draw } from './hitFx';

export const CAST_PATH = `${import.meta.env.BASE_URL}assets/vfx/cast_fx.png`;
const art = makeAtlas<keyof typeof CAST>(CAST_PATH, CAST);
type C = CanvasRenderingContext2D;
type Put = (c: C, u: number, i: number, x: number, y: number, a: number, flip: boolean) => void;
interface Style { n: number; turns: number; small: Put; big: Put; bigN: number; /** small pieces change their picture this often (ms) */ every: number; /** the sign sits this many hero pixels below the weapon's end */ dy?: number; /** and this many towards the enemy, clear of the face */ dx?: number }

const own = (n: keyof typeof CAST): Put => (c, u, i, x, y, a, flip) => art.put(c, u, art.spr(n, i) as Spr, x, y, { air: true, a, flip });
const STYLES: Record<string, Style> = {
  frost: { n: 6, turns: 0.8, small: own('frost'), big: own('frostBig'), bigN: 1, every: 160 },
  cleric: { n: 6, turns: 0.6, small: (c, u, _i, x, y, a, flip) => own('clericBig')(c, u, 1, x, y, a, flip), big: own('clericBig'), bigN: 4, every: 999, dy: 6 },
  vanguard: { n: 6, turns: 0.55, every: 220, bigN: 1, dx: 7,
    small: (c, u, i, x, y, a, flip) => earth.put(c, u, i % 2 ? earth.spr('nugget', i) : earth.spr('shard', i), x, y, { air: true, a, flip }),
    big: (c, u, _i, x, y, a) => colossus.put(c, u, colossus.spr('small'), x, y, { air: true, a }) },
  archer: { n: 7, turns: 1, small: own('archer'), big: own('archerBig'), bigN: 1, every: 90, dx: 6 },
  scythe: { n: 4, turns: 0.9, small: own('scythe'), big: own('scytheBig'), bigN: 2, every: 130 },
  striker: { n: 6, turns: 0.9, small: own('striker'), big: own('strikerBig'), bigN: 3, every: 120 }
};
const TAU = Math.PI * 2;
/** Share of the length at which the last piece has reached the weapon. */
export const CAST_IN = 0.66;
const TAIL = 200;

/** `len` = from now until the move comes out; the sign fades while the move begins. */
export function castAura(cls: string, len: number): { ms: number; draw: Draw } | null {
  const st = STYLES[cls];
  if (!st) return null;
  let tip: [number, number] | null = null;
  return {
    ms: len + TAIL,
    draw: (s: FxStage, ms: number) => {
      if (!art.ready()) return;
      const u = s.half, U = u * 2, k = ms / len, cv = s.front.canvas, w = ms < len ? heroWeaponTip() : null;
      if (w) { const r = cv.getBoundingClientRect(); if (r.width) tip = [((w.x - r.left) * cv.width) / r.width, ((w.y - r.top) * cv.height) / r.height]; }
      tip ??= [s.hb.cx + s.hb.w * 0.45, s.hb.cy];
      const cx = s.hx ?? s.hb.cx, chin = s.ground - 11 * U;
      const piece = (i: number, q: number, a: number): void => {
        // each one leaves its circle a little later than the one before
        const from = 0.3 + 0.16 * (i / st.n), go = clamp((q - from) / (CAST_IN - 0.02 - from)), pull = easeIn(go);
        if (q < 0 || go >= 1) return;
        const an = (i / st.n) * TAU + smooth(clamp(q / CAST_IN)) * st.turns * TAU + 0.6, R = (12 + 6 * easeOut(clamp(q / 0.2))) * U;
        const ox = cx + Math.sin(an) * R, oy = s.ground - (3 + 17 * smooth(clamp(q * 1.7 - 0.1 * (i % 3)))) * U + Math.cos(an) * 3 * U;
        const x = ox + (tip![0] - ox) * pull, y = oy + (tip![1] - oy) * pull - Math.sin(go * Math.PI) * 4 * U;
        const before = (Math.cos(an) >= 0 && y > chin) || x > cx + 9 * U; // never across the face
        st.small(before ? s.front : s.back, u, i + Math.floor((q * len) / st.every), x, y, a * clamp(q / 0.08), Math.sin(an) > 0);
      };
      for (let i = 0; i < st.n; i++) { if (len > 420) piece(i, k - 26 / len, 0.35); piece(i, k, 1); }
      const b = (k - CAST_IN) * len;
      if (b < 0) return;
      const f = Math.min(st.bigN - 1, Math.floor(b / 45)), out = clamp((ms - len) / TAIL);
      // it jumps up a little, settles, and dissolves when the move begins
      st.big(s.front, u, f, tip[0] + (st.dx ?? 0) * U, tip[1] + (st.dy ?? 0) * U - Math.round(2 * Math.sin(clamp(b / 180) * Math.PI)) * u - out * 5 * U, 1 - out * out, false);
    }
  };
}
