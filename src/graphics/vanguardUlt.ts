/**
 * Vanguard ultimate "Gift Smash" (PATCH 196, user picked: one giant golden shield falls from the sky).
 * The hero raises the shield and leaps off the top of the stage, a seal of light marks the floor, his own shield
 * comes down as a colossus of gold with him behind it, bites into the ground, shines once, then breaks into shards from
 * the top down that rush back into the hero's own shield (PATCH 209; the shock it sends into the board = hammerWave).
 * Atlas vanguard_ult.webp, 96px cells: row 0 shine x9 (drawn 7px deep in the floor); row 1 (melting) is unused.
 * The rocks around it are the user's ground_pound.png (PATCH 88). shieldFall() in combat.ts moves the hero.
 */
import { sharedImage } from './assetLoader';
import type { FxStage } from './classFx';
import { oreCrown, oreSheet } from './goldEarth';
import { setLandingX } from './pixelParticles';

export const VANGUARD_ULT_PATH = `${import.meta.env.BASE_URL}assets/vfx/vanguard_ult.webp`;
const img = sharedImage(VANGUARD_ULT_PATH), rock = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/ground_pound.png`);
export const VANGUARD_ULT_MS = 2700;
/** raise: shield up, leap / gone: he leaves the stage, drop: the colossus falls, impact, melt: it breaks up, bare: hero visible, home: back in place. */
export const COLOSSUS = { raise: 0.05, leap: 0.14, gone: 0.23, drop: 0.34, impact: 0.42, melt: 0.62, bare: 0.8, home: 0.95 };
const EMBED = 7;

/** The colossus cut along slanted lines: 5 x 6 cells, two shards each. Built once, on first use. */
const shards: { art: HTMLCanvasElement; x: number; y: number; at: number }[] = [];
function cutShards(): void {
  const n = 16;
  for (let gy = 0; gy < 6; gy++) for (let gx = 0; gx < 6; gx++) for (const half of [0, 1]) {
    const art = document.createElement('canvas');
    art.width = art.height = n;
    const c = art.getContext('2d')!;
    c.drawImage(img, gx * n, gy * n, n, n, 0, 0, n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (((gx + gy) % 2 ? x + y < n : x > y) === !!half) c.clearRect(x, y, 1, 1);
    shards.push({ art, x: gx * n, y: gy * n, at: gy * 0.085 + ((gx * 37 + gy * 53 + half * 29) % 10) * 0.012 });
  }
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
  if (!s || !img.complete || !img.naturalWidth) return false;
  if (p >= 1) return true;
  const { front: F, back: B, half: u, hb, bb, ground } = s, K = COLOSSUS, cv = F.canvas, r = cv.getBoundingClientRect();
  const k = cv.width / Math.max(1, r.width), S = 96 * u;
  const x = Math.round(landX ? (landX - r.left) * k : bb.cx - bb.w * 0.4), left = Math.min(x - S / 2, cv.width - S + 9 * u), foot = ground + 2 * u;
  const cx = left + S / 2;
  const dust = (f: number, at: number, c: C): void => {
    const ore = oreSheet(rock, 96); // gold ore in the broken rock (PATCH 216, user)
    if (ore) c.drawImage(ore, f * 96, 0, 96, 72, Math.round(at - 48 * u), ground - 71 * u, 96 * u, 72 * u);
  };

  // dusk behind the fighters, so the gold is the only light
  const dusk = smooth(clamp((p - K.leap) / 0.12)) * (1 - smooth(clamp((p - K.melt) / 0.22)));
  B.save(); B.globalAlpha = dusk * 0.58; B.fillStyle = '#2a1330'; B.fillRect(0, 0, B.canvas.width, B.canvas.height); B.restore();
  // take-off dust (user's frames 0-1)
  if (p >= K.leap && p < K.gone + 0.04) dust(p < K.leap + 0.06 ? 0 : 1, hb.cx, F);

  // the seal closes on the landing spot while a shaft of light narrows onto it
  const q = clamp((p - K.leap - 0.02) / (K.impact - K.leap - 0.02));
  if (q > 0 && p < K.impact) {
    const e = easeOut(clamp(q / 0.7)), rx = (70 - 26 * e) * u;
    F.save();
    F.globalAlpha = Math.min(1, q * 4);
    seal(F, cx, foot, rx, rx * 0.2, u, p * 1.6, '#ffc62e', 10);
    seal(F, cx, foot, rx * 0.72, rx * 0.144, u, -p * 2.2, '#fff6c8', 0);
    F.restore();
    B.save();
    for (const [w, a, col] of [[1, 0.2, '#ffb52e'], [0.62, 0.26, '#ffd45e'], [0.26, 0.4, '#fff6c8']] as [number, number, string][]) {
      const W = Math.max(u, Math.round(w * (12 + 34 * e))) * u;
      B.globalAlpha = a * smooth(clamp(q * 1.6)); B.fillStyle = col;
      B.fillRect(Math.round(cx - W / 2), 0, W, foot);
    }
    B.restore();
  }

  // it falls: ease-in, with tall streaks of gold torn off its edges
  if (p >= K.drop && p < K.impact) {
    const d = (p - K.drop) / (K.impact - K.drop), y = foot + EMBED * u - (1 - d * d) * (foot + S * 0.6);
    for (let i = 0; i < 13; i++) {
      const X = left + (12 + i * 6) * u, len = (30 + ((i * 37) % 46)) * u * (0.4 + d), w = (i % 3 ? 1 : 2) * u;
      F.fillStyle = i % 3 === 0 ? '#fff6c8' : i % 2 ? '#ffc62e' : '#f0791c';
      F.fillRect(X, Math.round((y - S + 14 * u - len) / u) * u, w, Math.round(len / u) * u);
    }
    F.save(); F.beginPath(); F.rect(0, 0, cv.width, foot); F.clip();
    F.drawImage(img, 0, 0, 96, 96, left, Math.round((y - S) / u) * u, S, S);
    F.restore();
  }

  if (p >= K.impact) {
    const t = p - K.impact;
    // rocks thrown up behind the shield (user's frames 2-6), then they crumble
    const f = t < 0.03 ? 2 : t < 0.2 ? 3 : t < 0.27 ? 4 : t < 0.35 ? 5 : t < 0.44 ? 6 : -1;
    if (f > 0) dust(f, cx, B);
    // two rings race over the floor
    for (const lag of [0, 0.045]) {
      const w = clamp((t - lag) / 0.17);
      if (w <= 0 || w >= 1) continue;
      const rx = (20 + 100 * easeOut(w)) * u;
      F.save(); F.globalAlpha = 1 - w * w;
      seal(F, cx, foot, rx, rx * 0.17, u, 0, lag ? '#ffc62e' : '#fffbe0', 0);
      seal(F, cx, foot + u, rx, rx * 0.17, u, 0, '#f0791c', 0);
      F.restore();
    }
    if (p < K.melt) {
      // it shudders in the ground, then one light crosses it
      const sh = t < 0.05 ? (Math.floor(t * 180) % 2 ? 2 : -2) * u : 0, g = Math.floor((t - 0.05) / (K.melt - K.impact - 0.06) * 9);
      F.save(); F.beginPath(); F.rect(0, 0, cv.width, foot); F.clip();
      F.drawImage(img, clamp(g / 8) * 8 * 96, 0, 96, 96, left + sh, foot - S + EMBED * u, S, S);
      F.restore();
    } else {
      // shards jump loose, hang for a beat, then rush into the shield on his arm
      if (!shards.length) cutShards();
      const m = (p - K.melt) / (K.bare - K.melt + 0.03), hx = cx + 4 * u, hy = hb.cy;
      F.save(); F.beginPath(); F.rect(0, 0, cv.width, foot); F.clip();
      for (const h of shards) {
        const q = clamp((m - h.at) / 0.42);
        if (q >= 1) continue;
        const x0 = left + h.x * u, y0 = foot - S + EMBED * u + h.y * u, dx = x0 + 8 * u - hx, dy = y0 + 8 * u - hy;
        const pop = q < 0.35 ? easeOut(q / 0.35) * 0.16 : 0.16, go = q < 0.35 ? 0 : ((q - 0.35) / 0.65) ** 2.2, r2 = (1 + pop) * (1 - go);
        F.drawImage(h.art, Math.round((hx + dx * r2 - 8 * u) / u) * u, Math.round((hy + dy * r2 - 8 * u) / u) * u, 16 * u, 16 * u);
      }
      F.restore();
      if (m > 0.8 && m < 1.15) { // his own shield rings with it
        const w = (m - 0.8) / 0.35, R = (4 + 15 * easeOut(w)) * u;
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; for (let d = R * w; d < R; d += u) { F.fillStyle = d < R * 0.6 ? '#fffbe0' : '#ffc62e'; F.fillRect(Math.round((hx + 8 * u + Math.cos(a) * d) / u) * u, Math.round((hy + Math.sin(a) * d) / u) * u, u, u); } }
      }
    }
    oreCrown(s, cx, t, 0.3, VANGUARD_ULT_MS / 1000);
    if (t < 0.02) { F.save(); F.globalAlpha = 0.55; F.fillStyle = '#fff6c8'; F.fillRect(0, 0, cv.width, cv.height); F.restore(); }
  }
  return true;
}
