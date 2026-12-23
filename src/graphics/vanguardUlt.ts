/**
 * Vanguard ultimate "Gift Smash" (PATCH 196, user picked: one giant golden shield falls from the sky).
 * The hero raises the shield and leaps off the top of the stage, a seal of light forms on the floor, his own shield
 * comes down as a colossus with him behind it, bites into the ground between torn-up rocks, shines once, fills with
 * light, then breaks into shards from the top down that rush back into the hero's own shield (PATCH 209).
 * All art is vanguard_ult.webp on the hero's own pixel size (PATCH 219). shieldFall() in combat.ts moves the hero.
 */
import type { FxStage } from './classFx';
import { dust, oreCrown } from './goldEarth';
import { setLandingX } from './pixelParticles';
import { makeAtlas } from './spriteAtlas';
import { ULT } from './ultAtlas';

export const VANGUARD_ULT_PATH = `${import.meta.env.BASE_URL}assets/vfx/vanguard_ult.webp`;
/** Shared with the board half of the ULT (boardFlow.ts): shield, seal, rock, shock front, comet, cracks. */
export const colossus = makeAtlas<keyof typeof ULT>(VANGUARD_ULT_PATH, ULT);
const { img, spr, at, put } = colossus;
export const VANGUARD_ULT_MS = 2700;
/** raise: shield up, leap / gone: he leaves the stage, drop: the colossus falls, impact, melt: it breaks up, bare: hero visible, home: back in place. */
export const COLOSSUS = { raise: 0.05, leap: 0.14, gone: 0.23, drop: 0.34, impact: 0.42, melt: 0.62, bare: 0.8, home: 0.95 };
/** How deep the point sits in the floor, and the size of one shard (art px). */
const EMBED = 5, N = 10;

/** The colossus cut along slanted lines, two shards per cell. Built once, on first use. */
const shards: { art: HTMLCanvasElement; x: number; y: number; at: number }[] = [];
function cutShards(): void {
  const [sx, sy, w, h] = spr('shield', 0), rows = Math.ceil(h / N);
  for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx * N < w; gx++) for (const half of [0, 1]) {
    const art = document.createElement('canvas'), W = Math.min(N, w - gx * N), H = Math.min(N, h - gy * N);
    art.width = art.height = N;
    const c = art.getContext('2d')!;
    c.drawImage(img, sx + gx * N, sy + gy * N, W, H, 0, 0, W, H);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (((gx + gy) % 2 ? x + y < N : x > y) === !!half) c.clearRect(x, y, 1, 1);
    shards.push({ art, x: gx * N, y: gy * N, at: (gy / rows) * 0.5 + ((gx * 37 + gy * 53 + half * 29) % 10) * 0.012 });
  }
}
/** The whole shield with one slanted band of light on it (g 0..1), painted on its own pixels. */
let lit: HTMLCanvasElement | null = null;
function shone(g: number): HTMLCanvasElement {
  const [sx, sy, w, h] = spr('shield', 0);
  if (!lit) { lit = document.createElement('canvas'); lit.width = w; lit.height = h; }
  const c = lit.getContext('2d')!, b = Math.round(g * (w + h * 0.6 + 8)) - 8;
  c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h); c.drawImage(img, sx, sy, w, h, 0, 0, w, h);
  c.globalCompositeOperation = 'source-atop';
  for (let y = 0; y < h; y++) { const x = Math.round(b - y * 0.6); c.fillStyle = 'rgba(255,251,224,.85)'; c.fillRect(x, y, 5, 1); c.fillRect(x + 7, y, 2, 1); }
  return lit;
}

let landX = 0; // screen x (CSS px) where it lands
export function setShieldLanding(screenX: number): void { landX = screenX; setLandingX(screenX); }
export const shieldLanding = (): number => landX;

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const smooth = (v: number): number => v * v * (3 - 2 * v);
const easeOut = (v: number): number => 1 - (1 - v) ** 3;
type C = CanvasRenderingContext2D;

/** Flat pixel ellipse ring on the floor, broken into dashes so it reads as engraved light. */
function seal(c: C, x: number, y: number, rx: number, ry: number, u: number, turn: number, col: string, dash: number): void {
  c.fillStyle = col;
  const n = Math.ceil(rx / u * 5), seen = new Set<string>();
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    if (dash && Math.floor((i / n + turn) * dash * 2) % 2) continue;
    const X = Math.round(Math.cos(a) * rx / u), Y = Math.round(Math.sin(a) * ry / u), k = `${X},${Y}`;
    if (seen.has(k)) continue;
    seen.add(k);
    c.fillRect(Math.round(x) + X * u, Math.round(y) + Y * u, u, u);
  }
}

export function drawVanguardUlt(p: number, s: FxStage | null): boolean {
  if (!s || !colossus.ready()) return false;
  if (p >= 1) return true;
  const { front: F, back: B, half: u, hb, bb, ground } = s, K = COLOSSUS, cv = F.canvas, r = cv.getBoundingClientRect(), U = u * 2;
  const k = cv.width / Math.max(1, r.width), [, , aw, ah] = spr('shield', 0), W = aw * U, H = ah * U, foot = ground + U;
  const x = Math.round(landX ? (landX - r.left) * k : bb.cx - bb.w * 0.4), left = Math.min(x - W / 2, cv.width - W), cx = left + W / 2, top = foot - H + EMBED * U;
  /** Draw inside the ground line, so the point really sits in the floor. */
  const sunk = (fn: () => void): void => { F.save(); F.beginPath(); F.rect(0, 0, cv.width, foot); F.clip(); F.imageSmoothingEnabled = false; fn(); F.restore(); };

  // dusk behind the fighters, so the gold is the only light
  const dusk = smooth(clamp((p - K.leap) / 0.12)) * (1 - smooth(clamp((p - K.melt) / 0.22)));
  B.save(); B.globalAlpha = dusk * 0.58; B.fillStyle = '#2a1330'; B.fillRect(0, 0, B.canvas.width, B.canvas.height); B.restore();
  if (p >= K.leap) dust(F, u, hb.cx, ground, 76 * u, (p - K.leap) / 0.16, 2); // take-off dust

  // sparks draw together into the seal while a shaft of light narrows onto it
  const q = clamp((p - K.leap - 0.02) / (K.impact - K.leap - 0.02));
  if (q > 0 && p < K.impact) {
    const e = easeOut(clamp(q / 0.7)), whole = q > 0.5;
    B.save();
    for (const [w, a, col] of [[1, 0.2, '#ffb52e'], [0.62, 0.26, '#ffd45e'], [0.26, 0.4, '#fff6c8']] as [number, number, string][]) {
      const w2 = Math.max(U, Math.round((w * (12 + 34 * (1 - e) + 20)) / 2) * U);
      B.globalAlpha = a * smooth(clamp(q * 1.6)); B.fillStyle = col;
      B.fillRect(Math.round(cx - w2 / 2), 0, w2, foot);
    }
    B.restore();
    put(B, u, whole ? spr('seal', Math.floor(p * 60) % 4 ? 6 : 5) : at('seal', q / 0.5), cx, foot - 4 * U, { air: true });
  }

  // it falls: ease-in, with tall streaks of gold torn off its edges
  if (p >= K.drop && p < K.impact) {
    const d = (p - K.drop) / (K.impact - K.drop), y = Math.round(top - (1 - d * d) * (foot + H * 0.5));
    for (let i = 0; i < 9; i++) {
      const X = Math.round(left + (3 + i * (aw - 7) / 8) * U), len = (18 + ((i * 37) % 26)) * U * (0.4 + d), w = (i % 3 ? 1 : 2) * U;
      F.fillStyle = i % 3 === 0 ? '#fff6c8' : i % 2 ? '#ffc62e' : '#f0791c';
      F.fillRect(X, Math.round(y + 7 * U - len), w, Math.round(len));
    }
    sunk(() => F.drawImage(shone(0), left, y, W, H));
  }

  if (p >= K.impact) {
    const t = p - K.impact;
    // the ground is torn up behind the shield, stands, then crumbles while the shield breaks
    const down = clamp((t - 0.2) / 0.22), up = easeOut(clamp(t / 0.035));
    if (down < 1) put(B, u, down ? at('rock', down, 1) : spr('rock', 0), cx, ground + U, { up: up * (1 - smooth(clamp((down - 0.6) / 0.4))) });
    dust(F, u, cx, ground, 150 * u, t / 0.2, 1);
    if (p < K.melt) {
      // it shudders in the ground, one light crosses it, then light fills it from inside
      const sh = t < 0.05 ? (Math.floor(t * 180) % 2 ? U : -U) : 0, fill = (p - K.melt + 0.07) / 0.07;
      sunk(() => { if (fill < 0) F.drawImage(shone(clamp((t - 0.04) / (K.melt - K.impact - 0.12))), left + sh, top, W, H); });
      if (fill >= 0) sunk(() => put(F, u, at('shield', fill), cx, foot + EMBED * U));
    } else {
      // shards jump loose, hang for a beat, then rush into the shield on his arm
      if (!shards.length) cutShards();
      const m = (p - K.melt) / (K.bare - K.melt + 0.03), hx = cx + 4 * u, hy = hb.cy, n = (N / 2) * U;
      sunk(() => {
        for (const h of shards) {
          const q = clamp((m - h.at) / 0.42);
          if (q >= 1) continue;
          const dx = left + h.x * U + n - hx, dy = top + h.y * U + n - hy;
          const pop = q < 0.35 ? easeOut(q / 0.35) * 0.2 : 0.2, go = q < 0.35 ? 0 : ((q - 0.35) / 0.65) ** 2.2, r2 = (1 + pop) * (1 - go);
          F.drawImage(h.art, Math.round(hx + dx * r2 - n), Math.round(hy + dy * r2 - n), N * U, N * U);
        }
      });
      if (m > 0.8 && m < 1.15) { // his own shield rings with it
        const w = (m - 0.8) / 0.35, R = Math.round(3 + 8 * easeOut(w));
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; for (let d = Math.round(R * w); d < R; d++) { F.fillStyle = d < R * 0.6 ? '#fffbe0' : '#ffc62e'; F.fillRect(Math.round(hx + 8 * u + Math.cos(a) * d * U), Math.round(hy + Math.sin(a) * d * U), U, U); } }
      }
    }
    oreCrown(s, cx, t, 0.3, VANGUARD_ULT_MS / 1000, 1.55);
    if (t < 0.02) { F.save(); F.globalAlpha = 0.55; F.fillStyle = '#fff6c8'; F.fillRect(0, 0, cv.width, cv.height); F.restore(); }
  }
  return true;
}

/** Touch every beat behind the loading screen, so nothing is built during the fight. */
export function warmVanguardUlt(): void {
  if (!colossus.ready()) return;
  const mk = (): C => { const c = document.createElement('canvas'); c.width = 240; c.height = 120; return c.getContext('2d')!; };
  const box = (cx: number): FxStage['hb'] => ({ cx, cy: 80, w: 30, h: 60, top: 50, bottom: 110 });
  const s: FxStage = { front: mk(), back: mk(), half: 1, hb: box(40), bb: box(190), ground: 110 };
  for (const p of [0.2, 0.3, 0.4, 0.45, 0.6, 0.7]) drawVanguardUlt(p, s);
}
