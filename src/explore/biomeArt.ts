/**
 * Per-zone art for the Wilds: obstacles, ponds, ground decor (baked into the static base canvas)
 * and screen-space weather particles (animated each frame, eased/sine motion — never linear).
 */
import type { Biome, BiomeWeather } from '../data/exploreData';

type Ctx = CanvasRenderingContext2D;
const T = 16;

function px(c: Ctx, col: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}
function shadow(c: Ctx, x: number, y: number, w: number): void {
  px(c, 'rgba(61,51,71,0.22)', x + (16 - w) / 2, y + 13, w, 3);
}

// ───────────────────────── obstacles (kind 1) ─────────────────────────
function pine(c: Ctx, x: number, y: number, bm: Biome, v: number): void {
  shadow(c, x, y, 11);
  px(c, '#6a4a38', x + 7, y + 11, 3, 4);
  px(c, bm.treeDark, x + 2, y + 8, 12, 4);
  px(c, bm.treeDark, x + 3, y + 5, 10, 3);
  px(c, bm.treeDark, x + 5, y + 2 + (v === 1 ? 1 : 0), 6, 3);
  px(c, bm.treeLight, x + 3, y + 8, 3, 2);
  px(c, bm.treeLight, x + 5, y + 5, 3, 2);
  px(c, bm.snow, x + 6, y + 2 + (v === 1 ? 1 : 0), 3, 1);
  px(c, bm.snow, x + 9, y + 6, 3, 1);
  px(c, bm.snow, x + 4, y + 9, 2, 1);
}

function candyCane(c: Ctx, x: number, y: number): void {
  shadow(c, x, y, 8);
  px(c, '#fffaf0', x + 7, y + 4, 3, 11);
  px(c, '#fffaf0', x + 8, y + 1, 4, 3);
  px(c, '#fffaf0', x + 11, y + 3, 2, 3);
  for (let i = 0; i < 5; i++) px(c, '#d6525e', x + 7, y + 5 + i * 2, 3, 1);
  px(c, '#d6525e', x + 9, y + 1, 1, 3);
  px(c, '#d6525e', x + 11, y + 4, 2, 1);
}

function cookieRock(c: Ctx, x: number, y: number): void {
  shadow(c, x, y, 13);
  px(c, '#8a5428', x + 2, y + 6, 12, 8);
  px(c, '#8a5428', x + 4, y + 4, 8, 2);
  px(c, '#b0703c', x + 3, y + 6, 10, 6);
  px(c, '#b0703c', x + 5, y + 5, 6, 1);
  px(c, '#fffaf0', x + 4, y + 7, 3, 1); // icing squiggle
  px(c, '#fffaf0', x + 9, y + 9, 3, 1);
  px(c, '#5a3a24', x + 7, y + 8, 1, 1);
  px(c, '#5a3a24', x + 5, y + 10, 1, 1);
}

function snowBush(c: Ctx, x: number, y: number, bm: Biome): void {
  shadow(c, x, y, 13);
  px(c, bm.treeDark, x + 2, y + 7, 12, 7);
  px(c, bm.treeDark, x + 4, y + 5, 8, 2);
  px(c, bm.treeLight, x + 3, y + 9, 3, 2);
  px(c, bm.snow, x + 3, y + 5, 10, 3); // heavy snow cap
  px(c, bm.snow, x + 5, y + 4, 6, 1);
  px(c, '#ffffff', x + 6, y + 5, 3, 1);
  px(c, bm.snow, x + 2, y + 8, 2, 1);
}

function iceBoulder(c: Ctx, x: number, y: number): void {
  shadow(c, x, y, 13);
  px(c, '#5a8ab8', x + 2, y + 6, 12, 8);
  px(c, '#5a8ab8', x + 4, y + 3, 8, 3);
  px(c, '#8fc0e0', x + 3, y + 6, 9, 6);
  px(c, '#8fc0e0', x + 5, y + 4, 6, 2);
  px(c, '#d8f0ff', x + 5, y + 5, 2, 4); // glint
  px(c, '#ffffff', x + 5, y + 5, 1, 1);
  px(c, '#eaf4fc', x + 4, y + 3, 6, 1);
}

function bareTree(c: Ctx, x: number, y: number, bark: string, v: number, lights: boolean): void {
  shadow(c, x, y, 12);
  px(c, bark, x + 6, y + 4, 4, 11); // thick trunk so it reads as a wall
  px(c, bark, x + 5, y + 13, 6, 2); // roots
  px(c, bark, x + 2, y + 5, 4, 2);
  px(c, bark, x + 1, y + 2, 2, 3);
  px(c, bark, x + 3, y + 3, 1, 2);
  px(c, bark, x + 10, y + 3 + v, 4, 2);
  px(c, bark, x + 13, y + 1 + v, 2, 2);
  px(c, bark, x + 7, y + 1, 2, 3);
  px(c, bark, x + 5, y + 0, 1, 2);
  px(c, 'rgba(255,255,255,0.18)', x + 6, y + 5, 1, 9); // rim light
  if (lights) {
    const cols = ['#f6c94a', '#d6525e', '#7fe0e8', '#8fd07a'];
    px(c, cols[v % 4], x + 2, y + 4, 2, 2);
    px(c, cols[(v + 1) % 4], x + 12, y + 4 + v, 2, 2);
    px(c, cols[(v + 2) % 4], x + 8, y + 7, 2, 2);
    px(c, cols[(v + 3) % 4], x + 4, y + 9, 2, 2);
  }
}

function toyBlock(c: Ctx, x: number, y: number, v: number): void {
  const cols = [['#d6525e', '#a83a46'], ['#5a8ad6', '#3a62a8'], ['#e0a93a', '#b07c20']][v % 3];
  shadow(c, x, y, 13);
  px(c, cols[1], x + 2, y + 4, 12, 10);
  px(c, cols[0], x + 2, y + 4, 12, 8);
  px(c, '#fffaf0', x + 2, y + 4, 12, 1);
  // letter
  px(c, '#fffaf0', x + 6, y + 6, 1, 5);
  px(c, '#fffaf0', x + 9, y + 6, 1, 5);
  px(c, '#fffaf0', x + 7, y + 8, 2, 1);
  px(c, '#fffaf0', x + 7, y + 6, 2, 1);
}

function giftBox(c: Ctx, x: number, y: number, v: number): void {
  const box = ['#8fd07a', '#b58ae0', '#7fb0e0'][v % 3];
  shadow(c, x, y, 13);
  px(c, '#3d3347', x + 2, y + 5, 12, 10);
  px(c, box, x + 3, y + 6, 10, 8);
  px(c, '#d6525e', x + 7, y + 6, 2, 8);
  px(c, '#d6525e', x + 3, y + 8, 10, 2);
  px(c, '#d6525e', x + 5, y + 3, 2, 3); // bow
  px(c, '#d6525e', x + 9, y + 3, 2, 3);
  px(c, '#fffaf0', x + 3, y + 6, 10, 1);
}

function crystal(c: Ctx, x: number, y: number, bm: Biome, v: number): void {
  shadow(c, x, y, 12);
  const dark = bm.treeDark;
  const light = bm.treeLight;
  // main spire
  const h = 12 - (v === 2 ? 2 : 0);
  for (let i = 0; i < h; i++) {
    const w = Math.max(1, Math.min(5, Math.round(i * 0.7)));
    px(c, dark, x + 8 - w, y + 14 - h + i, w, 1);
    px(c, light, x + 8, y + 14 - h + i, w, 1);
  }
  px(c, '#ffffff', x + 8, y + 15 - h, 1, 3);
  // side shard
  const sx = v === 1 ? x + 2 : x + 11;
  for (let i = 0; i < 6; i++) {
    const w = Math.max(1, Math.round(i * 0.5));
    px(c, dark, sx + 1 - w, y + 9 + i, w, 1);
    px(c, light, sx + 1, y + 9 + i, w, 1);
  }
  px(c, bm.snow, sx + 1, y + 10, 1, 1);
}

function ashRock(c: Ctx, x: number, y: number, v: number): void {
  shadow(c, x, y, 13);
  px(c, '#2e2430', x + 2, y + 6, 12, 8);
  px(c, '#2e2430', x + 4, y + 3 + v, 5, 3);
  px(c, '#2e2430', x + 9, y + 5, 3, 1);
  px(c, '#4a3a46', x + 3, y + 6, 6, 6);
  px(c, '#4a3a46', x + 5, y + 4 + v, 3, 2);
  px(c, '#6e5668', x + 4, y + 6, 2, 2);
  px(c, '#e0503a', x + 10, y + 10, 2, 1); // ember crack
  px(c, '#f6a04a', x + 11, y + 10, 1, 1);
}

export function drawObstacle(c: Ctx, x: number, y: number, bm: Biome, tx: number, ty: number): void {
  const h = (tx * 73856093) ^ (ty * 19349663);
  const r = (h >>> 0) % 100;
  const v = (tx * 7 + ty * 13) % 3;
  switch (bm.style) {
    case 'meadow':
      if (r < 6) candyCane(c, x, y);
      else if (r < 12) cookieRock(c, x, y);
      else pine(c, x, y, bm, v);
      break;
    case 'frost':
      if (r < 40) snowBush(c, x, y, bm);
      else if (r < 60) iceBoulder(c, x, y);
      else pine(c, x, y, bm, v);
      break;
    case 'toy':
      if (r < 14) toyBlock(c, x, y, v);
      else if (r < 22) giftBox(c, x, y, v);
      else bareTree(c, x, y, bm.treeDark, v, r < 60);
      break;
    case 'crystal':
      if (r < 70) crystal(c, x, y, bm, v);
      else pine(c, x, y, bm, v);
      break;
    case 'ash':
      if (r < 55) ashRock(c, x, y, v % 2);
      else bareTree(c, x, y, '#2e2430', v, false);
      break;
  }
}

// ───────────────────────── ponds (kind 2) ─────────────────────────
export function drawPond(c: Ctx, x: number, y: number, bm: Biome, edgeTop: boolean, v: number): void {
  px(c, bm.pond, x, y, T, T);
  switch (bm.style) {
    case 'frost': // thin ice with cracks
      px(c, bm.pondHi, x + 1, y + 2, 6, 1);
      px(c, '#ffffff', x + 3 + v, y + 6, 1, 4);
      px(c, '#ffffff', x + 4 + v, y + 9, 4, 1);
      px(c, '#ffffff', x + 10, y + 3 + v, 1, 3);
      break;
    case 'crystal': // glowing pool
      px(c, bm.pondHi, x + 2, y + 3, 5, 1);
      px(c, '#ffffff', x + 4 + v * 3, y + 8, 1, 1);
      px(c, '#e8dcff', x + 11 - v, y + 11, 2, 1);
      break;
    case 'ash': // lava with a dark crust
      px(c, '#e0503a', x + 2 + v, y + 4, 6, 2);
      px(c, '#f6c94a', x + 4 + v, y + 4, 2, 1);
      px(c, '#7a2a30', x + 9, y + 9 - v, 5, 2);
      px(c, '#f6a04a', x + 3, y + 11, 3, 1);
      break;
    default:
      px(c, bm.pondHi, x + 2, y + 3, 5, 1);
      px(c, bm.pondHi, x + 9, y + 9, 4, 1);
  }
  if (edgeTop) px(c, bm.style === 'ash' ? '#2e2430' : bm.snow, x, y, T, 2); // shoreline lip
  px(c, 'rgba(61,51,71,0.25)', x, y + T - 1, T, 1);
}

// ───────────────────────── ground decor (free tiles) ─────────────────────────
export function drawGroundDecor(c: Ctx, x: number, y: number, bm: Biome, rnd: () => number): void {
  const r = rnd();
  if (r > 0.07) return;
  const ox = x + Math.floor(rnd() * 11);
  const oy = y + Math.floor(rnd() * 11);
  const k = rnd();
  switch (bm.style) {
    case 'meadow':
      if (k < 0.5) { px(c, '#e889a0', ox, oy, 1, 1); px(c, '#e889a0', ox + 2, oy + 1, 1, 1); px(c, '#5fa07a', ox + 1, oy + 2, 1, 2); }
      else { px(c, '#b0703c', ox, oy, 2, 1); px(c, '#8a5428', ox + 3, oy + 1, 1, 1); }
      break;
    case 'frost':
      if (k < 0.6) { px(c, 'rgba(255,255,255,0.85)', ox, oy + 2, 6, 2); px(c, 'rgba(255,255,255,0.85)', ox + 1, oy + 1, 4, 1); px(c, 'rgba(90,138,184,0.25)', ox, oy + 4, 6, 1); }
      else { px(c, '#ffffff', ox, oy, 1, 1); px(c, '#b0d8f8', ox + 1, oy + 1, 1, 1); }
      break;
    case 'toy':
      if (k < 0.35) { px(c, '#8a8a96', ox, oy, 3, 3); px(c, bm.ground[0], ox + 1, oy + 1, 1, 1); } // gear
      else if (k < 0.7) { px(c, ['#d6525e', '#5a8ad6', '#e0a93a'][Math.floor(rnd() * 3)], ox, oy, 2, 2); } // tiny block
      else { px(c, '#c8a878', ox, oy, 3, 1); px(c, '#c8a878', ox + 1, oy + 1, 2, 1); } // wood shaving
      break;
    case 'crystal':
      if (k < 0.6) { px(c, bm.treeLight, ox, oy + 1, 1, 2); px(c, '#ffffff', ox, oy, 1, 1); px(c, bm.treeLight, ox + 2, oy + 2, 1, 1); }
      else { px(c, '#7fe0e8', ox, oy + 1, 3, 1); px(c, '#e8dcff', ox + 1, oy, 1, 1); } // glow-moss
      break;
    case 'ash':
      if (k < 0.5) { px(c, '#7a6a72', ox, oy, 4, 1); px(c, '#7a6a72', ox + 2, oy + 1, 3, 1); } // crack
      else if (k < 0.8) { px(c, '#6e5668', ox, oy, 2, 2); }
      else { px(c, '#e0503a', ox, oy, 1, 1); } // cooling ember
      break;
  }
}

// ───────────────────────── weather (screen space) ─────────────────────────
interface Particle { x: number; y: number; s: number; ph: number; col: string; life: number }
const W_COUNT: Record<BiomeWeather, number> = { snow: 36, blizzard: 115, confetti: 22, sparkle: 18, embers: 30 };
const CONFETTI = ['#d6525e', '#f6c94a', '#7fe0e8', '#8fd07a', '#b58ae0'];
let parts: Particle[] = [];
let curWeather: BiomeWeather | null = null;
let lastCam: { x: number; y: number } | null = null;

function spawn(w: BiomeWeather, vw: number, vh: number, anywhere: boolean): Particle {
  const x = Math.random() * vw;
  const y = anywhere ? Math.random() * vh : (w === 'embers' ? vh + 4 : -4);
  const col = w === 'confetti' ? CONFETTI[Math.floor(Math.random() * CONFETTI.length)]
    : w === 'embers' ? (Math.random() < 0.6 ? '#f6a04a' : '#e0503a')
    : w === 'sparkle' ? (Math.random() < 0.5 ? '#ffffff' : '#e8dcff') : '#ffffff';
  return { x, y, s: 0.6 + Math.random() * 0.8, ph: Math.random() * Math.PI * 2, col, life: anywhere ? Math.random() : 0 };
}

const GUST = ['#ffffff8c', '#ffffffa6', '#ffffffcc', '#ffffffe8'];
export function drawWeather(c: Ctx, w: BiomeWeather, dt: number, tSec: number, camX: number, camY: number, vw: number, vh: number): void {
  if (curWeather !== w) {
    curWeather = w;
    parts = Array.from({ length: W_COUNT[w] }, () => spawn(w, vw, vh, true));
    lastCam = null;
  }
  // particles live in the air above the map: shift them with the camera so walking feels like moving through them
  const dcx = lastCam ? camX - lastCam.x : 0;
  const dcy = lastCam ? camY - lastCam.y : 0;
  lastCam = { x: camX, y: camY };
  const wrap = (p: Particle): void => {
    if (p.x < -6) p.x += vw + 12; else if (p.x > vw + 6) p.x -= vw + 12;
    if (p.y < -8) p.y += vh + 16; else if (p.y > vh + 8) p.y -= vh + 16;
  };
  for (const p of parts) {
    p.x -= dcx * 0.9;
    p.y -= dcy * 0.9;
    p.ph += dt;
    switch (w) {
      case 'snow': {
        p.y += (10 + p.s * 12) * dt;
        p.x += Math.sin(p.ph * 1.3) * 8 * dt; // eased sway
        wrap(p);
        const sz = p.s > 1.1 ? 2 : 1;
        px(c, 'rgba(255,255,255,0.85)', Math.round(p.x), Math.round(p.y), sz, sz);
        break;
      }
      case 'blizzard': {
        const gust = 0.85 + 0.48 * Math.sin(tSec * 1.4); // gusts swell and ease off
        p.x += (100 + p.s * 74) * gust * dt;
        p.y += (30 + p.s * 18) * dt;
        wrap(p);
        c.fillStyle = GUST[Math.min(3, Math.floor(p.s * 2))];
        c.fillRect(Math.round(p.x), Math.round(p.y), p.s > 1.1 ? Math.round(6 * gust) : 2, 1);
        if (p.s > 1.22 && gust > 0.9) px(c, '#d6edff99', Math.round(p.x) - 5, Math.round(p.y) - 1, 5, 1);
        break;
      }
      case 'confetti': {
        p.y += (8 + p.s * 6) * dt;
        p.x += Math.sin(p.ph * 2) * 10 * dt;
        wrap(p);
        const flip = Math.abs(Math.cos(p.ph * 4)); // spinning paper: width eases thin/wide
        px(c, p.col, Math.round(p.x), Math.round(p.y), Math.max(1, Math.round(flip * 3)), 2);
        break;
      }
      case 'sparkle': {
        p.life += dt * (0.35 + p.s * 0.2);
        p.y -= 3 * dt;
        if (p.life >= 1) { Object.assign(p, spawn(w, vw, vh, true)); p.life = 0; }
        wrap(p);
        const k = Math.sin(p.life * Math.PI); // ease in, peak, ease out
        const k2 = k * k;
        const x = Math.round(p.x);
        const y = Math.round(p.y);
        c.globalAlpha = k2;
        px(c, p.col, x, y, 1, 1);
        if (k2 > 0.35) { px(c, p.col, x - 1, y, 3, 1); px(c, p.col, x, y - 1, 1, 3); }
        if (k2 > 0.8) { px(c, p.col, x - 2, y, 5, 1); px(c, p.col, x, y - 2, 1, 5); }
        c.globalAlpha = 1;
        break;
      }
      case 'embers': {
        p.y -= (10 + p.s * 14) * dt;
        p.x += Math.sin(p.ph * 1.7) * 9 * dt;
        p.life += dt * 0.25;
        if (p.life >= 1) { Object.assign(p, spawn(w, vw, vh, false)); }
        wrap(p);
        const fl = 0.55 + 0.45 * Math.sin(p.ph * 9 + p.s * 5); // flicker
        c.globalAlpha = Math.max(0, fl * (1 - p.life * 0.7));
        px(c, p.col, Math.round(p.x), Math.round(p.y), p.s > 1.1 ? 2 : 1, p.s > 1.1 ? 2 : 1);
        c.globalAlpha = 1;
        break;
      }
    }
  }
}
