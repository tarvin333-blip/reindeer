import { getUnitById, getUnitColorGroup, type UnitColorGroup } from '../data/units';
import { save } from '../state/saveStore';
import { sharedImage } from './assetLoader';
import type { EnemyObstacleType } from './gridTileRenderer';

/**
 * Board blocks (PATCH 187, user). Every block is composed once on its own small pixel grid and cached at
 * the board's device resolution, so the draw loop only blits. Clear coloured jelly with the unit inside = yours, dark slate
 * tiles = the enemy's, round baubles = Crash Orbs.
 */
export const UNIT_SHEET = `${import.meta.env.BASE_URL}assets/units/units-32.png`;
/** One emblem per unit, same columns: what flies out when an evolved unit bursts (PATCH 287). */
export const EMBLEM_SHEET = `${import.meta.env.BASE_URL}assets/units/emblems-32.png`;
export const OBSTACLE_SHEET = `${import.meta.env.BASE_URL}assets/units/obstacles-32.png`;
/** Column order of units-32.png; row 1 = the evolved forms. */
export const UNIT_ORDER = ['ginger_scout', 'elf_barista', 'stag_knight', 'snow_princess', 'polar_guardian', 'cocoa_slime', 'penguin_mage', 'candy_rogue', 'yeti_cub', 'bell_fairy', 'nutcracker', 'winter_owl', 'pine_spirit', 'ice_fox', 'snowman_king', 'krampus_imp', 'mrs_claus', 'crystal_golem', 'star_angel', 'santa_brawler'];
/** Column order of obstacles-32.png; its 4 rows are the idle frames (PATCH 189). */
const OBSTACLE_ORDER = ['ice', 'bomb', 'armor', 'armor1', 'meteor', 'vineroot', 'vine', 'curse', 'snowball', 'snowbig', 'gear', 'gearloose', 'ingot', 'slag', 'lantern', 'mould'];
/** The picture follows the state of the block, not only its kind. */
function look(type: EnemyObstacleType, hp: number, timer?: number): string {
  if (type === 'armor') return hp <= 1 ? 'armor1' : 'armor';
  if (type === 'snowball') return hp >= 3 ? 'snowbig' : 'snowball';
  if (type === 'gear') return hp <= 1 ? 'gearloose' : 'gear';
  if (type === 'ingot') return timer ? 'ingot' : 'slag';
  return type;
}

interface Tone { ink: string; lip: string; rim: string; hi: string; plate: string; glow: string; dot: string }
const TONES: Record<UnitColorGroup, Tone> = {
  crimson: { ink: '#4a1428', lip: '#96243c', rim: '#dc4458', hi: '#ff8f8c', plate: '#f2a0a4', glow: '#ffd2cc', dot: '#e47c86' },
  frost: { ink: '#142c58', lip: '#24589c', rim: '#3c94e0', hi: '#8cd2ff', plate: '#94c8f2', glow: '#d2eeff', dot: '#6cacdf' },
  emerald: { ink: '#103c34', lip: '#1c7450', rim: '#34b26c', hi: '#8cec9c', plate: '#92d8ac', glow: '#d4f8d4', dot: '#62bc88' },
  gold: { ink: '#54300c', lip: '#a8641c', rim: '#f0ac2c', hi: '#ffe67c', plate: '#f4d484', glow: '#fff4c4', dot: '#deac4c' }
};
const SLATE: Tone = { ink: '#181428', lip: '#28243c', rim: '#4c4866', hi: '#7c7898', plate: '#6e6c94', glow: '#a09ec4', dot: '#504c74' };
const NOVA: Tone[] = [['#e4547c', '#ffa4b4'], ['#f0a02c', '#ffe07c'], ['#8c64e4', '#ccacff']].map(([rim, hi]) => ({ ink: '#281450', lip: '#5c2c94', rim, hi, plate: '#3c2474', glow: '#6c44b4', dot: '#c8a4ff' }));

/** Device pixels per canvas unit: the board and the NEXT box set it before drawing. */
let k = 1;
export function setTileScale(scale: number): void { k = scale; }
export const boardScale = (): number => ((window.devicePixelRatio || 1) > 1.25 ? 2 : 1);

const cache = new Map<string, HTMLCanvasElement>();
type C = CanvasRenderingContext2D;
const CORNER = [[], [1], [2, 1], [3, 1, 1], [4, 2, 1, 1]];

function canvasOf(w: number, h: number): [HTMLCanvasElement, C] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, w); cv.height = Math.max(1, h);
  const c = cv.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  return [cv, c];
}

function rr(c: C, x: number, y: number, w: number, h: number, r: number, col: string): void {
  const inset = CORNER[r];
  c.fillStyle = col;
  for (let i = 0; i < h; i++) {
    const d = inset[Math.min(i, h - 1 - i)] ?? 0;
    if (w > d * 2) c.fillRect(x + d, y + i, w - d * 2, 1);
  }
}

function sprite(sheet: string, col: number): HTMLImageElement | null {
  const img = sharedImage(sheet);
  return col >= 0 && img.complete && img.naturalWidth > col * 32 ? img : null;
}

/** Raised tile: ink edge, thick lower lip, lit upper rim, sunk plate with a glow behind the character. */
function paintTile(c: C, w: number, h: number, t: Tone, frame: Tone): void {
  rr(c, 1, 1, w - 2, h - 2, 4, t.ink);
  rr(c, 2, 2, w - 4, h - 4, 3, frame.lip);
  rr(c, 2, 2, w - 4, h - 7, 3, frame.hi);
  rr(c, 3, 3, w - 5, h - 8, 3, frame.rim);
  rr(c, 5, 5, w - 10, h - 13, 3, t.lip);
  rr(c, 5, 6, w - 10, h - 14, 3, t.plate);
  // stepped glow with one checker ring, no blur
  const cx = w / 2, cy = h / 2, rx = (w - 10) / 2, ry = (h - 13) / 2;
  c.fillStyle = t.glow;
  for (let y = 7; y < h - 9; y++) for (let x = 6; x < w - 6; x++) {
    const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
    if (d < 0.68 || (d < 0.84 && (x + y) % 2 === 0)) c.fillRect(x, y, 1, 1);
  }
  c.fillStyle = t.dot;
  for (const [x, y] of [[7, h - 11], [w - 8, h - 11], [w - 8, 8]]) c.fillRect(x, y, 1, 1);
}

const rgba = (hex: string, a: number): string => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
const ROUND = [6, 4, 3, 2, 1, 1];
/** Row by row jelly silhouette: `d` = distance from the outer edge. */
function gel(c: C, w: number, h: number, d: number, col: (v: number) => string): void {
  const x0 = 1 + d, y0 = 1 + d, W = w - 2 - d * 2, H = h - 2 - d * 2;
  for (let i = 0; i < H; i++) {
    const n = Math.max(0, (ROUND[Math.min(i, H - 1 - i)] ?? 0) - Math.floor(d / 2));
    c.clearRect(x0 + n, y0 + i, W - n * 2, 1);
    c.fillStyle = col(i / (H - 1));
    c.fillRect(x0 + n, y0 + i, W - n * 2, 1);
  }
}

/** Clear jelly in the block's colour (PATCH 189, user): thick coloured rim, see-through middle, light pooled at the bottom. */
function paintJelly(c: C, w: number, h: number, t: Tone, gold: boolean): void {
  const edge = gold ? TONES.gold : t;
  gel(c, w, h, 0, () => rgba(edge.ink, 0.92));
  gel(c, w, h, 1, v => rgba(v < 0.5 ? edge.hi : edge.rim, 0.96));
  if (gold) gel(c, w, h, 2, () => rgba(edge.lip, 0.95));
  const d = gold ? 3 : 2;
  gel(c, w, h, d, v => rgba(v < 0.6 ? t.rim : t.lip, 0.9));
  gel(c, w, h, d + 1, v => rgba(v < 0.1 ? t.hi : t.rim, 0.8));
  // milky light at the top, clear colour in the middle, bright pool at the bottom, blended with a checker
  const x0 = d + 4, x1 = w - d - 4, y0 = d + 4, y1 = h - d - 4, steps = 7;
  const milk = [0.5, 0.38, 0.26, 0.16, 0.12, 0.2, 0.42, 0.62].map(a => rgba(t.hi, a));
  for (let y = y0; y < y1; y++) {
    const v = (y - y0) / (y1 - y0) * steps, n = Math.min(steps, Math.floor(v));
    if (v % 1 <= 0.5) { c.fillStyle = milk[n]; c.fillRect(x0, y, x1 - x0, 1); continue; }
    for (const lift of [0, 1]) {
      c.fillStyle = milk[Math.min(steps, n + lift)];
      for (let x = x0 + ((x0 + y + lift) % 2); x < x1; x += 2) c.fillRect(x, y, 1, 1);
    }
  }
  // a soft halo keeps a blue unit readable inside blue jelly
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.36;
  c.fillStyle = rgba(t.glow, 0.42);
  for (let y = y0; y < y1; y++) {
    const dy = y + 0.5 - cy, half = (r: number) => Math.sqrt(Math.max(0, r * r - dy * dy));
    const a = Math.round(cx - half(R * 0.82)), b = Math.round(cx + half(R * 0.82));
    if (b > a) c.fillRect(a, y, b - a, 1);
    for (let x = Math.max(x0, Math.round(cx - half(R * 1.02))); x < Math.min(x1, cx + half(R * 1.02)); x++) if ((x < a || x >= b) && (x + y) % 2 === 0) c.fillRect(x, y, 1, 1);
  }
}

/** What sits on top of the unit: a thin colour film (it is INSIDE the jelly), bubbles and hard wet highlights. */
function paintGloss(c: C, w: number, h: number, t: Tone, gold: boolean): void {
  const d = gold ? 4 : 3;
  const film = (y: number, n: number, a: number) => { c.fillStyle = rgba(t.rim, a); c.fillRect(d + 1, y, w - 2 - d * 2, n); };
  film(d + 1, h - 2 - d * 2, 0.12);
  film(Math.round(h * 0.7), h - d - 1 - Math.round(h * 0.7), 0.2);
  // light pooled along the bottom
  c.fillStyle = rgba(t.glow, 0.75); c.fillRect(d + 5, h - d - 3, w - d * 2 - 10, 1);
  c.fillStyle = rgba(t.hi, 0.6); c.fillRect(d + 3, h - d - 4, w - d * 2 - 6, 1);
  // bubbles
  for (const [x, y] of [[w - d - 6, h - d - 9], [d + 4, h - d - 8], [w - d - 9, h - d - 6]]) {
    c.fillStyle = rgba(t.glow, 0.8); c.fillRect(x, y, 2, 2);
    c.fillStyle = '#ffffff'; c.fillRect(x, y, 1, 1);
  }
  // window highlight: long bar + dot top left, thin line down the right side
  const L = Math.max(7, Math.round(w * 0.3));
  c.fillStyle = 'rgba(255,255,255,.92)';
  const big = Math.min(w, h) > 50 ? 1 : 0; // fused blocks get a thicker highlight
  c.fillRect(d + 4, d + 1, L, 1 + big); c.fillRect(d + 2, d + 2 + big, L - 2, 1 + big);
  c.fillRect(d + 1, d + 4, 2 + big, 4 + big * 4); c.fillRect(d + 6 + L, d + 1, 2 + big, 2 + big);
  c.fillStyle = 'rgba(255,255,255,.5)';
  c.fillRect(d + 1, d + 8, 1, 2); c.fillRect(w - d - 2, d + 5, 1, Math.round(h * 0.28));
  c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(w - d - 4, h - d - 4, 2, 1); c.fillRect(w - d - 3, h - d - 5, 1, 1);
}

function disc(c: C, cx: number, cy: number, r: number, col: string): void {
  c.fillStyle = col;
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    const half = Math.sqrt(Math.max(0, r * r - (y + 0.5 - cy) ** 2));
    const x0 = Math.round(cx - half), x1 = Math.round(cx + half);
    if (x1 > x0) c.fillRect(x0, y, x1 - x0, 1);
  }
}

/** Crash Orb: a glossy tree bauble with a gold cap and a white star. */
function paintOrb(c: C, n: number, t: Tone, lit: boolean): void {
  const r = Math.floor(n * 0.39), cx = Math.round(n / 2), cy = Math.round(n / 2) + 2;
  if (lit) {
    disc(c, cx, cy, r + 2, t.hi);
    c.fillStyle = '#ffffff';
    for (const [x, y] of [[3, 7], [n - 5, 7], [3, n - 6], [n - 5, n - 6]]) { c.fillRect(x, y - 1, 1, 3); c.fillRect(x - 1, y, 3, 1); }
  }
  disc(c, cx, cy, r + 1, t.ink);
  disc(c, cx, cy, r, t.lip);
  disc(c, cx - 1, cy - 1, r - 2, t.rim);
  disc(c, cx - 3, cy - 3, r - 6, t.hi);
  disc(c, cx - 2, cy - 2, r - 7, t.rim);
  c.fillStyle = t.ink; c.fillRect(cx - 4, cy - r - 3, 8, 5); c.fillRect(cx - 2, cy - r - 5, 4, 3);
  c.fillStyle = '#f0b43c'; c.fillRect(cx - 3, cy - r - 2, 6, 3);
  c.fillStyle = '#fff0a4'; c.fillRect(cx - 3, cy - r - 2, 2, 2); c.fillRect(cx - 1, cy - r - 4, 2, 1);
  const s = Math.max(3, Math.floor(r * 0.55));
  for (const [grow, col] of [[1, t.lip], [0, '#ffffff']] as const) {
    c.fillStyle = col;
    for (let i = 0; i <= s + grow; i++) {
      const half = Math.max(1, Math.round((s + grow - i) * 0.42)) + grow;
      c.fillRect(cx - half, cy - i, half * 2, 1); c.fillRect(cx - half, cy + i, half * 2, 1);
      c.fillRect(cx - i, cy - half, 1, half * 2); c.fillRect(cx + i, cy - half, 1, half * 2);
    }
  }
  c.fillStyle = '#ffffff'; c.fillRect(cx - r + 4, cy - r + 6, 3, 2); c.fillRect(cx - r + 3, cy - r + 8, 2, 3);
}

function paintStar(c: C, n: number): void {
  const cx = n / 2, cy = n / 2 - 0.5;
  const star = (R: number, col: string, dy = 0, clip?: (x: number, y: number) => boolean) => {
    c.fillStyle = col;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - cx, dv = y + 0.5 - cy - dy;
      const a = Math.abs((((Math.atan2(dx, -dv) / (Math.PI * 2)) * 5 + 5.5) % 1) - 0.5) * 2; // 0 at a tip, 1 between tips
      if (Math.hypot(dx, dv) < R * (1 - a * 0.5) && (!clip || clip(dx, dv))) c.fillRect(x, y, 1, 1);
    }
  };
  const R = n * 0.42;
  star(R + 2.5, '#54300c'); star(R, '#e08c1c'); star(R - 1.5, '#ffcc3c', -1); star(R - 5, '#fff2a0', -1, (x, y) => x + y < 1);
  c.fillStyle = '#54300c'; c.fillRect(cx - 4, cy - 1, 2, 3); c.fillRect(cx + 2, cy - 1, 2, 3); c.fillRect(cx - 1, cy + 3, 2, 1);
}

/** Builds (or reuses) a block: `paint` works in art pixels, `top` then draws the character in device pixels. */
function block(key: string, w: number, h: number, cell: number, paint: (c: C, aw: number, ah: number) => void, top?: (c: C, W: number, H: number, P: number) => void, over?: (c: C, aw: number, ah: number) => void): HTMLCanvasElement {
  const W = Math.round(w * k), H = Math.round(h * k), P = Math.max(1, Math.floor((cell * k) / 34));
  const id = `${key}|${W}|${H}|${P}`;
  const hit = cache.get(id);
  if (hit) return hit;
  if (cache.size > 420) cache.clear(); // window resizes only
  const aw = Math.floor(W / P), ah = Math.floor(H / P);
  const [art, a] = canvasOf(aw, ah);
  paint(a, aw, ah);
  const [out, c] = canvasOf(W, H);
  c.drawImage(art, Math.floor((W - aw * P) / 2), Math.floor((H - ah * P) / 2), aw * P, ah * P);
  top?.(c, W, H, P);
  if (over) {
    a.clearRect(0, 0, aw, ah);
    over(a, aw, ah);
    c.drawImage(art, Math.floor((W - aw * P) / 2), Math.floor((H - ah * P) / 2), aw * P, ah * P);
  }
  cache.set(id, out);
  return out;
}

function stamp(c: C, img: CanvasImageSource, col: number, W: number, H: number, P: number, size = 32, row = 0): void {
  const room = Math.min(W, H) - 6 * P;
  const s = Math.max(1, Math.floor(room / (size - 3)));
  const d = size * s;
  c.drawImage(img, col * size, row * size, size, size, Math.round((W - d) / 2), Math.round((H - d) / 2) - (size === 32 ? P : 0), d, d);
}

export function unitBlock(unitId: string, cs: number, fw: number, fh: number, overcharged: boolean, cursed: boolean): HTMLCanvasElement {
  const g = getUnitColorGroup(getUnitById(unitId)), evo = !!save.evolved?.includes(unitId);
  const img = sprite(UNIT_SHEET, UNIT_ORDER.indexOf(unitId));
  const chain = cursed ? sprite(OBSTACLE_SHEET, OBSTACLE_ORDER.indexOf('curse')) : null;
  const power = fw > 1 && fh > 1;
  return block(`u|${unitId}|${evo}|${overcharged}|${cursed}|${!!img}|${!!chain}|${fw * fh > 1}`, cs * fw, cs * fh, cs,
    (c, w, h) => paintJelly(c, w, h, TONES[g], power || overcharged),
    (c, W, H, P) => {
      if (img) stamp(c, img, UNIT_ORDER.indexOf(unitId), W, H, P, 32, evo ? 1 : 0);
      if (chain) stamp(c, chain, OBSTACLE_ORDER.indexOf('curse'), W, H, P);
    },
    (c, w, h) => paintGloss(c, w, h, TONES[g], power || overcharged));
}

export function orbBlock(unitId: string, cs: number, lit: boolean): HTMLCanvasElement {
  const g = getUnitColorGroup(getUnitById(unitId));
  return block(`orb|${g}|${lit}`, cs, cs, cs, (c, n) => paintOrb(c, n, TONES[g], lit));
}

export function starBlock(cs: number, step: number): HTMLCanvasElement {
  return block(`star|${step}`, cs, cs, cs, (c, w, h) => { paintTile(c, w, h, NOVA[step], NOVA[step]); paintStar(c, Math.min(w, h)); });
}

/** The mould's star is drawn in pure magenta and takes the colour the mould asks for. */
const moulds = new Map<string, HTMLCanvasElement>();
function mouldStar(img: HTMLImageElement, col: number, row: number, color: UnitColorGroup): HTMLCanvasElement {
  const key = `${color}${row}`;
  const hit = moulds.get(key);
  if (hit) return hit;
  const [cv, c] = canvasOf(32, 32);
  c.drawImage(img, col * 32, row * 32, 32, 32, 0, 0, 32, 32);
  const d = c.getImageData(0, 0, 32, 32), t = TONES[color];
  const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const rim = rgb(t.rim), hi = rgb(t.hi), lip = rgb(t.lip);
  for (let i = 0; i < d.data.length; i += 4) {
    const [r, g, b] = [d.data[i], d.data[i + 1], d.data[i + 2]];
    if (r < 100 || b < 90 || r - g < 60 || b - g < 40) continue;
    const to = g > 110 ? hi : r > 190 ? rim : lip;
    [d.data[i], d.data[i + 1], d.data[i + 2]] = to;
  }
  c.putImageData(d, 0, 0);
  moulds.set(key, cv);
  return cv;
}

/** `icon` = the 16px code-drawn picture, shown until the sheet has loaded. `frame` = idle frame 0-3. */
export function obstacleBlock(type: EnemyObstacleType, hp: number, cs: number, color: UnitColorGroup | undefined, timer: number | undefined, frame: number, icon: () => HTMLCanvasElement): HTMLCanvasElement {
  const pic = look(type, hp, timer), col = OBSTACLE_ORDER.indexOf(pic);
  const img = sprite(OBSTACLE_SHEET, col);
  return block(`o|${pic}|${color ?? ''}|${!!img}|${frame}`, cs, cs, cs,
    (c, w, h) => paintTile(c, w, h, SLATE, SLATE),
    (c, W, H, P) => {
      if (img && type === 'mould') stamp(c, mouldStar(img, col, frame, color ?? 'crimson'), 0, W, H, P);
      else if (img) stamp(c, img, col, W, H, P, 32, frame);
      else stamp(c, icon(), 0, W, H, P, 16);
    });
}

/** Unit picture for menu tiles: 32px art in a 32 CSS px box. */
export function drawUnitIcon(el: HTMLCanvasElement | null, unitId: string, evo = !!save.evolved?.includes(unitId)): void {
  if (!el) return;
  if (el.width !== 32) el.width = el.height = 32;
  const c = el.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, 32, 32);
  const col = UNIT_ORDER.indexOf(unitId), img = sprite(UNIT_SHEET, col);
  if (img) c.drawImage(img, col * 32, evo ? 32 : 0, 32, 32, 0, 0, 32, 32);
  else sharedImage(UNIT_SHEET).addEventListener('load', () => { if (el.isConnected) drawUnitIcon(el, unitId, evo); }, { once: true });
}
