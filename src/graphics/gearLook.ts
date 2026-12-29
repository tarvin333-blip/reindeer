/**
 * EQUIPPED GEAR ON THE CHIBI (PATCH 261, user: "only the hat and the weapon; the weapon changes colour and glows more
 * the higher it is enhanced"). No new hero frames: a hat is one small picture (hats.png) laid on the head of every
 * frame (headAtlas.ts), the weapon keeps its shape and is repainted through gear_mask.png (red = weapon, green =
 * antlers, blue = the Archer's own cap, yellow = the Striker's sheath, drawn behind the hip).
 * Frames are dressed once per outfit and kept; only the glow is painted live, 12 times a second.
 */
import { FORM_COLS, FORM_HOLD, FORM_ROWS } from './formAtlas';
import { ITEMS } from '../data/itemsAndStages';
import { dev, save } from '../state/saveStore';
import { sharedImage } from './assetLoader';
import { STRIKER_SHEET, STRIDE, pivots } from './strikerRig';
import { HEADS } from './headAtlas';
import { HOLD } from './holdAtlas';
import { equipmentTile } from './winterArt';

export interface GearLook { head?: string; weapon?: string; plus?: number }
type Kind = 'chibi' | 'map' | 'act';
type Rgb = [number, number, number];

const SPRITES = `${import.meta.env.BASE_URL}assets/sprites/`, MASK = `${SPRITES}gear_mask.png`, HATS = `${SPRITES}hats.png`, BARE = `${SPRITES}bare.png`;
const icons = (sheet: string): string => `${import.meta.env.BASE_URL}assets/winter/${sheet}.webp`;
export const gearLookSheets = (): string[] => [MASK, HATS, BARE, icons('weapons'), icons('starter'), icons('gear')];

/** hats.png, 32x28 tiles, one row per class (tools/gear/pack.py cuts every hat to the width of each head); row 16 of a tile lies on the brow. */
const HAT_TILES = ['beanie', 'helm', 'wizard', 'hood', 'crown', 'elfcap', 'summit', 'wolfhood', 'toycrown', 'hellcrown', 'elderwreath', 'ginger', 'holly', 'snowking', 'nutcracker', 'star', 'queen', 'krampus', 'caldera', 'sugar', 'astral', 'clockwork', 'aurora'];
/** They close round the face: antlers come through, ears and ponytails are tucked in (boxes in frame-0 pixels). */
const HOODS = new Set(['helm', 'hood', 'summit', 'wolfhood', 'ginger', 'holly', 'krampus', 'caldera', 'astral']);
const TUCK: Record<string, number[][]> = { striker: [[5, 7, 10, 16], [24, 26, 10, 16]], frost: [[-4, 6, 0, 20]], archer: [[5, 6, 12, 16], [9, 12, 3, 8]], scythe: [[8, 11, 8, 10]] };
/** How far the Sage's ponytail moves when a hat sits on her head. */
const LOW_TAIL = [3, 6];
/** Horns, ears or a crest of their own: no antlers through these. */
const OWN_HORNS = new Set(['wolfhood', 'krampus', 'caldera']);
/** These are antlers: the hero's own antlers take their colour, a jewel sits on the brow. */
const ANTLERS: Record<string, { ramp: string[]; gem: string }> = {
  head_frostantler: { ramp: ['#2c5fae', '#5fb0f0', '#c4ecff', '#ffffff'], gem: '#8fe0ff' },
  head_antler: { ramp: ['#5a1030', '#a02048', '#e05070', '#ffc0c8'], gem: '#ff4858' },
  head_northstar: { ramp: ['#a06010', '#f0b020', '#ffe470', '#fffbe0'], gem: '#fff4a8' },
  head_hunterhorns: { ramp: ['#5a6488', '#a8b4d0', '#e4ecfa', '#ffffff'], gem: '#a8c8ff' }
};
/** Weapon colours, dark to light: set weapons by their set, the others by their own id. */
const RAMPS: Record<string, string[]> = {
  ginger: ['#7a4420', '#c27a3a', '#f0b46a', '#fff0d0'], holly: ['#1f5a34', '#3c9a4e', '#8fd86a', '#ecffc8'],
  snowking: ['#2c5fae', '#4fa0ea', '#a5dcff', '#ffffff'], nutcracker: ['#8a1c28', '#d83a3a', '#ffb43a', '#fff0b0'],
  star: ['#b06a10', '#f0b020', '#ffe060', '#fffbe0'], queen: ['#6a50b8', '#a888f0', '#d8c8ff', '#ffffff'],
  krampus: ['#2a2030', '#7a2430', '#d03040', '#ff9a7a'], caldera: ['#4a2420', '#c03a10', '#ff8a20', '#ffe080'],
  sugar: ['#d04a78', '#ff8ab0', '#ffd0e0', '#ffffff'], astral: ['#3a2a8a', '#6a4ae0', '#50c8f0', '#f0e8ff'],
  clockwork: ['#6a4820', '#b8843a', '#e8c878', '#c8fff0'], aurora: ['#1e8a80', '#40d8b0', '#a8f8d0', '#f4e4ff'],
  wpn_sword: ['#5a6a88', '#a0b0cc', '#dce6f4', '#ffffff'], wpn_hammer: ['#7a4a80', '#d888c0', '#ffd0e8', '#fff0c0'],
  wpn_icestaff: ['#2860b8', '#40a0f0', '#90e0ff', '#ffffff'], wpn_bellwand: ['#a06a18', '#e8b030', '#ffe070', '#fffbe0'],
  wpn_bow: ['#6a1a20', '#a83038', '#d85848', '#ffc890'], wpn_scythe: ['#38607a', '#70b8d8', '#b8ecff', '#ffffff'],
  wpn_candygs: ['#b02030', '#f04858', '#ffd8d8', '#ffffff'], wpn_krampaxe: ['#4a3070', '#8a60c0', '#c8a0f0', '#f4e0ff'],
  wpn_summit: ['#6a50a0', '#e8b030', '#ffe890', '#ffffff'], wpn_frostfang: ['#3050a0', '#60a8f0', '#b8e8ff', '#ffffff'],
  wpn_aurorastaff: ['#186a78', '#30c8b8', '#90f8d8', '#f0e0ff'], wpn_nutblade: ['#8a2020', '#d84838', '#ffc048', '#fff4c0'],
  wpn_starscepter: ['#3050a0', '#e8a828', '#ffe070', '#ffffff'], wpn_krampusmaw: ['#3a1020', '#901830', '#e03848', '#ffa090'],
  wpn_narwhal: ['#4a5a9a', '#98b8e8', '#e8f2ff', '#ffffff'], wpn_galaxy: ['#2a2080', '#5868e8', '#a8c0ff', '#ffffff'],
  wpn_eternalfrost: ['#2858b0', '#58b8f8', '#c8f4ff', '#ffffff'], wpn_hellbrand: ['#4a1a80', '#9a38e0', '#e880ff', '#fff0ff'],
  wpn_elderlantern: ['#9a5a10', '#f0a828', '#ffe080', '#ffffff']
};
/** The weapon a class is drawn with: it keeps its own colours. */
const OWN: Record<string, string> = { striker: 'wpn_sword', vanguard: 'wpn_shield', frost: 'wpn_icestaff', cleric: 'wpn_bellwand', archer: 'wpn_bow', scythe: 'wpn_scythe' };

const hex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgb = (list: string[]): Rgb[] => list.map(hex);
const lum = (r: number, g: number, b: number): number => (r * 0.3 + g * 0.59 + b * 0.11) / 255;
const shade = (ramp: Rgb[], l: number): Rgb => ramp[l < 0.42 ? 0 : l < 0.63 ? 1 : l < 0.84 ? 2 : 3];
const family = (id: string): string => id.startsWith('set_') ? id.split('_')[1] : id;

export function hatTile(id = ''): number {
  return HAT_TILES.indexOf(id.startsWith('set_') ? id.split('_')[1] : id.replace('head_', ''));
}
export const weaponRamp = (id = ''): string[] | undefined => RAMPS[family(id)];
export const antlerLook = (id = ''): boolean => id in ANTLERS;

/** What my own hero wears right now. */
export function myGear(): GearLook {
  const w = save.equipped.weapon;
  return { head: save.hideHat ? '' : save.equipped.head, weapon: w, plus: dev.glow ?? save.gearPlus?.[w] ?? 0 };
}
/** Anything read from another player passes through here. */
export function cleanGear(head: unknown, weapon: unknown, plus: unknown): GearLook {
  const ok = (id: unknown, slot: string): string => typeof id === 'string' && Object.prototype.hasOwnProperty.call(ITEMS, id) && ITEMS[id].slot === slot ? id : '';
  return { head: ok(head, 'head'), weapon: ok(weapon, 'weapon'), plus: typeof plus === 'number' && isFinite(plus) ? Math.max(0, Math.min(18, Math.floor(plus))) : 0 };
}
export const gearKey = (g: GearLook | null): string => g ? `${g.head || ''}/${g.weapon || ''}` : '';

// ───────────────────────── real weapons in the hand (PATCH 263) ─────────────────────────
// Every other weapon than the class's first one is the item's own picture: turned to the angle of the hand in that
// frame (holdAtlas.ts), re-inked at chibi size and laid on the hero without a painted weapon (bare.png).

/** grip = the held point in the 40px icon, axis = where the icon points (90 = up), turn = mirrored along its axis so the edge looks forward, lean = held further from the face (wide heads). */
interface Arm { grip: [number, number]; axis: number; scale: number; turn?: boolean; lean?: number; kind?: 'shield' | 'bow' | 'hang' }
const STAFF: Arm = { grip: [14, 27], axis: 45, scale: 0.54 };
const JOBS: Record<string, Arm> = {
  striker: { grip: [7, 33], axis: 45, scale: 0.54 }, frost: STAFF, cleric: { grip: [11, 30], axis: 45, scale: 0.56, lean: 12 },
  vanguard: { grip: [20, 20], axis: 90, scale: 0.42, kind: 'shield' }, archer: { grip: [18, 19], axis: 135, scale: 0.52, kind: 'bow' },
  scythe: { grip: [18, 27], axis: 58, scale: 0.6, turn: true, lean: 14 }
};
const ARMS: Record<string, Arm> = {
  wpn_sword: JOBS.striker, wpn_icestaff: STAFF, wpn_bellwand: { grip: [12, 29], axis: 45, scale: 0.54 }, wpn_bow: JOBS.archer, wpn_shield: { ...JOBS.vanguard, scale: 0.55 },
  wpn_scythe: { grip: [14, 26], axis: 58, scale: 0.6 }, wpn_hammer: { grip: [10, 31], axis: 45, scale: 0.56, lean: 26 }, wpn_candygs: { grip: [7, 33], axis: 45, scale: 0.6 },
  wpn_narwhal: { grip: [9, 31], axis: 45, scale: 0.68, lean: 22 }, wpn_galaxy: { grip: [10, 30], axis: 45, scale: 0.68, lean: 22 },
  wpn_krampaxe: { grip: [10, 30], axis: 45, scale: 0.6, lean: 26 }, wpn_krampusmaw: { grip: [11, 30], axis: 45, scale: 0.6, lean: 26 }, wpn_hellbrand: { grip: [11, 30], axis: 45, scale: 0.62, lean: 26 },
  wpn_summit: { grip: [20, 29], axis: 90, scale: 0.6, lean: 14 }, wpn_starscepter: { grip: [20, 29], axis: 90, scale: 0.58, lean: 14 }, wpn_aurorastaff: { grip: [15, 27], axis: 50, scale: 0.6, lean: 14 },
  wpn_frostfang: { grip: [8, 32], axis: 45, scale: 0.58 }, wpn_nutblade: { grip: [28, 14], axis: 225, scale: 0.58 }, wpn_eternalfrost: { grip: [18, 27], axis: 58, scale: 0.6, turn: true, lean: 14 },
  wpn_elderlantern: { grip: [20, 6], axis: 270, scale: 0.42, kind: 'hang' }
};
export const armOf = (id: string): Arm | undefined => id.startsWith('set_') ? JOBS[id.split('_')[3]] : ARMS[id];

const TILE = 48, MID = 24, held = new Map<string, Uint8ClampedArray | null>();
/** The item's picture turned by `deg` (clockwise), its grip in the middle of a 48px tile. Alpha 255 = weapon, 254 = its dark rim. */
function turned(id: string, arm: Arm, deg: number, projection = 100, flipEdge = false): Uint8ClampedArray | null {
  const key = `${id}|${deg}|${projection}|${flipEdge}`, hit = held.get(key);
  if (hit) return hit;
  const [sheet, cols, n] = equipmentTile(id), src = n >= 0 ? read(icons(sheet)) : null;
  if (!src) return null;
  const out = new Uint8ClampedArray(TILE * TILE * 4), K = 5, t = deg * Math.PI / 180, cos = Math.cos(t), sin = Math.sin(t), ax = Math.cos(arm.axis * Math.PI / 180), ay = -Math.sin(arm.axis * Math.PI / 180);
  const tx = n % cols * 40, ty = Math.floor(n / cols) * 40, light = (i: number): number => lum(out[i], out[i + 1], out[i + 2]);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    // 25 samples a pixel; the colour that covers most of it wins, so nothing is blended
    const lit = new Map<number, number[]>(), ink = [0, 0, 0, 0];
    let litN = 0;
    for (let k = 0; k < K * K; k++) {
      const X = (x + (k % K + 0.5) / K - MID - 0.5) / arm.scale, Y = (y + (((k / K) | 0) + 0.5) / K - MID - 0.5) / arm.scale;
      let u = X * cos + Y * sin, v = -X * sin + Y * cos;
      if (projection !== 100) {
        const advance = (u * ax + v * ay) * (100 / projection - 1);
        u += advance * ax; v += advance * ay;
      }
      if (!!arm.turn !== flipEdge) { const d = 2 * (u * ax + v * ay); u = d * ax - u; v = d * ay - v; }
      const sx = Math.floor(u + arm.grip[0] + 0.5), sy = Math.floor(v + arm.grip[1] + 0.5);
      if (sx < 0 || sy < 0 || sx > 39 || sy > 39) continue;
      const s = ((ty + sy) * src.width + tx + sx) * 4, r = src.data[s], g = src.data[s + 1], b = src.data[s + 2];
      if (src.data[s + 3] < 129) continue;
      if (lum(r, g, b) > 0.225) {
        const q = (r >> 5) << 10 | (g >> 5) << 5 | b >> 5, c = lit.get(q) ?? [0, 0, 0, 0];
        c[0] += r; c[1] += g; c[2] += b; c[3]++; litN++;
        lit.set(q, c);
      } else { ink[0] += r; ink[1] += g; ink[2] += b; ink[3]++; }
    }
    if (litN + ink[3] < 11) continue;
    let best = ink;
    if (litN >= 8) { best = [0, 0, 0, 0]; for (const c of lit.values()) if (c[3] > best[3]) best = c; }
    const i = (y * TILE + x) * 4;
    out[i] = best[0] / best[3]; out[i + 1] = best[1] / best[3]; out[i + 2] = best[2] / best[3]; out[i + 3] = 255;
  }
  // loose sparks round the picture stay behind: only the biggest piece is held
  const part = new Uint8Array(TILE * TILE);
  let size = 0, big = 0;
  for (let s = 0, id = 1; s < part.length; s++) {
    if (part[s] || !out[s * 4 + 3]) continue;
    const list = [s];
    part[s] = id;
    for (let k = 0; k < list.length; k++) for (const j of [-1, 1, -TILE, TILE, -TILE - 1, -TILE + 1, TILE - 1, TILE + 1]) { const q = list[k] + j; if (out[q * 4 + 3] && !part[q]) { part[q] = id; list.push(q); } }
    if (list.length > size) { size = list.length; big = id; }
    id++;
  }
  for (let s = 0; s < part.length; s++) if (part[s] !== big) out[s * 4 + 3] = 0;
  const rim: number[] = [];
  for (let y = 1; y < TILE - 1; y++) for (let x = 1; x < TILE - 1; x++) {
    const i = (y * TILE + x) * 4;
    if (!out[i + 3] && [i - 4, i + 4, i - TILE * 4, i + TILE * 4].some(j => out[j + 3] === 255 && light(j) > 0.2)) rim.push(i);
  }
  for (const i of rim) { out[i] = 36; out[i + 1] = 28; out[i + 2] = 48; out[i + 3] = 254; }
  if (held.size > 400) held.clear();
  held.set(key, out);
  return out;
}
/** Is this weapon laid into the hand as a real thing (true), or is it the one painted on the hero? On the map the Striker is painted with a sheathed sword nobody can see, so he gets a drawn one (PATCH 298). */
const real = (cls: string, id = '', kind: Kind = 'chibi'): Arm | undefined => isForm(cls) ? (id ? armOf(id) : undefined) : id && (id !== OWN[cls] || cls === 'striker' && kind === 'map') && HOLD[cls] ? armOf(id) : undefined;

// ───────────────────────── dressing a frame ─────────────────────────

interface Frame { cv: HTMLCanvasElement; W: number; solid: Uint8Array; weapon: number[]; rim: number[][]; over: number[][]; cx: number; cy: number; ry: number }
const pixels = new Map<string, ImageData>();
function read(path: string): ImageData | null {
  const hit = pixels.get(path);
  if (hit) return hit;
  const img = sharedImage(path);
  if (!img.complete || !img.naturalWidth) return null;
  const cv = document.createElement('canvas');
  cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(img, 0, 0);
  const d = c.getImageData(0, 0, cv.width, cv.height);
  pixels.set(path, d);
  return d;
}

/** The high-class looks of the Ice Mage (tools/frost2): her head, hats and weapons, a body of their own. Frames are counted through all films. */
export type FormId = 'witch' | 'sage';
export const FORM_IDS: FormId[] = ['witch', 'sage'];
export const formPath = (f: FormId): string => `${SPRITES}frost_${f}.png`;
const isForm = (cls: string): cls is FormId => cls === 'witch' || cls === 'sage';
const headsOf = (cls: string): (typeof HEADS)[string] | undefined => HEADS[isForm(cls) ? 'frost' : cls];
/** her map frames are bigger: the ponytail flies far behind her */
const FORM_MAP = { size: 62, x: -1, y: 2, B: 64, mx: 0, my: 0 };
const ROWS = Object.keys(HEADS), outfits = new Map<string, Frame[]>();
/** Room around the 32px body for hats and long weapons: battle frames are 96px (a 64px action frame lies at 16, 16), map frames get 9 px each side and 18 above. */
export const WORN = 96, MAP_SIZE = 50;
const LAYOUT: Record<Kind, { size: number; x: number; y: number; B: number; mx: number; my: number }> = {
  chibi: { size: WORN, x: 32, y: 44, B: 32, mx: 0, my: 0 }, map: { size: MAP_SIZE, x: 9, y: 18, B: 32, mx: 416, my: 0 }, act: { size: WORN, x: 16, y: 16, B: 64, mx: 0, my: 32 }
};

/** Does a turned weapon at x, y (from the head's origin) lie on the eyes of a form? */
function onEyes(art: Uint8ClampedArray, x: number, y: number): boolean {
  for (let b = 13; b < 20; b++) for (let a = 11; a < 24; a++) { const X = a - x, Y = b - y; if (X >= 0 && Y >= 0 && X < TILE && Y < TILE && art[(Y * TILE + X) * 4 + 3]) return true; }
  return false;
}
/** One frame of the hero wearing `g`, or null while a sheet is still loading. */
export function dressedFrame(cls: string, kind: Kind, n: number, g: GearLook, rig = false): Frame | null {
  if (!headsOf(cls)) return null;
  const key = `${cls}|${kind}|${gearKey(g)}|${rig}`;
  let list = outfits.get(key);
  if (list?.[n]) { if (outfits.size > 20) { outfits.delete(key); outfits.set(key, list); } return list[n]; }
  const src = read(isForm(cls) ? formPath(cls) : rig ? import.meta.env.BASE_URL + STRIKER_SHEET : `${import.meta.env.BASE_URL}assets/sprites/${cls}_${kind}.png`), mask = read(MASK), hats = read(HATS);
  if (!src || !mask || !hats) return null;
  if (real(cls, g.weapon, kind) && ((!isForm(cls) && !read(BARE)) || !read(icons(equipmentTile(g.weapon!)[0])))) return null;
  if (!list) {
    outfits.set(key, list = []);
    if (outfits.size > 36) outfits.delete(outfits.keys().next().value!); // the outfit nobody has worn for longest
  }
  return list[n] = dress(cls, kind, n, g, src, mask, hats, rig);
}

/** Where the weapon of a dressed battle frame ends, in pixels of the 32px hero canvas (which lies at 32, 44). */
const ends = new WeakMap<Frame, [number, number]>();
export function weaponEnd(f: Frame, cls: string): [number, number] | null {
  if (!f.weapon.length) return null;
  let e = ends.get(f);
  if (!e) {
    if (cls === 'vanguard' || cls === 'archer') e = [f.cx - (cls === 'vanguard' ? 28 : 30), f.cy - 44]; // shield, bow: the middle, a little to the front
    else {
      let far = -1;
      e = [0, 0];
      for (const i of f.weapon) { const x = i % f.W - 32, y = ((i / f.W) | 0) - 44, d = (x - 15) ** 2 + (y - 23) ** 2; if (d > far) { far = d; e = [x, y]; } }
    }
    ends.set(f, e);
  }
  return e;
}

function dress(cls: string, kind: Kind, n: number, g: GearLook, src: ImageData, mask: ImageData, hats: ImageData, rig: boolean): Frame {
  const form = isForm(cls) ? cls : null, body = form ? 'frost' : cls; // a form wears the Ice Mage's hats
  const L = form && kind === 'map' ? FORM_MAP : LAYOUT[form ? 'act' : kind], W = L.size, h = HEADS[body], out = new ImageData(W, W), o = out.data;
  const pivot = form ? FORM_HOLD[n] : rig ? pivots[n] : undefined;
  const [dx, dy] = pivot ?? h[kind][n] ?? [0, 0], ox = L.x + (form || kind === 'act' ? 16 : 0) + dx, oy = L.y + (form || kind === 'act' ? 28 : 0) + dy; // the head's frame-0 origin on this canvas
  const mark = new Uint8Array(W * W), arm = real(cls, g.weapon, kind), bare = arm && !form && read(BARE); // 1 weapon, 2 antler, 3 own cap, 4 sheath, 5 dark rim of a real weapon
  const set = (i: number, c: Rgb): void => { o[i * 4] = c[0]; o[i * 4 + 1] = c[1]; o[i * 4 + 2] = c[2]; o[i * 4 + 3] = 255; };
  const row = ROWS.indexOf(body) * 96;
  const bank = Math.floor(n / STRIDE), col = n % STRIDE;
  const start = (bank * 3 * src.width + col) * W;
  if (form) {
    const tile = hatTile(g.head), own = form === 'witch' && !g.head, tuck = form === 'sage' && tile >= 0, low = tuck && !HOODS.has(HAT_TILES[tile]); // no hat: the Witch has one of her own; a hood takes the Sage's ponytail in
    const at = (bank: number, x: number, y: number): number => ((((n / FORM_COLS) | 0) + bank * FORM_ROWS) * 64 + y) * src.width * 4 + (n % FORM_COLS * 64 + x) * 4;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const X = x + L.x, Y = y + L.y, i = Y * W + X;
      if (X < 0 || Y < 0 || X >= W || Y >= W) continue;
      let s = at(tuck ? 2 : 0, x, y);
      const hat = own ? at(2, x, y) : -1;
      if (own && src.data[hat + 3]) s = hat;
      if (!src.data[s + 3]) continue;
      set(i, [src.data[s], src.data[s + 1], src.data[s + 2]]);
      if (s !== hat && src.data[at(1, x, y) + 3]) mark[i] = 2;
    }
    // Her ponytail is tied higher than any brim, so a hat would leave it hanging in the air: with a hat it is tied low, at the nape (PATCH 340).
    if (low) for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const a = at(0, x, y), b = at(2, x, y), i = (y + L.y + LOW_TAIL[1]) * W + x + L.x + LOW_TAIL[0];
      if (!src.data[a + 3] || src.data[at(1, x, y) + 3] || (src.data[b + 3] && src.data[a] === src.data[b] && src.data[a + 1] === src.data[b + 1] && src.data[a + 2] === src.data[b + 2])) continue;
      if (x + L.x + LOW_TAIL[0] < W && y + L.y + LOW_TAIL[1] < W && !o[i * 4 + 3]) set(i, [src.data[a], src.data[a + 1], src.data[a + 2]]);
    }
  } else if (pivot) {
    // Full pose and bare grip share every pixel except the default sword.
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, a = (start + y * src.width + x) * 4, b = a + W * src.width * 4;
      const at = arm ? b : a;
      if (!src.data[at+3]) continue;
      let sword = false;
      for (let k = 0; k < 4; k++) {
        o[i*4+k] = src.data[at+k];
        if (src.data[a+k] !== src.data[b+k]) sword = true;
      }
      const mx = x - ox, my = y - oy;
      if (!arm && sword) mark[i] = 1;
      else if (mx >= 0 && mx < 32 && my >= 0 && my < 21 && mask.data[4*(my*mask.width+mx)+1]) mark[i] = 2;
    }
  } else for (let y = 0; y < L.B; y++) for (let x = 0; x < L.B; x++) {
    const s = (y * src.width + n * L.B + x) * 4, m = ((row + L.my + y) * mask.width + L.mx + n * L.B + x) * 4, i = (y + L.y) * W + x + L.x;
    if (bare) { for (let k = 0; k < 4; k++) o[i * 4 + k] = bare.data[m + k]; }
    else if (src.data[s + 3]) { o[i * 4] = src.data[s]; o[i * 4 + 1] = src.data[s + 1]; o[i * 4 + 2] = src.data[s + 2]; o[i * 4 + 3] = src.data[s + 3]; }
    if (mask.data[m + 3] && !(bare && mask.data[m])) mark[i] = mask.data[m] ? (mask.data[m + 1] ? 4 : 1) : mask.data[m + 1] ? 2 : 3;
  }
  // a real weapon: in front of the body before the hat goes on, behind it when everything else is there
  const hand = arm && (form && arm.kind === 'hang' && pivot![5] ? [39 + dx, 52 + dy, 62, 0, 0] // a lantern swung behind her would be gone: it stays at her side
    : pivot ? [pivot[2], pivot[3], pivot[4], pivot[5], 0] : HOLD[body][kind][n]);
  const wield = (): void => {
    if (!arm || !hand) return;
    const [x, y, dir, back, aim, sx, sy] = hand, own = arm.kind === 'shield' && sx !== undefined;
    let d = arm.kind === 'shield' ? 90 : arm.kind === 'bow' ? aim : arm.kind === 'hang' ? 270 + Math.round((dir - 66) / 5) : !back && dir > 45 && dir < 100 ? dir - (arm.lean ?? 0) : dir;
    let art = turned(g.weapon!, arm, Math.round((arm.axis - d) / 2) * 2, pivot?.[6] ?? 100, rig && bank !== 2 && col >= 2 && col <= 12), under = back && !own && arm.kind !== 'bow';
    if (!art) return;
    if (form && !under && !arm.kind) for (let k = 0; k < 5 && onEyes(art, L.x + x - MID - ox, L.y + y - MID - oy); k++) { // broad heads lean further out: nothing covers her eyes
      d -= 6;
      art = turned(g.weapon!, arm, Math.round((arm.axis - d) / 2) * 2) ?? art;
    }
    let X0 = L.x + (own ? sx : x) - MID, Y0 = L.y + (own ? sy : y) - MID, x0 = TILE, x1 = 0;
    for (let k = 0; k < TILE * TILE; k++) if (art[k * 4 + 3]) { x0 = Math.min(x0, k % TILE); x1 = Math.max(x1, k % TILE); }
    if (arm.kind === 'hang') Y0 -= 4;
    // too long for this canvas: the hand moves up the shaft
    const over = Math.max(X0 + x1 - W + 1, -X0 - x0, 0), cos = Math.cos(d * Math.PI / 180);
    if (over && !arm.kind && Math.abs(cos) > 0.4) { const q = Math.min(over / Math.abs(cos), 9); X0 -= Math.round(q * cos); Y0 += Math.round(q * Math.sin(d * Math.PI / 180)); }
    for (let k = 0; k < TILE * TILE; k++) {
      const a = art[k * 4 + 3], X = X0 + k % TILE, Y = Y0 + ((k / TILE) | 0), i = Y * W + X;
      if (!a || X < 0 || Y < 0 || X >= W || Y >= W || (under && o[i * 4 + 3])) continue;
      set(i, [art[k * 4], art[k * 4 + 1], art[k * 4 + 2]]); mark[i] = a === 255 ? 1 : 5;
    }
    if (under || arm.kind === 'shield') return;
    const [lit, dark] = HOLD[body].skin.map(hex); // the fist closes over the grip
    for (const [a, b] of [[-1, 0], [-1, 1], [2, 0], [2, 1], [0, -1], [1, -1], [0, 2], [1, 2], [0, 0], [1, 0], [0, 1], [1, 1]]) {
      const X = L.x + x + a, Y = L.y + y + b - (arm.kind === 'hang' ? 4 : 0);
      if (X >= 0 && Y >= 0 && X < W && Y < W) { set(Y * W + X, a < 0 || a > 1 || b < 0 || b > 1 ? [36, 28, 48] : b ? dark : lit); mark[Y * W + X] = 5; }
    }
  };
  const last = !!hand?.[3] && arm!.kind !== 'bow' && !(arm!.kind === 'shield' && cls === 'vanguard');
  if (!last) wield();
  const at = (i: number): number => lum(o[i * 4], o[i * 4 + 1], o[i * 4 + 2]);

  // the weapon in its own colours
  const ramp = !arm && g.weapon && g.weapon !== OWN[cls] ? weaponRamp(g.weapon) : undefined, tint = ramp && rgb(ramp);
  for (let i = 0; i < mark.length; i++) if (mark[i] === 1 && tint) set(i, shade(tint, at(i)));
  for (let i = 0; i < mark.length; i++) if (mark[i] === 4) { // sheath: core, then a dark edge where nothing is drawn
    set(i, tint ? tint[1] : hex('#6a2438'));
    for (const j of [i - 1, i + 1, i - W, i + W]) if (!o[j * 4 + 3] && mark[j] !== 4) set(j, hex('#241c30'));
  }

  // antler crowns
  const horn = ANTLERS[g.head || ''];
  if (horn) {
    const r = rgb(horn.ramp);
    for (let i = 0; i < mark.length; i++) if (mark[i] === 2) { const l = at(i); if (l > 0.16) set(i, shade(r, l * 1.9)); }
    const gx = ox + (h.cx2 >> 1), gy = oy + h.brow - 3, gem = hex(horn.gem);
    for (const [a, b] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) set((gy + b) * W + gx + a, gem);
    set(gy * W + gx, [255, 255, 255]);
  }

  // the hat, tailored to this head (a row of hats.png per class). A hat hides the antlers, a hood lets them through.
  const tile = hatTile(g.head);
  if (tile >= 0 && !(cls === 'archer' && g.head === 'head_elfcap')) {
    const hx = ox + (h.cx2 >> 1) - 16, hy = oy + h.brow - 16, hood = HOODS.has(HAT_TILES[tile]), ty = ROWS.indexOf(body) * 28;
    const px = (x: number, y: number): number => ((ty + y) * hats.width + tile * 32 + x) * 4;
    const open = (s: number): boolean => hats.data[s] === 255 && !hats.data[s + 1] && hats.data[s + 2] === 255;
    for (let i = 0; i < mark.length; i++) {
      if (mark[i] === 3) { set(i, at(i) < 0.3 ? [168, 108, 36] : [240, 196, 72]); mark[i] = 0; } // the Archer's cap makes room: blond hair
      if (mark[i] === 2 && !(hood && !OWN_HORNS.has(HAT_TILES[tile]))) { o[i * 4 + 3] = 0; mark[i] = 0; }
    }
    // ears and ponytails go under a hood
    if (hood) for (const [x0, x1, y0, y1] of TUCK[body] ?? []) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = (oy + y) * W + ox + x;
      if (oy + y >= 0 && oy + y < W && ox + x >= 0 && ox + x < W && mark[i] !== 1 && mark[i] !== 5) { o[i * 4 + 3] = 0; mark[i] = 0; }
    }
    const cut = new Uint8Array(W * W); // 1 = hair taken away for the hat, 2 = the hat itself
    for (let x = 0; x < 32; x++) {
      const X = hx + x;
      if (X < 0 || X >= W) continue;
      let top = 0;
      while (top < 28 && !hats.data[px(x, top) + 3]) top++;
      if (top === 28) top = X >= ox + h.x0 - 2 && X <= ox + h.x1 + 1 ? 12 : 0; // beside the hat: only what stood on the head
      for (let y = 0; y < top; y++) { const i = (hy + y) * W + X; if (hy + y >= 0 && !mark[i] && o[i * 4 + 3]) { o[i * 4 + 3] = 0; cut[i] = 1; } }
      for (let y = 0; y < 28; y++) {
        const Y = hy + y, s = px(x, y), i = Y * W + X;
        if (Y < 0 || Y >= W || !hats.data[s + 3] || mark[i] === 1 || mark[i] === 2 || mark[i] === 5) continue;
        if (open(s)) { if (!o[i * 4 + 3]) set(i, [30, 26, 44]); } else { set(i, [hats.data[s], hats.data[s + 1], hats.data[s + 2]]); mark[i] = 0; cut[i] = 2; }
      }
    }
    // where the hat cut through hair the new edge gets its dark line back, or it looks bitten off
    for (let i = W; i < W * W - W; i++) if (o[i * 4 + 3] && !mark[i] && cut[i] !== 2 && [i - 1, i + 1, i - W].some(j => cut[j] === 1 && !o[j * 4 + 3])) set(i, [36, 28, 48]);
  }

  // crumbs of antlers and hair left hanging in the air beside the hat
  if (tile >= 0) {
    const seen = new Uint8Array(W * W), low = oy + h.brow + 2;
    for (let y = Math.max(0, oy - 8); y < low; y++) for (let x = Math.max(0, ox - 4); x < Math.min(W, ox + 30); x++) {
      const i = y * W + x;
      if (seen[i] || !o[i * 4 + 3]) continue;
      const part = [i];
      let keep = false;
      seen[i] = 1;
      for (let k = 0; k < part.length; k++) {
        const p = part[k], px0 = p % W, py0 = (p / W) | 0;
        if (mark[p] === 1 || mark[p] === 5 || py0 >= low) keep = true;
        for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
          const X = px0 + a, Y = py0 + b, j = Y * W + X;
          if (X >= 0 && Y >= 0 && X < W && Y < W && !seen[j] && o[j * 4 + 3]) { seen[j] = 1; part.push(j); }
        }
      }
      if (!keep && part.length <= 8) for (const p of part) o[p * 4 + 3] = 0;
    }
  }

  if (last) wield();

  const cv = document.createElement('canvas');
  cv.width = cv.height = W;
  const context = cv.getContext('2d')!;
  context.putImageData(out, 0, 0);
  if (rig && ((col >= 4 && col <= 11) || col === 15)) {
    // Keep sparks out of the weapon mask, even on enhanced swords.
    const fx = new ImageData(W, W);
    for (let y = 0; y < W; y++) {
      const a = (start + (W * 2 + y) * src.width) * 4;
      fx.data.set(src.data.subarray(a, a + W * 4), y * W * 4);
    }
    const layer = document.createElement('canvas');
    layer.width = layer.height = W;
    layer.getContext('2d')!.putImageData(fx, 0, 0);
    context.globalCompositeOperation = 'destination-over';
    context.drawImage(layer, 0, 0);
    context.globalCompositeOperation = 'source-over';
  }
  // what the glow needs: the weapon's pixels and three rings of free pixels round them
  const solid = new Uint8Array(W * W), weapon: number[] = [], dist = new Uint8Array(W * W), rim: number[][] = [[], [], []], over: number[][] = [[], [], []];
  // PATCH 299: a weapon held in FRONT of the body also shines on the clothes behind it (never on the face)
  const face = (x: number, y: number): boolean => y < oy + h.brow + 9 && x >= ox + h.x0 - 2 && x <= ox + h.x1 + 2;
  let sx = 0, sy = 0, y0 = W, y1 = 0;
  for (let i = 0; i < solid.length; i++) {
    if (o[i * 4 + 3]) solid[i] = 1;
    if (mark[i] === 1 || mark[i] === 4) { weapon.push(i); dist[i] = 1; const y = (i / W) | 0; sx += i % W; sy += y; y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  let edge = weapon.slice();
  for (const i of weapon) for (const j of [i - 1, i + 1, i - W, i + W]) if (solid[j] && !dist[j] && at(j) < 0.3) { dist[j] = 1; edge.push(j); } // the glow starts outside the weapon's dark edge
  for (let d = 0; d < 3; d++) {
    const next: number[] = [];
    for (const i of edge) for (const [a, b] of d === 1 ? [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1]] : [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
      const x = i % W + a, y = ((i / W) | 0) + b, j = y * W + x;
      if (x < 0 || y < 0 || x >= W || y >= W || dist[j]) continue;
      dist[j] = d + 2; next.push(j);
      if (!solid[j]) rim[d].push(j); else if (!last && !face(x, y)) over[d].push(j);
    }
    edge = next;
  }
  const k = Math.max(1, weapon.length);
  return { cv, W, solid, weapon, rim, over, cx: sx / k, cy: sy / k, ry: (y1 - y0) / 2 };
}

/** Dress every frame of an outfit behind the loading screen. */
export function warmGear(cls: string, g: GearLook, kinds: Kind[]): void {
  for (const kind of kinds) for (let n = 0; n < (isForm(cls) ? FORM_HOLD.length : HEADS[cls]?.[kind].length ?? 0); n++) dressedFrame(cls, kind, n, g);
}

// ───────────────────────── the glow of an enhanced weapon ─────────────────────────

interface Glow { light: string; main: string; deep: string; reach: number; sparks: number; wind?: boolean; fire?: boolean; stars?: number; name: string }
const GREEN = ['#d8ffc0', '#58e070', '#1f9a58'], YELLOW = ['#fffbd0', '#ffe048', '#d89a18'], ORANGE = ['#ffe8b0', '#ff9a30', '#d05a10'], RED = ['#ffd0b0', '#ff4038', '#a81430'], VIOLET = ['#fbe0ff', '#d060ff', '#6a28d0'], HOLY = ['#ffffff', '#ffe890', '#ff70c0'];
const glow = (c: string[], name: string, reach: number, sparks = 0, more: Partial<Glow> = {}): Glow => ({ light: c[0], main: c[1], deep: c[2], reach, sparks, name, ...more });
/** Enhance level → look (user: green, yellow, orange, red; then the same with sparkles; then whirlwind, fire, stars). */
export const GLOWS: Record<number, Glow> = {
  3: glow(GREEN, 'green glow', 1), 5: glow(YELLOW, 'yellow glow', 2), 7: glow(ORANGE, 'orange glow', 2), 9: glow(RED, 'red glow', 3),
  10: glow(GREEN, 'green glow with sparkles', 3, 2), 11: glow(YELLOW, 'yellow glow with sparkles', 3, 3), 12: glow(RED, 'red glow with sparkles', 3, 4),
  13: glow(GREEN, 'whirlwind', 3, 3, { wind: true }), 14: glow(YELLOW, 'golden whirlwind', 3, 4, { wind: true }),
  15: glow(ORANGE, 'burning weapon', 3, 3, { fire: true }), 16: glow(RED, 'fire storm', 3, 4, { fire: true, wind: true }),
  17: glow(VIOLET, 'star fire', 3, 4, { fire: true, stars: 3 }), 18: glow(HOLY, 'legend: wind, fire and stars', 3, 5, { fire: true, wind: true, stars: 5 })
};
const STEPS = Object.keys(GLOWS).map(Number);
export function glowOf(plus = 0): Glow | null { let best = 0; for (const s of STEPS) if (plus >= s) best = s; return best ? GLOWS[best] : null; }
/** The next level at which the weapon looks different, for the Forge. */
export const nextGlow = (plus: number): { at: number; name: string } | null => { const at = STEPS.find(s => s > plus); return at ? { at, name: GLOWS[at].name } : null; };

const rnd = (a: number, b: number): number => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const GLOW_FPS = 12;
/** Changes whenever the glow must be painted again. */
export const glowTick = (g: GearLook | null): number => g && (g.plus || 0) >= 1 && !calm?.matches ? Math.floor(performance.now() / 1000 * GLOW_FPS) : 0;

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, arm: string): void {
  c.fillStyle = arm;
  c.fillRect(x - r, y, r * 2 + 1, 1); c.fillRect(x, y - r, 1, r * 2 + 1);
  if (r > 2) { c.fillRect(x - 1, y - 1, 3, 3); }
  c.fillStyle = '#ffffff';
  c.fillRect(x, y, 1, 1);
  if (r > 1) { c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); }
}

/** Paint the weapon's glow over a dressed frame (same canvas layout). */
export function paintGlow(c: CanvasRenderingContext2D, f: Frame, plus: number): void {
  if (!f.weapon.length || plus < 1) return;
  const t = (glowTick({ plus }) || 6) / GLOW_FPS, W = f.W, g = glowOf(plus);
  const dot = (i: number, col: string, a: number): void => { c.globalAlpha = a; c.fillStyle = col; c.fillRect(i % W, (i / W) | 0, 1, 1); };

  // a band of light runs over the metal now and then
  const beat = t % (g ? 2.2 : 3.4), band = beat * 60 - 6;
  if (beat < 1.2) for (const i of f.weapon) { const p = i % W - f.cx + ((i / W) | 0) - f.cy + 24; if (Math.abs(p - band) < 1.6) dot(i, '#ffffff', 0.85); }
  if (!g) { c.globalAlpha = 1; return; }

  // the aura licks upwards like a slow flame: noise that climbs, wider above the weapon than below it
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.2), step = Math.floor(t * 9);
  for (let d = 0; d < g.reach; d++) {
    for (const i of f.rim[d]) {
      const x = i % W, y = (i / W) | 0, up = Math.max(-1, Math.min(1, (f.cy - y) / (f.ry + 3)));
      const n = rnd(x, y + step) * 0.55 + rnd(x >> 1, (y + step) >> 1) * 0.45, need = d === 0 ? 0.12 : d === 1 ? 0.42 - up * 0.2 - pulse * 0.1 : 0.62 - up * 0.26 - pulse * 0.1;
      if (n < need) continue;
      dot(i, d === 0 ? (n > 0.72 ? g.light : g.main) : d === 1 ? g.main : g.deep, d === 0 ? 0.9 : d === 1 ? 0.66 : 0.5);
    }
  }

  // the same light falling on the body: a tint, so the clothes stay readable
  for (let d = 0; d < Math.min(2, g.reach); d++) for (const i of f.over[d]) {
    const n = rnd(i % W, ((i / W) | 0) + step);
    if (d && n < 0.3 - pulse * 0.2) continue;
    dot(i, d ? g.main : n > 0.72 ? g.light : g.main, d ? 0.34 : 0.72);
  }

  const n = f.weapon.length, spot = (a: number, b: number): [number, number] => { const i = f.weapon[Math.floor(rnd(a, b) * n)]; return [i % W, (i / W) | 0]; };
  if (g.fire) for (let k = 0; k < 20; k++) { // tongues of fire: born on the weapon, white-hot, then red and thin
    if (k === 15) for (const i of f.weapon) c.drawImage(f.cv, i % W, (i / W) | 0, 1, 1, i % W, (i / W) | 0, 1, 1); // most of the fire burns behind the metal
    const life = 0.62, u = t / life + k / 20, q = u % 1, [x, y] = spot(k, Math.floor(u));
    const X = Math.round(x + Math.sin(q * 5 + k) * 1.6 * q), Y = Math.round(y - q * (7 + rnd(k, 3) * 6)), size = q < 0.65 ? 2 : 1;
    c.globalAlpha = q < 0.8 ? 0.95 : 0.6;
    c.fillStyle = q < 0.1 ? '#fff6c8' : q < 0.26 ? g.light : q < 0.62 ? g.main : g.deep;
    c.fillRect(X - (size >> 1), Y, size, size);
    c.fillRect(X, Y - 1, 1, size + 2);
  }
  if (g.wind) for (let k = 0; k < 2; k++) { // two ribbons wind round it and climb; the far half passes behind the body
    const a = t * 7.5 + k * Math.PI, rise = (t * 0.7 + k / 2) % 1, rx = Math.min(9, 6 + f.ry * 0.4);
    for (let s = 0; s < 24; s++) {
      const b = a - s * 0.13, y = f.cy + f.ry * 0.7 + 3 - rise * (f.ry * 2 + 9) + s * 0.22, X = Math.round(f.cx + Math.cos(b) * rx), Y = Math.round(y + Math.sin(b) * 2.6);
      if (X < 0 || Y < 0 || X >= W || Y >= W || (Math.sin(b) < 0 && f.solid[Y * W + X])) continue;
      c.globalAlpha = (1 - s / 26) * Math.min(1, Math.sin(rise * Math.PI) * 1.8);
      c.fillStyle = s < 5 ? '#ffffff' : s < 13 ? '#8ff0e0' : '#38b0b8';
      c.fillRect(X, Y, 1, s < 13 ? 2 : 1);
    }
  }
  for (let k = 0; k < g.sparks; k++) { // twinkles
    const u = t / 0.8 + k / g.sparks, q = u % 1, seed = Math.floor(u), [x, y] = spot(k + 7, seed);
    const r = q < 0.15 || q > 0.8 ? 0 : q < 0.3 || q > 0.6 ? 1 : 2;
    c.globalAlpha = 1;
    star(c, x + Math.round((rnd(k, seed) - 0.5) * 7), y + Math.round((rnd(seed, k) - 0.6) * 7), r, r ? g.light : g.main);
  }
  for (let k = 0; k < (g.stars || 0); k++) { // stars break away, swing out and climb with a tail
    const u = t / 1.5 + k / g.stars!, q = u % 1, seed = Math.floor(u), [x, y] = spot(k + 31, seed), side = rnd(k, seed) < 0.5 ? -1 : 1;
    const pos = (p: number): [number, number] => [Math.round(x + side * Math.sin(p * 2.6) * 7), Math.round(y - p * p * 15)];
    for (let s = 3; s > 0; s--) { const p = q - s * 0.05; if (p > 0) { const [X, Y] = pos(p); c.globalAlpha = 0.7 - s * 0.18; c.fillStyle = g.main; c.fillRect(X, Y, 1, 1); } }
    const [X, Y] = pos(q);
    c.globalAlpha = q > 0.85 ? 0.5 : 1;
    star(c, X, Y, q < 0.12 || q > 0.8 ? 1 : (Math.floor(t * 6) + k) % 2 ? 3 : 2, ['#ffe870', '#a8f0ff', '#ffb0e8'][k % 3]);
  }
  c.globalAlpha = 1;
}
