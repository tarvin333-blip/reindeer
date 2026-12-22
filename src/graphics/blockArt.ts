import { getUnitById, getUnitColorGroup, type UnitColorGroup } from '../data/units';
import { sharedImage } from './assetLoader';
import type { EnemyObstacleType } from './gridTileRenderer';

/**
 * Board blocks (PATCH 187, user). Every block is composed once on its own small pixel grid and cached at
 * the board's device resolution, so the draw loop only blits. Colourful raised tiles = yours, dark slate
 * tiles = the enemy's, round baubles = Crash Orbs.
 */
export const UNIT_SHEET = `${import.meta.env.BASE_URL}assets/units/units-32.png`;
export const OBSTACLE_SHEET = `${import.meta.env.BASE_URL}assets/units/obstacles-32.png`;
/** Column order of units-32.png. */
const UNIT_ORDER = ['ginger_scout', 'elf_barista', 'stag_knight', 'snow_princess', 'polar_guardian', 'cocoa_slime', 'penguin_mage', 'candy_rogue', 'yeti_cub', 'bell_fairy', 'nutcracker', 'winter_owl', 'pine_spirit', 'ice_fox', 'snowman_king', 'krampus_imp', 'mrs_claus', 'crystal_golem', 'star_angel', 'santa_brawler'];
/** Column order of obstacles-32.png. */
const OBSTACLE_ORDER = ['ice', 'bomb', 'armor', 'armor1', 'meteor', 'vineroot', 'vine', 'curse'];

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
function paintTile(c: C, w: number, h: number, t: Tone, frame: Tone, snow: boolean, power: boolean): void {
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
  if (power) {
    for (const [x, y] of [[3, 3], [w - 8, 3], [3, h - 9], [w - 8, h - 9]]) {
      rr(c, x, y, 5, 5, 1, t.ink);
      rr(c, x + 1, y + 1, 3, 3, 0, t.rim);
      c.fillStyle = '#ffffff'; c.fillRect(x + 1, y + 1, 1, 1);
    }
  }
  if (snow) {
    // snow resting on the top edge, a few drips
    rr(c, 3, 1, w - 6, 2, 1, '#ffffff');
    for (let x = 4; x < w - 6; x += 5) {
      const n = (x * 7 + w) % 4;
      if (!n) continue;
      c.fillStyle = '#ffffff'; c.fillRect(x, 3, 3, n > 2 ? 2 : 1);
      c.fillStyle = '#c4dcf4'; c.fillRect(x, 3 + (n > 2 ? 2 : 1), 2, 1);
    }
  }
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
function block(key: string, w: number, h: number, cell: number, paint: (c: C, aw: number, ah: number) => void, top?: (c: C, W: number, H: number, P: number) => void): HTMLCanvasElement {
  const W = Math.round(w * k), H = Math.round(h * k), P = Math.max(1, Math.floor((cell * k) / 34));
  const id = `${key}|${W}|${H}|${P}`;
  const hit = cache.get(id);
  if (hit) return hit;
  if (cache.size > 260) cache.clear(); // window resizes only
  const aw = Math.floor(W / P), ah = Math.floor(H / P);
  const [art, a] = canvasOf(aw, ah);
  paint(a, aw, ah);
  const [out, c] = canvasOf(W, H);
  c.drawImage(art, Math.floor((W - aw * P) / 2), Math.floor((H - ah * P) / 2), aw * P, ah * P);
  top?.(c, W, H, P);
  cache.set(id, out);
  return out;
}

function stamp(c: C, img: CanvasImageSource, col: number, W: number, H: number, P: number, size = 32): void {
  const room = Math.min(W, H) - 6 * P;
  const s = Math.max(1, Math.floor(room / (size - 3)));
  const d = size * s;
  c.drawImage(img, col * size, 0, size, size, Math.round((W - d) / 2), Math.round((H - d) / 2) - (size === 32 ? P : 0), d, d);
}

export function unitBlock(unitId: string, cs: number, fw: number, fh: number, overcharged: boolean, cursed: boolean): HTMLCanvasElement {
  const g = getUnitColorGroup(getUnitById(unitId));
  const img = sprite(UNIT_SHEET, UNIT_ORDER.indexOf(unitId));
  const chain = cursed ? sprite(OBSTACLE_SHEET, OBSTACLE_ORDER.indexOf('curse')) : null;
  const power = fw > 1 && fh > 1;
  return block(`u|${unitId}|${overcharged}|${cursed}|${!!img}|${!!chain}|${fw * fh > 1}`, cs * fw, cs * fh, cs,
    (c, w, h) => paintTile(c, w, h, TONES[g], power || overcharged ? TONES.gold : TONES[g], true, power),
    (c, W, H, P) => {
      if (img) stamp(c, img, UNIT_ORDER.indexOf(unitId), W, H, P);
      if (chain) stamp(c, chain, OBSTACLE_ORDER.indexOf('curse'), W, H, P);
    });
}

export function orbBlock(unitId: string, cs: number, lit: boolean): HTMLCanvasElement {
  const g = getUnitColorGroup(getUnitById(unitId));
  return block(`orb|${g}|${lit}`, cs, cs, cs, (c, n) => paintOrb(c, n, TONES[g], lit));
}

export function starBlock(cs: number, step: number): HTMLCanvasElement {
  return block(`star|${step}`, cs, cs, cs, (c, w, h) => { paintTile(c, w, h, NOVA[step], NOVA[step], false, false); paintStar(c, Math.min(w, h)); });
}

/** `icon` = the 16px code-drawn picture, used for blocks that have no sprite (the candy mould). */
export function obstacleBlock(type: EnemyObstacleType, hp: number, cs: number, color: UnitColorGroup | undefined, icon: () => HTMLCanvasElement): HTMLCanvasElement {
  const col = OBSTACLE_ORDER.indexOf(type === 'armor' && hp <= 1 ? 'armor1' : type);
  const img = col < 0 ? null : sprite(OBSTACLE_SHEET, col);
  return block(`o|${type}|${hp}|${color ?? ''}|${!!img}`, cs, cs, cs,
    (c, w, h) => paintTile(c, w, h, SLATE, SLATE, false, false),
    (c, W, H, P) => { if (img) stamp(c, img, col, W, H, P); else stamp(c, icon(), 0, W, H, P, 16); });
}

/** Unit picture for menu tiles: 32px art in a 32 CSS px box. */
export function drawUnitIcon(el: HTMLCanvasElement | null, unitId: string): void {
  if (!el) return;
  if (el.width !== 32) el.width = el.height = 32;
  const c = el.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, 32, 32);
  const col = UNIT_ORDER.indexOf(unitId), img = sprite(UNIT_SHEET, col);
  if (img) c.drawImage(img, col * 32, 0, 32, 32, 0, 0, 32, 32);
  else sharedImage(UNIT_SHEET).addEventListener('load', () => { if (el.isConnected) drawUnitIcon(el, unitId); }, { once: true });
}
