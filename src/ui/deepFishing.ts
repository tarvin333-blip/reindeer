/**
 * DEEP FISHING, the screen (PATCH 285). Rules live in src/data/deepFish.ts. One canvas (2 CSS px per art px) shows the hero on the
 * bank and the magic water below; the panel under it is the tackle box, the two gauges or the catch. Opened from a pool in the
 * Wilds (`openPool`) or as a shop from the farm's FISH tab (`openTackle`).
 */
import { CATCHES, buyTackle, gearOf, HOOKS, hookOf, newDuel, newTackle, rodOf, RODS, rollCatch, RUNE_TIME, stepDuel, tapRune, type CatchDef, type Duel, type HookDef, type RodDef } from '../data/deepFish';
import { lootUse } from '../data/craft';
import { weedSeed } from '../data/farm';
import { LOOT_BY_ID } from '../data/exploreData';
import { STAGES } from '../data/itemsAndStages';
import { goodsTile, winterImage } from '../graphics/winterArt';
import { drawMenuHero } from '../graphics/heroSprites';
import { drawPixelIcon } from '../graphics/pixelPrimitives';
import { SFX } from '../audio/sfx';
import { persistSave, save } from '../state/saveStore';
import { bumpQuest } from '../state/questState';
import { renderFarmScreen } from './farmScreen';
import { refuse, showToast } from './screenManager';

export interface PoolVisit { zone: number; left: number; /** one try is used up */ spend: () => void; close: () => void }
type At = 'box' | 'wait' | 'bite' | 'duel' | 'won' | 'lost';
let visit: PoolVisit | undefined, at: At = 'box', sel = '', prey: CatchDef | undefined, duel: Duel | undefined, hold = false, timer = 0, raf = 0, last = 0, clock = 0, landed = 0, fresh = false, seedGot = '';
let W = 180, H = 200, fx = 90, fy = 150, vx = 0, face = 1, deepBg: HTMLCanvasElement | undefined, bgKey = '';
interface Bub { x: number; y: number; r: number; v: number; s: number }
let bubs: Bub[] = [];
const $ = (id: string): HTMLElement | null => document.getElementById(id);
const TOP = 58; // the surface, in art px
const hero = document.createElement('canvas');
/** Water of each zone: light at the surface to the dark below, then the bank, then weed. */
const WATER: string[][] = [
  ['#ffb3c8', '#ea86a8', '#b85a8c', '#7a3a70', '#4a2352', '#f3e3c8', '#d99a6a', '#8a3c74'], ['#a8dcf4', '#6cb4e0', '#3f82bc', '#285a92', '#183a68', '#f2f8ff', '#b4c8e6', '#2f6a9a'],
  ['#a4f2e0', '#58d0c0', '#2c9ca0', '#1c6c7c', '#124456', '#d6efe8', '#7ab8b8', '#1f8a86'], ['#c49af4', '#8a5cd4', '#5c38a4', '#3a2274', '#221244', '#4c3a6c', '#2c2146', '#6a3ab0'],
  ['#9cc8fa', '#4c88dc', '#2c5cae', '#1e3e80', '#122654', '#f0ead8', '#c8a858', '#28549c'], ['#ffd060', '#fa8a30', '#d0481c', '#86261a', '#4a1418', '#4a3a40', '#2a2028', '#b83a1a'],
  ['#ffc0dc', '#f47cb0', '#cc4c8c', '#8c306c', '#561c4c', '#f6c888', '#d08a50', '#b03c80'], ['#6c84d8', '#3c50a8', '#28367c', '#1a2256', '#0e1234', '#5a6a94', '#343e64', '#33489c'],
  ['#f4d88c', '#c89c48', '#90682c', '#5c401e', '#342414', '#b89058', '#6c4c28', '#7a5a26'], ['#b0ffe4', '#5cdcb8', '#2ea49c', '#24687c', '#1a3c5c', '#e8fbff', '#9cd4dc', '#2c9484']
];
const own = () => (save.tackle ||= newTackle());
const beaten = (z: number): boolean => (save.stars[STAGES.find(s => s.isBoss && s.zone === z)?.id ?? -1] || 0) > 0;
const icon = (id: string, big = false): string => `<canvas class="px ${big ? 'df-big' : ''}" data-icon="${id}" width="12" height="12"></canvas>`;

export function openPool(v: PoolVisit): void { visit = v; start(); }
export function openTackle(): void { visit = undefined; start(); }
function start(): void {
  SFX.open();
  at = 'box'; sel = own().rod; prey = undefined; duel = undefined; hold = false;
  $('deepFish')!.innerHTML = `<div class="df-top"><button class="px-btn" onclick="deepAct('close')">${icon('back')} <span>${visit ? 'LEAVE' : 'BACK'}</span></button><b class="px-font">${visit ? 'MAGIC POOL' : 'TACKLE BOX'}</b><span class="res-chip">${icon('coin')}<span id="dfCoins"></span></span></div>
    <div id="dfScene"><canvas id="dfCanvas" class="px"></canvas><div id="dfSign"></div></div><div id="dfPanel" class="farm-panel"></div>`;
  $('deepFish')!.classList.add('open');
  const cv = $('dfCanvas')!;
  cv.addEventListener('pointerdown', e => {
    if (!duel || at !== 'duel') return;
    const r = cv.getBoundingClientRect();
    if (duel.power === 'rune' && tapRune(duel, (e.clientX - r.left) / r.width, ((e.clientY - r.top) / r.height * H - TOP) / (H - TOP), 0.13, 0.17)) { SFX.note(); e.stopPropagation(); }
  });
  render(); fit(); last = performance.now();
  cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
}
function close(): void {
  SFX.close(); cancelAnimationFrame(raf); hold = false; duel = undefined;
  $('deepFish')!.classList.remove('open'); $('deepFish')!.innerHTML = '';
  persistSave();
  const v = visit; visit = undefined; if (v) v.close(); else renderFarmScreen();
}
function fit(): void {
  const box = $('dfScene'), cv = $('dfCanvas') as HTMLCanvasElement | null;
  if (!box || !cv || !box.clientWidth) return;
  const w = Math.ceil(box.clientWidth / 2), h = Math.ceil(box.clientHeight / 2);
  if (cv.width === w && cv.height === h) return;
  W = cv.width = w; H = cv.height = h; cv.style.width = `${w * 2}px`; cv.style.height = `${h * 2}px`;
  fx = W * 0.55; fy = TOP + (H - TOP) * 0.6;
}

/** The still part of the scene, built once per zone and size. */
function backdrop(zone: number): HTMLCanvasElement {
  const key = `${zone}|${W}|${H}`;
  if (deepBg && bgKey === key) return deepBg;
  const c = document.createElement('canvas'), p = WATER[zone - 1]; c.width = W; c.height = H;
  const g = c.getContext('2d')!, deep = H - TOP, dot = (x: number, y: number, col: string): void => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  g.fillStyle = '#1c2340'; g.fillRect(0, 0, W, TOP);
  for (let y = 0; y < TOP; y++) for (let x = 0; x < W; x++) { const k = (y / TOP) * 3 + ((x * 3 + y * 5) % 8) / 8 - 0.5; dot(x, y, ['#1c2340', '#283258', '#3a4674', '#55629a'][Math.max(0, Math.min(3, Math.floor(k)))]); }
  for (let i = 0; i < 24; i++) { const x = (i * 47) % W, y = (i * 29) % (TOP - 16); dot(x, y, i % 3 ? '#8f9cc8' : '#ffffff'); }
  // moon and far mountains on the horizon
  for (let j = -9; j <= 9; j++) { const w = Math.round(Math.sqrt(85 - j * j)) || 0; g.fillStyle = '#fff3cf'; g.fillRect(W - 38 - w, 16 + j, w * 2, 1); if (j > 1) { g.fillStyle = '#e4d4a8'; g.fillRect(W - 38 - w + 3, 16 + j, Math.max(0, w * 2 - 7), 1); } }
  for (let x = 0; x < W; x++) for (const [k, col] of [[0, p[3]], [1, p[4]]] as [number, string][]) { const h = Math.round((k ? 7 : 13) + Math.abs(((x * (k ? 0.9 : 0.6) + k * 17 + zone * 9) % 30) - 15) * (k ? 0.5 : 0.8) + Math.sin(x * 0.4) * 0.8); g.fillStyle = col; g.fillRect(x, TOP - h, 1, h); }
  // water in four soft steps, dithered where they meet; shafts of light fall in from the left
  for (let y = 0; y < deep; y++) for (let x = 0; x < W; x++) {
    const ray = [0.3, 0.52, 0.8].some((r, i) => Math.abs(x - W * r - y * 0.34 + (i % 2) * 4) < 7 - y / deep * 5 + i * 2) ? -0.55 * (1 - y / deep) : 0;
    const k = 0.35 + (y / deep) * 4.3 + ray + (((x * 5 + y * 3) % 7) / 7 - 0.5) * 0.55;
    dot(x, TOP + y, p[Math.max(0, Math.min(4, Math.floor(k)))]);
  }
  // the floor: soft stones and weed that leans with the current
  for (let x = 0; x < W; x++) { const h = 7 + Math.round(3 * Math.sin(x * 0.11 + zone) + 2 * Math.sin(x * 0.31)); g.fillStyle = p[4]; g.fillRect(x, H - h, 1, h); g.fillStyle = p[3]; g.fillRect(x, H - h, 1, 1); }
  // what sank here long ago
  tile(g, SUNK[zone % 5], W * 0.24, H - 21, false); tile(g, SUNK[(zone + 2) % 5], W * 0.8, H - 19, true);
  // the bank with its overhang
  for (let x = 0; x < 66; x++) { const y = TOP - 12 + (x > 56 ? (x - 56) ** 2 / 9 : 0) + (x % 7 === 0 ? 1 : 0), end = TOP + 15 - x * 0.22 + Math.sin(x * 0.45) * 2 + Math.sin(x * 0.19) * 2; g.fillStyle = p[6]; g.fillRect(x, Math.round(y), 1, Math.max(0, Math.round(end - y))); g.fillStyle = p[5]; g.fillRect(x, Math.round(y), 1, 5 + (x % 4)); }
  deepBg = c; bgKey = key;
  return c;
}
function tile(c: CanvasRenderingContext2D, id: string, x: number, y: number, flip = false, shade = ''): void {
  const [sheet, cols, n] = goodsTile(id), i = winterImage(sheet);
  if (!i.complete || n < 0) return;
  dark.width = dark.height = 40;
  const d = dark.getContext('2d')!;
  if (flip) d.setTransform(-1, 0, 0, 1, 40, 0);
  d.drawImage(i, (n % cols) * 40, Math.floor(n / cols) * 40, 40, 40, 0, 0, 40, 40);
  if (shade) { d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = 'source-in'; d.fillStyle = shade; d.fillRect(0, 0, 40, 40); }
  c.drawImage(dark, Math.round(x) - 20, Math.round(y) - 20);
}
const SUNK = ['deep_chest', 'deep_anchor', 'deep_coral', 'deep_bones', 'deep_egg'];
const dark = document.createElement('canvas');
function paint(dt: number): void {
  const c = ($('dfCanvas') as HTMLCanvasElement | null)?.getContext('2d');
  if (!c) return;
  const z = visit ? visit.zone : 2, p = WATER[z - 1], t = clock;
  c.drawImage(backdrop(z), 0, 0);
  // surface: broken lines that slide
  for (let x = 0; x < W; x += 1) if (x > 60 && Math.sin(x * 0.23 + t * 1.6) + Math.sin(x * 0.09 - t) > 0.2) { c.fillStyle = p[0]; c.fillRect(x, TOP + Math.round(Math.sin(x * 0.12 + t * 1.8)), 1, 2); c.fillStyle = '#ffffff'; if (Math.sin(x * 0.4 + t * 2) > 0.75) c.fillRect(x, TOP + Math.round(Math.sin(x * 0.12 + t * 1.8)), 1, 1); }
  // weed
  for (let i = 0; i < 9; i++) { const x0 = (i * 37 + 9) % W, n = 14 + (i * 7) % 20; for (let k = 0; k < n; k++) { c.fillStyle = k > n - 5 ? p[2] : p[7]; c.fillRect(Math.round(x0 + Math.sin(t * 1.1 + i + k * 0.16) * k * 0.13), H - 6 - k, k > n - 4 ? 2 : 3, 1); } }
  // bubbles climb and swing; they grow towards the surface
  if (Math.random() < dt * (duel && duel.left > 0 ? 14 : 2.4)) bubs.push({ x: at === 'duel' ? fx + (Math.random() - 0.5) * 24 : Math.random() * W, y: at === 'duel' ? fy : H - 6, r: 1 + Math.random() * 2, v: 14 + Math.random() * 14, s: Math.random() * 6 });
  bubs = bubs.filter(b => (b.y -= b.v * dt) > TOP + 3);
  for (const b of bubs) { const x = Math.round(b.x + Math.sin(t * 2 + b.s) * 3), y = Math.round(b.y), r = Math.round(b.r); c.fillStyle = p[0]; if (r < 2) c.fillRect(x, y, 1, 1); else { for (const [a, q, w, h] of RING[r]) c.fillRect(x + a, y + q, w, h); c.fillStyle = '#fff'; c.fillRect(x - 1, y - 1, 1, 1); } }
  // small shadows pass far below
  for (let i = 0; i < 3; i++) { const d = i % 2 ? 1 : -1, x = ((t * (6 + i * 3) * d + i * 90) % (W + 60) + W + 60) % (W + 60) - 30, y = TOP + (H - TOP) * (0.45 + i * 0.13) + Math.sin(t * 0.7 + i * 2) * 5; c.globalAlpha = 0.3; tile(c, `deep_${z}${i === 1 ? 'b' : 'a'}`, x, y, d > 0, p[4]); c.globalAlpha = 1; }
  // hero and rod: the rod leans back against the pull
  drawMenuHero(hero, {}, t);
  c.drawImage(hero, 8, TOP - 45);
  const strain = duel ? duel.ten : 0, tipX = 72 - Math.round(strain * 6), tipY = TOP - 40 + Math.round(strain * 11);
  // rod: a tapered line that bends under load
  for (let k = 0; k <= 30; k++) { const q = k / 30, x = 32 + (tipX - 32) * q, y = TOP - 20 + (tipY - TOP + 20) * (q + (q - q * q) * (0.5 + strain * 0.9)); c.fillStyle = ROD_INK[rodOf(own()).id][q < 0.25 ? 0 : k % 6 < 3 ? 1 : 2]; c.fillRect(Math.round(x), Math.round(y), 1, q < 0.4 ? 3 : 2); }
  const shake = strain > 0.85 ? Math.round(Math.sin(t * 60)) : 0;
  const line = (x: number, y: number, slack: number): void => { const n = Math.max(2, Math.round(Math.hypot(x - tipX, y - tipY))); for (let k = 0; k <= n; k++) { const q = k / n; c.fillStyle = strain > 0.85 ? '#ff7a6a' : '#ffffff'; c.fillRect(Math.round(tipX + (x - tipX) * q) + (k % 2 ? shake : 0), Math.round(tipY + (y - tipY) * q + slack * 4 * (q - q * q)), 1, 1); } };
  if (at === 'wait' || at === 'bite') {
    const dip = at === 'bite' ? 5 + Math.round(Math.sin(t * 22) * 2) : Math.round(Math.sin(t * 2)), x = Math.round(W * 0.62), y = TOP - 3 + dip;
    line(x, y, 9);
    c.fillStyle = '#d83a4a'; c.fillRect(x - 2, y, 5, 3); c.fillStyle = '#fff'; c.fillRect(x - 2, y + 3, 5, 2); c.fillStyle = '#7a1c2c'; c.fillRect(x, y - 3, 1, 3);
    // something in the dark comes closer
    const k = at === 'bite' ? 1 : Math.max(0, 1 - timer / 2.4);
    if (prey && k > 0) { c.globalAlpha = 0.25 + k * 0.6; tile(c, prey.id, W + 24 - (W + 24 - x) * k, TOP + (H - TOP) * 0.62 - k * ((H - TOP) * 0.62 - 26), false, p[4]); c.globalAlpha = 1; }
  } else if (at === 'duel' && duel && prey) {
    line(fx + (face > 0 ? 12 : -12), fy - 2, Math.max(0, 0.4 - strain) * 26);
    const wild = duel.left > 0 && duel.power !== 'rune';
    if (wild) for (let i = 1; i < 4; i++) { c.globalAlpha = 0.3 - i * 0.07; tile(c, prey.id, fx - vx * i * 0.045, fy + (duel.power === 'dive' ? -i * 7 : 0), face > 0, p[0]); }
    c.globalAlpha = 1;
    if (duel.power && duel.warn > 0) { c.globalAlpha = Math.floor(t * 12) % 2 ? 0.85 : 0.35; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) tile(c, prey.id, fx + a, fy + b, face > 0, SIGN[duel.power][1]); c.globalAlpha = 1; }
    tile(c, prey.id, fx, fy + Math.round(Math.sin(t * 5)), face > 0);
    for (const r of duel.runes) rune(c, Math.round(r.x * W), Math.round(TOP + r.y * (H - TOP)), duel.runes.indexOf(r), duel.left / (RUNE_TIME * (hookOf(own()).rune || 1)), !!r.hit);
  } else if (at === 'won' && prey) {
    // it leaps out of the water in a high arc and hangs before the hero, turning in its own light
    const k = Math.min(1, (t - landed) / 0.75), e = k * (2 - k), x = fx + (W * 0.6 - fx) * e, y = Math.min(fy, TOP + 20) + (TOP - 22 - Math.min(fy, TOP + 20)) * e - Math.sin(k * Math.PI) * 14 + (k === 1 ? Math.round(Math.sin(t * 2.4) * 2) : 0);
    if (k === 1) for (let i = 0; i < 12; i++) { const a = i * 0.5236 + t * 0.35, n = 21 + (i % 2) * 5 + Math.round(Math.sin(t * 3 + i)); for (let q = 17; q < n; q++) { c.fillStyle = q > n - 3 ? '#fff6cf' : '#ffd24a'; c.fillRect(Math.round(x + Math.cos(a) * q), Math.round(y + Math.sin(a) * q), q < n - 3 ? 2 : 1, 1); } }
    tile(c, prey.id, x, y);
    for (let i = 0; i < 16; i++) { const q = t - landed, X = W * 0.6 + (i - 7.5) * 5 * q * 2.2, Y = TOP - (40 + (i * 13) % 34) * q * 1.7 + 95 * q * q; if (q < 1.4 && Y < TOP + 2) { c.fillStyle = i % 3 ? p[0] : '#fff'; c.fillRect(Math.round(X), Math.round(Y), 2, i % 2 ? 3 : 2); } }
  } else if (at === 'box') line(tipX, TOP - 6, 0);
}
const RING: Record<number, number[][]> = { 2: [[-1, -2, 3, 1], [-1, 2, 3, 1], [-2, -1, 1, 3], [2, -1, 1, 3]], 3: [[-1, -3, 3, 1], [-1, 3, 3, 1], [-3, -1, 1, 3], [3, -1, 1, 3], [-2, -2, 1, 1], [2, -2, 1, 1], [-2, 2, 1, 1], [2, 2, 1, 1]] };
const ROD_INK: Record<string, string[]> = { rod_1: ['#4a2f1c', '#7a5230', '#96683e'], rod_2: ['#8a1c30', '#e04058', '#ffffff'], rod_3: ['#2a5a8c', '#6cc0f0', '#d8f6ff'], rod_4: ['#4a3c8c', '#a8a0f0', '#f4f0ff'], rod_5: ['#7a2a1c', '#e8dcc0', '#f07030'] };
/** A burning rune: a ring that runs out like a fuse, a sign inside. */
function rune(c: CanvasRenderingContext2D, x: number, y: number, k: number, left: number, hit: boolean): void {
  for (let a = 0; a < 44; a++) { const q = a / 44, on = q < left, X = Math.round(x + Math.sin(q * 6.283) * 12), Y = Math.round(y - Math.cos(q * 6.283) * 12); c.fillStyle = hit ? '#8dffb0' : on ? '#ffe07a' : '#7a4a20'; c.fillRect(X, Y, 2, 2); }
  c.fillStyle = hit ? 'rgba(60,200,120,.55)' : 'rgba(70,24,90,.7)'; for (let j = -9; j <= 9; j++) { const w = Math.round(Math.sqrt(90 - j * j)); c.fillRect(x - w + 1, y + j + 1, w * 2, 1); }
  c.fillStyle = hit ? '#eafff0' : '#fff2b8';
  const sign = [[[0, -5, 2, 11], [-4, -3, 4, 2], [2, 1, 4, 2]], [[-4, -5, 2, 11], [4, -5, 2, 11], [-2, -1, 6, 2]], [[0, -5, 2, 11], [-4, 3, 10, 2], [-2, -5, 6, 2]]][k % 3];
  for (const [a, b, w, h] of sign) c.fillRect(x + a, y + b, w, h);
}
const SIGN: Record<string, [string, string, string]> = { rush: ['IT RUNS! LET GO!', '#ff5a4a', 'LET GO'], dive: ['IT DIVES! HOLD!', '#5ac8ff', 'HOLD'], rune: ['RUNES! TAP THEM!', '#ffe07a', 'TAP'] };

function tick(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
  if (!$('deepFish')?.classList.contains('open')) return;
  raf = requestAnimationFrame(tick);
  fit();
  if (at === 'wait' && (timer -= dt) <= 0) { at = 'bite'; timer = 1.5; SFX.ching(); render(); }
  else if (at === 'bite' && (timer -= dt) <= 0) { showToast('It let go. Watch the float!'); cast(); }
  else if (at === 'duel' && duel && prey) {
    const had = duel.power, warned = duel.warn > 0;
    stepDuel(duel, dt, hold, prey, rodOf(own()), hookOf(own()));
    if (duel.power && !had) SFX.ching(true);
    if (warned && duel.warn <= 0 && duel.power !== 'rune') SFX.wind(900, 0.34, duel.power === 'rush' ? 1.25 : 0.8, 0.1, 0.4);
    // where it swims: a tired creature comes up to the bank, a rush tears it sideways, a dive pulls it down
    const wild = duel.left > 0, goX = duel.power === 'rush' && wild ? W * (Math.sin(duel.t * 5) > 0 ? 0.86 : 0.3) : W * (0.58 + Math.sin(duel.t * 0.8) * 0.22 * (0.4 + duel.stam)), goY = TOP + (H - TOP) * (duel.power === 'dive' && wild ? 0.84 : 0.2 + duel.stam * 0.5);
    const v0 = vx; vx += ((goX - fx) * (wild ? 4.5 : 1.6) - vx) * Math.min(1, dt * 5); fx = Math.max(22, Math.min(W - 22, fx + vx * dt)); fy += (goY - fy) * Math.min(1, dt * 2.2);
    if (Math.abs(v0) > 6) face = v0 > 0 ? 1 : -1;
    gauges();
    if (duel.done) finish(duel.done);
  }
  paint(dt);
}
function gauges(): void {
  const d = duel!, t = $('dfTen'), s = $('dfStam'), sign = $('dfSign');
  if (t) { t.style.left = `${(d.ten * 100).toFixed(1)}%`; t.classList.toggle('hot', d.ten > 0.85); }
  if (s) s.style.width = `${Math.max(0, d.stam * 100).toFixed(1)}%`;
  const text = d.power ? SIGN[d.power][0] : d.ten < 0.12 ? 'THE LINE IS LOOSE!' : d.ten > 0.88 ? 'IT WILL SNAP!' : '';
  if (sign && sign.textContent !== text) { sign.textContent = text; sign.style.color = d.power ? SIGN[d.power][1] : '#ffd0a0'; }
  sign?.classList.toggle('warn', d.warn > 0);
}
function cast(): void {
  const v = visit;
  if (!v || v.left <= 0) return;
  prey = rollCatch(v.zone, hookOf(own())); at = 'wait'; timer = 1.6 + Math.random() * 2; duel = undefined; hold = false;
  SFX.farm('cast'); render();
}
function finish(done: number): void {
  hold = false;
  $('dfSign')!.textContent = '';
  visit!.left--; visit!.spend();
  if (done === 1) {
    const id = prey!.id, t = own();
    fresh = !t.seen.includes(id);
    if (fresh) t.seen.push(id);
    (save.loot ||= {})[id] = (save.loot[id] || 0) + 1;
    seedGot = weedSeed(save.farm) || '';
    if (seedGot) save.loot[seedGot] = (save.loot[seedGot] || 0) + 1;
    bumpQuest('deep_fish'); if (fresh) bumpQuest('deep_new');
    if (prey!.kind === 'rare') bumpQuest('deep_rare');
    at = 'won'; landed = clock; SFX.farm('catch');
  } else { at = 'lost'; seedGot = done === -1 ? 'snap' : 'gone'; SFX.lose(); }
  persistSave(); render();
}
function boxPanel(): string {
  const t = own(), g = gearOf(sel) || RODS[0], rod = sel.startsWith('rod_') ? g as RodDef : undefined, mine = t.own.includes(g.id), used = t.rod === g.id || t.hook === g.id, open = !g.zone || beaten(g.zone);
  const cell = (x: RodDef | HookDef): string => { const has = t.own.includes(x.id), ok = has || !x.zone || beaten(x.zone); return `<button class="icon-tile ${x.id === sel ? 'sel' : ''} ${ok ? '' : 'locked'}" title="${x.name}" onclick="deepAct('sel','${x.id}')"><canvas class="px ${ok ? '' : 'mystery-silhouette'}" data-icon="${x.id}" width="12" height="12"></canvas>${t.rod === x.id || t.hook === x.id ? '<span class="slot-badge">ON</span>' : ''}</button>`; };
  const bar = (n: string, v: number): string => `<span>${n} <i class="df-pips">${Array.from({ length: 5 }, (_, i) => `<i class="${i < v ? 'on' : ''}"></i>`).join('')}</i></span>`;
  const stats = rod ? `<div class="df-stats">${bar('POWER', RODS.indexOf(rod) + 1)}${bar('LINE', Math.round((rod.line - 0.88) * 8))}${bar('GRIP', Math.round((rod.grip - 0.14) * 30))}</div>` : '';
  return `<div class="df-strip">${RODS.map(cell).join('')}</div><div class="df-strip">${HOOKS.map(cell).join('')}</div>
    <div class="info-text"><b>${g.name}</b> <span class="df-note">${g.what}</span>${stats}</div>
    <div class="info-actions"><span class="info-price">${mine ? `Found ${t.seen.length}/${CATCHES.length + 1}` : `<b class="${save.coins < g.cost ? 'short' : ''}">${g.cost}\u00a0G</b>`}</span>
    ${mine ? used ? '' : `<button class="px-btn" onclick="deepAct('use')">USE THIS</button>` : `<button class="px-btn ${visit ? '' : 'btn-gold'}" ${open && save.coins >= g.cost ? '' : 'disabled'} onclick="deepAct('buy')">${open ? 'BUY' : `🔒 GUARDIAN ${g.zone}`}</button>`}
    ${visit ? `<button class="px-btn btn-gold" ${visit.left > 0 ? '' : 'disabled'} onclick="deepAct('cast')">${visit.left > 0 ? `CAST (${visit.left})` : 'POOL IS CALM'}</button>` : ''}</div>`;
}
function render(): void {
  const p = $('dfPanel'), coins = $('dfCoins');
  if (!p) return;
  if (coins) coins.textContent = String(save.coins);
  p.dataset.at = at;
  if (at === 'box') p.innerHTML = boxPanel();
  else if (at === 'wait' || at === 'bite') p.innerHTML = `<div class="info-text">${at === 'bite' ? '<b>A BITE! Pull now!</b>' : 'Something moves down there. Wait until the float dips...'}</div><div class="info-actions"><button class="px-btn ${at === 'bite' ? 'btn-berry' : ''} df-wide" onclick="deepAct('${at === 'bite' ? 'hook' : 'stop'}')">${at === 'bite' ? 'PULL!' : 'STOP'}</button></div>`;
  else if (at === 'duel' && duel) p.innerHTML = `<div class="df-row"><span>LV.${prey!.lv}</span><div class="df-bar"><i id="dfStam"></i></div></div>
      <div class="df-row"><span>LINE</span><div class="df-bar df-ten"><b style="left:${(duel.mid - duel.half) * 100}%;width:${duel.half * 200}%"></b><i id="dfTen"></i></div></div>
      <div class="info-text">Hold to reel, let go to give line. Stay in the gold.</div><button class="px-btn btn-gold df-hold" data-hold>HOLD TO REEL</button>`;
  else if (at === 'won') { const d = LOOT_BY_ID[prey!.id]; p.innerHTML = `<div class="df-got">${icon(prey!.id, true)}<div><b>${d.name}</b>${fresh ? ' <span class="info-tag df-new">NEW!</span>' : ''}<div class="info-text">${lootUse(prey!.id)}. Sells for ${d.price}\u00a0G.${seedGot ? `<br><b>In the weed: ${LOOT_BY_ID[seedGot].name}</b>` : ''}</div></div></div>${again()}`; }
  else p.innerHTML = `<div class="info-text"><b>${seedGot === 'snap' ? 'SNAP! The line was too tight.' : 'It slipped away.'}</b><br>${prey!.lv > rodOf(own()).power + 2 ? `This one was LV.${prey!.lv}: a stronger rod would hold it.` : seedGot === 'snap' ? 'Let go when it runs, and before the marker turns red.' : 'Keep the line under tension, and hold when it dives.'}</div>${again()}`;
  p.querySelectorAll<HTMLCanvasElement>('canvas[data-icon]').forEach(el => drawPixelIcon(el, el.dataset.icon!));
  $('deepFish')!.querySelectorAll<HTMLCanvasElement>('.df-top canvas[data-icon]').forEach(el => drawPixelIcon(el, el.dataset.icon!));
}
const again = (): string => `<div class="info-actions"><button class="px-btn" onclick="deepAct('box')">TACKLE BOX</button><button class="px-btn btn-gold" onclick="deepAct('${visit!.left > 0 ? 'cast' : 'close'}')">${visit!.left > 0 ? `CAST (${visit!.left})` : 'DONE'}</button></div>`;
export function deepAct(a: string, v = ''): void {
  if (a === 'close') { if (at === 'duel') { refuse('Not now, it is on the line!'); return; } close(); return; }
  if (a === 'sel') { SFX.click(); sel = v; }
  else if (a === 'use') { SFX.wear('weapon'); if (sel.startsWith('rod_')) own().rod = sel; else own().hook = sel; persistSave(); }
  else if (a === 'buy') { if (!buyTackle(save, sel, beaten)) { refuse('Not enough coins'); return; } SFX.pay(); bumpQuest('tackle'); persistSave(); }
  else if (a === 'cast') { cast(); return; }
  else if (a === 'stop' || a === 'box') { SFX.click(); at = 'box'; prey = undefined; }
  else if (a === 'hook' && at === 'bite') { SFX.crunch(1); at = 'duel'; duel = newDuel(prey!, rodOf(own())); fx = W * 0.62; fy = TOP + 30; vx = 0; hold = false; }
  render();
}
export function initDeepFishing(): void {
  const box = $('deepFish')!;
  box.addEventListener('pointerdown', e => { if (at === 'duel' && !(e.target as HTMLElement).closest('.df-top')) { hold = true; e.preventDefault(); } });
  const up = (): void => { hold = false; };
  for (const k of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(k, up);
  window.addEventListener('keydown', e => {
    if (!box.classList.contains('open')) return;
    if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); if (at === 'bite' && !e.repeat) deepAct('hook'); else if (at === 'duel') hold = true; }
  }, true);
  window.addEventListener('keyup', e => { if (e.code === 'Space') hold = false; });
}
/** Test hook. */
export const deepDebug = () => ({ duel, prey, at, set: (c: CatchDef) => { prey = c; } });
