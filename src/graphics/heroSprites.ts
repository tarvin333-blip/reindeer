import { STRIKER_SHEET, STRIDE, swingPose } from './strikerRig';
import { stageNow } from './stageClock';
import { rectOf } from './bodyAnchor';
import { sharedImage } from './assetLoader';
// Full pixel-art battle sprites for hero classes (64x64 frames, facing RIGHT).
// Classes without a set keep the procedural 24px hero from heroRenderer.ts.
import { drawHero24, type HeroRenderOptions } from './heroRenderer';
import { dev, save, isAdultMode } from '../state/saveStore';
import { FORM_FILMS, FORM_TICK } from './formAtlas';
import { weaponEnd, dressedFrame, formPath, type FormId, gearKey, gearLookSheets, glowTick, myGear, paintGlow, WORN, type GearLook } from './gearLook';

interface HeroSpriteSet {
  file: string;
  frame: number;       // frame size in px (square)
  idle: number[];      // frame indices of the idle loop
  idleMs: number;      // ms per idle frame
  windup?: number;     // frame held during the anticipation pose
  atk: number[];       // attack frames, played once from the moment the swing starts
  atkMs: number;
  hurt: number[];      // hurt frames, played once while the hit recoil lasts
  hurtMs: number;
  /** SFW variant of the hurt frames (no blood), used when 18+ mode is off. */
  hurtSfw?: number[];
  /** Spell-casting pose (auto skills / ULT): staff raised, release, recover. Plays once. */
  cast?: number[];
  castMs?: number;
  /** Staff-tip pixel (in the frame) for each cast frame, for the sparkling crystal VFX. */
  castTip?: Record<number, [number, number]>;
}

/**
 * Full attack / hurt animations (PATCH 197): `{class}_act.png`, 64px frames so a swung weapon has room.
 * The 32px body sits at (16, 28) in each frame. 0-1 wind-up, 2 first beat of the swing, 3-5 strike, 6 recover, 7-10 hurt.
 * Only the middle 32x32 goes on the hero canvas (every effect anchors on it); the rest of the swing is
 * drawn on a sibling canvas around it. Force one with heroForceFrame(ACT + n).
 */
export const ACT = 100;
const ACT_HURT = ['striker', 'vanguard', 'cleric', 'scythe']; // the Ice Mage and the Archer keep their own hurt frames
const actPath = (cls: string): string => `assets/sprites/${cls}_act.png`;

// 'chibi' (default, user pick) = 32px chibi, same pixel size as bosses; 'full' = 64px detailed sprite.
export type HeroBattleStyle = 'full' | 'chibi';
const STYLE_KEY = 'xmas_hero_battle_style_v1';
export function heroBattleStyle(): HeroBattleStyle {
  try { return localStorage.getItem(STYLE_KEY) === 'full' ? 'full' : 'chibi'; } catch { return 'chibi'; }
}
export function setHeroBattleStyle(s: HeroBattleStyle): void {
  try { localStorage.setItem(STYLE_KEY, s); } catch { /* ignore */ }
}

const SETS: Record<HeroBattleStyle, Record<string, HeroSpriteSet>> = {
  full: {
    frost: { file: 'assets/sprites/frost.png', frame: 64, idle: [0, 1, 2, 3], idleMs: 170, atk: [5], atkMs: 400, hurt: [6], hurtMs: 400 }
  },
  chibi: {
    frost: { file: 'assets/sprites/frost_chibi.png', frame: 32, idle: [0, 0, 10, 11, 11, 12], idleMs: 220, windup: 2, atk: [3, 4], atkMs: 110, hurt: [6, 7, 8, 9], hurtMs: 100, cast: [2, 3, 3, 3, 4, 4, 4, 5, 5], castMs: 80, castTip: { 2: [27.5, 19], 3: [27.5, 12], 4: [28, 14], 5: [26.5, 16] } },
    // User art (idle hand-edited in Paint). No windup / cast frames yet: the slash frame doubles as the cast pose.
    // User art (PATCH 70): 0 idle, 1 breathe, 2 windup, 3 shield bash, 4 hurt, 5 hurt (SFW), 6 shield raised (cast), 7-9 layered idle.
    // User art (PATCH 73): 0 idle, 1 breathe, 2 windup, 3 staff swing, 4 hurt, 5 hurt (SFW), 6 staff raised (cast), 7-9 layered idle.
    cleric: { file: 'assets/sprites/cleric_chibi.png', frame: 32, idle: [0, 0, 7, 8, 8, 9], idleMs: 220, windup: 2, atk: [3], atkMs: 220, hurt: [4], hurtSfw: [5], hurtMs: 400, cast: [2, 6, 6, 6, 6, 0], castMs: 110, castTip: { 6: [24, 3] } },
    vanguard: { file: 'assets/sprites/vanguard_chibi.png', frame: 32, idle: [0, 0, 7, 8, 8, 9], idleMs: 220, windup: 2, atk: [3], atkMs: 220, hurt: [4], hurtSfw: [5], hurtMs: 400, cast: [2, 6, 6, 6, 6, 0], castMs: 110, castTip: { 6: [25, 8] } },
    // PATCH 185 (PixelLab): 0 idle, 1 breathe, 2 windup, 3 strike, 4 hurt, 5 weapon raised (cast), 6-8 layered idle.
    archer: { file: 'assets/sprites/archer_chibi.png', frame: 32, idle: [0, 0, 6, 7, 7, 8], idleMs: 220, windup: 2, atk: [3], atkMs: 220, hurt: [4], hurtMs: 400, cast: [2, 5, 5, 5, 5, 0], castMs: 110, castTip: { 5: [26, 6] } },
    scythe: { file: 'assets/sprites/scythe_chibi.png', frame: 32, idle: [0, 0, 6, 7, 7, 8], idleMs: 220, windup: 2, atk: [3], atkMs: 220, hurt: [4], hurtMs: 400, cast: [2, 5, 5, 5, 5, 0], castMs: 110, castTip: { 5: [28, 4] } },
    striker: { file: 'assets/sprites/striker_chibi.png', frame: 32, idle: [0, 0, 5, 6, 6, 7], idleMs: 220, windup: 0, atk: [2], atkMs: 220, hurt: [3], hurtSfw: [4], hurtMs: 400, cast: [0, 2, 2, 2, 2, 0], castMs: 110, castTip: { 2: [28.5, 19] } }
  }
};

function setFor(classId: string): HeroSpriteSet | undefined {
  return SETS[heroBattleStyle()][classId];
}

const cache = new Map<string, HTMLImageElement>();

function sheetImg(file: string): HTMLImageElement | null {
  let img = cache.get(file);
  if (!img) {
    img = sharedImage(`${import.meta.env.BASE_URL}${file}`);
    cache.set(file, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

export function heroSpritePath(classId: string): string | null {
  const set = setFor(classId);
  return set ? `${import.meta.env.BASE_URL}${set.file}` : null;
}

/** The high-class look my own Ice Mage wears (DEV MODE only for now: its skills are not decided yet). */
export const myForm = (): FormId | null => dev.form && save.classId === 'frost' && heroBattleStyle() === 'chibi' ? dev.form : null;
/** A pose of a form: which film runs since when. An attack or a hit always plays to its end, so nothing snaps back. */
interface FormT { film: keyof typeof FORM_FILMS; t0: number; back: number }
/** Lids: half, closed, half (80 ms each) every three seconds or so, never on the beat, now and then twice. */
export function blink(film: 'idle' | 'walk', ms: number): keyof typeof FORM_FILMS {
  const n = Math.floor(ms / 3200), luck = Math.abs(Math.sin(n * 91.7) * 1000) % 1, t = ms - n * 3200 - 400 - luck * 2000;
  const k = Math.floor((luck > 0.7 && t >= 320 ? t - 320 : t) / 80);
  return k === 1 ? `${film}Shut` : k === 0 || k === 2 ? `${film}Half` : film;
}
const formT = new Map<string, FormT>();
const FREE_HIT = 480;
/** The picture of a form for this moment; hair and cloth go on moving while a pose is held. */
function formFrame(id: string, now: number, want: 'windup' | 'swing' | 'hurt' | 'cast' | '', castLeft: number): number {
  let f = formT.get(id);
  if (!f) formT.set(id, f = { film: 'idle', t0: now, back: 0 });
  const go = (film: FormT['film']): void => { f!.film = film; f!.t0 = now; f!.back = 0; };
  const tick = (ms: number): number => Math.max(0, Math.floor(ms / FORM_TICK)), sway = (a: number, n: number, k: number): number => { const q = k % (2 * n - 2); return a + (q < n ? q : 2 * n - 2 - q); }; // there and back: no jump in a held pose
  const first = (film: FormT['film']): number => FORM_FILMS[film][0];
  if (want === 'windup') {
    if (f.film !== 'attack' || f.back < 0 || f.back > 0) { go('attack'); }
    const k = tick(now - f.t0);
    return first('attack') + (k < 10 ? k : sway(4, 6, k - 9 + 5));
  }
  if (want === 'swing') {
    if (f.film !== 'attack' || f.back >= 0) { go('attack'); f.back = -1; }
    const ms = now - f.t0;
    return first('attack') + (ms < 45 ? 10 : ms < 90 ? 11 : tick(ms - 90) < 6 ? 12 + tick(ms - 90) : sway(16, 2, tick(ms - 90)));
  }
  if (want === 'hurt') {
    if (f.film !== 'hurt' || f.back) go('hurt');
    const k = tick(now - f.t0);
    return first('hurt') + (k < 5 ? k : sway(1, 4, k + 1));
  }
  if (want === 'cast') {
    if (f.film !== 'cast' || f.back) go('cast');
    const k = tick(now - f.t0);
    return first('cast') + (k < 1 ? 0 : castLeft < 160 ? 10 : k < 10 ? k : 5 + sway(0, 5, k - 9 + 4));
  }
  // nothing asked for: let the move finish, then stand
  if (f.film === 'attack' && f.back === -1 && now - f.t0 < FREE_HIT) return first('attack') + Math.min(17, 10 + tick(now - f.t0));
  if (f.film !== 'idle' && f.film !== 'walk') {
    if (f.back <= 0) f.back = now;
    const from = f.film === 'attack' ? 18 : f.film === 'cast' ? 10 : 8, k = from + tick(now - f.back);
    if (k < FORM_FILMS[f.film][1]) return first(f.film) + k;
    go('idle');
  }
  return first(blink('idle', now)) + tick(now - f.t0) % FORM_FILMS.idle[1];
}
/** Every sheet the battle needs for this class (loading screen). */
export function heroBattleSheets(classId: string): string[] {
  const main = heroSpritePath(classId);
  return main ? [main, ...(heroBattleStyle() === 'chibi' ? [`${import.meta.env.BASE_URL}${actPath(classId)}`, ...gearLookSheets(), ...(classId === 'frost' && myForm() ? [formPath(myForm()!)] : []), ...(classId === 'striker' ? [import.meta.env.BASE_URL + STRIKER_SHEET] : [])] : [])] : [];
}

const poseT: PoseT = { wind: 0, swing: 0, hurt: 0, cast: 0, holdF: -1, holdUntil: 0 };
interface PoseT { cut?: number; wind: number; swing: number; hurt: number; cast: number; castLen?: number; holdF: number; holdUntil: number }
/** User (PATCH 111): poses flashed by too fast to read. Each action pose stays at least this long. */
const POSE_HOLD = { atk: 480, hurt: 720, windup: 300 }; // PATCH 115: longer
/** A choreographed move (Vanguard ULT dive) can pin the main hero to one sheet frame; null = normal poses. */
let forcedFrame: number | null = null;
let forcedCut: number | undefined;
export function heroForceFrame(f: number | null, cutPose?: number): void { forcedFrame = f; forcedCut = cutPose; }
/** Pose timers per extra canvas (the PvP avatar on the enemy side has its own). */
const otherPoseT = new Map<string, PoseT>();

/** Play the hero's spell-casting pose once (call when an auto skill or the ULT fires); `len` = hold it for this long. */
export function heroCast(len = 0): void {
  poseT.cast = stageNow();
  poseT.castLen = len;
}
/** Which picture of the cast pose stands now, or -1. */
function castFrame(set: HeroSpriteSet, pt: PoseT, now: number): number {
  if (!set.cast || !pt.cast) return -1;
  const n = set.cast.length, len = Math.max(n * (set.castMs || 90), pt.castLen ?? 0), i = Math.floor(((now - pt.cast) / len) * n);
  return i < n ? set.cast[Math.max(0, pt.castLen ? Math.min(i, n - 2) : i)] : -1; // held: the weapon stays up until the move begins
}

/** The end of the weapon in the picture on the hero canvas, in its pixels (whatever weapon is worn; PATCH 329). */
let tipNow: [number, number] | null = null;
/** The far end of what the hero holds, in screen (CSS) pixels. A shield or a bow counts with its middle. */
export function heroWeaponTip(): { x: number; y: number } | null {
  const set = setFor(save.classId), cv = document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null;
  const tip = tipNow ?? Object.values(set?.castTip ?? {})[0];
  if (!set || !tip || !cv) return null;
  const r = rectOf(cv);
  return { x: r.left + (tip[0] / set.frame) * r.width, y: r.top + (tip[1] / set.frame) * r.height };
}

/** Draws the battle hero: sprite set when the class has one (and it is loaded), otherwise the 24px hero. */
export function drawBattleHero(canvasEl: HTMLCanvasElement | null, opts: HeroRenderOptions & { frozen?: boolean } = {}): void {
  if (!canvasEl) return;
  const isMain = canvasEl.id === 'bPlayerCanvas';
  let pt = poseT;
  if (!isMain) {
    pt = otherPoseT.get(canvasEl.id) || { wind: 0, swing: 0, hurt: 0, cast: 0, holdF: -1, holdUntil: 0 };
    otherPoseT.set(canvasEl.id, pt);
  }
  const classId = opts.classId || save.classId;
  const set = setFor(classId);
  const img = set ? sheetImg(set.file) : null;
  if (!set || !img) {
    if (canvasEl.width !== 24) { canvasEl.width = 24; canvasEl.height = 24; canvasEl.classList.remove('hero-sprite'); }
    drawHero24(canvasEl, opts);
    if (opts.frozen) {
      const fc = canvasEl.getContext('2d');
      if (fc) { fc.save(); fc.globalCompositeOperation = 'source-atop'; fc.fillStyle = '#2c5a86'; fc.fillRect(0, 0, 24, 24); fc.restore(); }
    }
    return;
  }
  const gear = heroBattleStyle() === 'chibi' ? opts.gear ?? (opts.classId ? null : myGear()) : null;
  const F = canvasEl.isConnected ? set.frame : 64; // off the page (Wilds strike): the whole 64px picture with the glow
  if (canvasEl.width !== F) { canvasEl.width = F; canvasEl.height = F; canvasEl.classList.add('hero-sprite'); delete canvasEl.dataset.heroKey; }
  const c = canvasEl.getContext('2d', { willReadFrequently: true });
  if (!c) return;
  const now = stageNow();
  const hurt = !!canvasEl.closest(isMain ? '.recoil-p' : '.recoil-light, .recoil-heavy');
  const windup = !!canvasEl.closest(isMain ? '.windup-p, .windup-p-heavy' : '.windup-b');
  const striker = classId === 'striker' && set.frame === 32 && canvasEl.isConnected;
  if (striker && opts.swing && !pt.swing) pt.cut = ((pt.cut ?? -1) + 1) % 3;
  if (opts.swing) { if (!pt.swing) pt.swing = now; } else pt.swing = 0;
  if (hurt) { if (!pt.hurt) pt.hurt = now; } else pt.hurt = 0;
  if (windup) { if (!pt.wind) pt.wind = now; } else pt.wind = 0;
  const act = heroBattleStyle() === 'chibi' ? sheetImg(actPath(classId)) : null;
  const actHurt = act && ACT_HURT.includes(classId);
  const recover = act && !!canvasEl.closest(isMain ? '.return-p' : '.return-b');
  const casting = castFrame(set, pt, now);
  const once = (list: number[], t0: number, ms: number): number => list[Math.min(list.length - 1, Math.floor((now - t0) / ms))];
  const base = isMain && forcedFrame !== null ? forcedFrame
    : act && opts.swing ? ACT + once([2, 3, 4, 5], pt.swing, 50)
    : actHurt && hurt ? ACT + once([7, 8, 8, 9, 10], pt.hurt, 130)
    : opts.swing ? once(set.atk, pt.swing, set.atkMs)
    : hurt ? once(!isAdultMode() && set.hurtSfw ? set.hurtSfw : set.hurt, pt.hurt, set.hurtMs)
    : casting >= 0 ? casting
    : act && windup ? ACT + once([0, 1], pt.wind, 90)
    : recover ? ACT + 6
    : windup && set.windup !== undefined ? set.windup
    : -1;
  // Hold each action pose for a readable minimum, even if the CSS recoil / swing ends sooner.
  let frame = base;
  if (base >= 0) {
    const kind = opts.swing ? 'atk' : hurt ? 'hurt' : windup ? 'windup' : '';
    if (kind && pt.holdF !== base) { pt.holdF = base; pt.holdUntil = now + (base >= ACT ? 160 : POSE_HOLD[kind]); }
    else if (!kind) pt.holdF = -1;
  } else if (pt.holdF >= 0 && now < pt.holdUntil) {
    frame = pt.holdF;
  } else {
    pt.holdF = -1;
    frame = set.idle[Math.floor(now / set.idleMs) % set.idle.length];
  }
  // Only repaint when something visible changed (frame / flip), not every frame.
  if (frame >= ACT && !act) frame = set.atk[0];
  const big = frame >= ACT;
  const src = big ? act! : img, n = big ? frame - ACT : frame, B = big ? 64 : set.frame;
  let pose = -1;
  if (striker) {
    const cut = pt.cut ?? 0, next = ((pt.cut ?? -1) + 1) % 3;
    if (isMain && forcedFrame !== null) pose = forcedCut ?? 0;
    else if (opts.swing) pose = swingPose(cut, now - pt.swing);
    else if (hurt || (big && n >= 7)) pose = 14;
    else if (windup) pose = next * STRIDE + (now - pt.wind < 135 ? 2 : 3);
    else if (casting >= 0) pose = STRIDE + (casting ? 12 : 2); // the blade held up in front of him
    else if (recover || big) pose = cut * STRIDE + 13;
    else pose = Math.floor(now / 400) % 2;
  }
  const rig = pose >= 0 ? dressedFrame('striker', 'act', pose, gear ?? {}, true) : null;
  const form = !opts.classId && gear ? myForm() : null;
  let formN = -1;
  if (form) {
    const f = isMain ? forcedFrame : null, left = pt.cast && casting >= 0 ? pt.cast + Math.max(pt.castLen ?? 0, 720) - now : 0;
    formN = f !== null ? FORM_FILMS.attack[0] + (f >= ACT ? [0, 5, 10, 11, 13, 16, 18][f - ACT] ?? 0 : f === 2 ? 5 : 13)
      : formFrame(canvasEl.id, now, opts.swing ? 'swing' : hurt ? 'hurt' : casting >= 0 ? 'cast' : windup ? 'windup' : '', left);
  }
  const shape = form && gear ? dressedFrame(form, 'act', formN, gear) : null;
  const worn = shape ?? rig ?? (gear && dressedFrame(classId, big ? 'act' : 'chibi', n, gear)), plus = opts.frozen ? 0 : gear?.plus || 0;
  if (isMain) tipNow = worn ? weaponEnd(worn, classId) : null;
  const key = `${img.src}|${shape ? form! + formN : rig ? 'rig' + pose : frame}|${opts.flipX ? 1 : 0}|${opts.frozen ? 1 : 0}|${worn ? gearKey(gear) : ''}|${F}`, glow = worn && plus ? `${plus}|${glowTick(gear)}` : '';
  const same = canvasEl.dataset.heroKey === key;
  if (same && canvasEl.dataset.glowKey === glow) return;
  canvasEl.dataset.heroKey = key;
  canvasEl.dataset.glowKey = glow;
  c.imageSmoothingEnabled = false;
  const wide = big || !!worn, off = worn ? 16 : 0, whole = F === 64 && set.frame === 32;
  const buf = compose(worn ? worn.cv : src, worn ? 0 : n, worn ? WORN : B, !!opts.flipX, !!opts.frozen);
  // the hero canvas never holds the glow: effects find the body by its pixels
  if (!same || whole) {
    c.clearRect(0, 0, F, F);
    if (whole) c.drawImage(buf, wide ? -off : 16, wide ? -off : 28);
    else c.drawImage(buf, wide ? -16 - off : 0, wide ? -28 - off : 0);
  }
  const shine = worn && plus ? (x: CanvasRenderingContext2D): void => {
    x.save();
    if (whole) x.translate(-16, -16);
    if (opts.flipX) { x.translate(WORN, 0); x.scale(-1, 1); }
    paintGlow(x, worn, plus);
    x.restore();
  } : null;
  if (whole) shine?.(c); else drawReach(canvasEl, wide ? buf : null, shine, !same, 16 - off);
}

/** One finished frame (flip, ice silhouette) on a scratch canvas. */
function compose(src: HTMLImageElement | HTMLCanvasElement, n: number, B: number, flip: boolean, frozen: boolean): HTMLCanvasElement {
  const out = scratch(B);
  const c = out.getContext('2d')!;
  c.save();
  if (flip) { c.translate(B, 0); c.scale(-1, 1); }
  c.drawImage(src, n * B, 0, B, B, 0, 0, B, B);
  c.restore();
  if (frozen) { // trapped in ice: flat dark-ice silhouette behind the crystal (freezeFx.ts)
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = '#2c5a86';
    c.fillRect(0, 0, B, B);
    c.restore();
  }
  return out;
}

let scratchCv: HTMLCanvasElement | undefined;
function scratch(B: number): HTMLCanvasElement {
  const cv = scratchCv ||= document.createElement('canvas');
  cv.width = cv.height = B; // also clears it and resets the context
  return cv;
}

/** The part of a frame outside the hero canvas: the swung weapon. 96px; a plain 64px action frame lies `at` 16, 16. */
function drawReach(hero: HTMLCanvasElement, buf: HTMLCanvasElement | null, glow: ((c: CanvasRenderingContext2D) => void) | null = null, place = true, at = 16): void {
  let cv = hero.nextElementSibling as HTMLCanvasElement | null;
  if (!cv?.classList.contains('hero-reach')) {
    if (!buf) return;
    cv = document.createElement('canvas');
    cv.className = 'px hero-reach';
    cv.width = cv.height = WORN;
    hero.after(cv);
  }
  if (place) cv.style.display = buf ? 'block' : 'none';
  if (!buf) return;
  if (place) {
    const w = hero.offsetWidth;
    cv.style.width = cv.style.height = `${w * 3}px`;
    cv.style.left = `${hero.offsetLeft - w}px`;
    cv.style.top = `${hero.offsetTop - w * 1.375}px`;
  }
  const c = cv.getContext('2d')!;
  c.clearRect(0, 0, WORN, WORN);
  c.drawImage(buf, at, at);
  c.clearRect(32, 44, 32, 32);
  glow?.(c);
}

// Small 32x32 map sprites (Wilds + village), facing RIGHT: frames 0-1 = idle (rest, bob), 2-5 = walk cycle.
const MAP_SETS: Record<string, string> = { frost: 'assets/sprites/frost_map.png', striker: 'assets/sprites/striker_map.png', vanguard: 'assets/sprites/vanguard_map.png', cleric: 'assets/sprites/cleric_map.png', archer: 'assets/sprites/archer_map.png', scythe: 'assets/sprites/scythe_map.png' };
export const mapHeroPath = (classId: string): string | null => MAP_SETS[classId] ? `${import.meta.env.BASE_URL}${MAP_SETS[classId]}` : null;
const mapCache = new Map<string, HTMLImageElement>();

function mapSheet(classId: string): HTMLImageElement | null {
  const file = MAP_SETS[classId];
  if (!file) return null;
  let img = mapCache.get(classId);
  if (!img) {
    img = sharedImage(`${import.meta.env.BASE_URL}${file}`);
    mapCache.set(classId, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

/** Key part for sprite caches: changes once the class's map sprite has loaded. */
export function mapHeroReady(classId: string = save.classId): string {
  return MAP_SETS[classId] ? (mapSheet(classId) ? 'map1' : 'map0') : '';
}

/** Draws the map hero into a cache canvas (resizes it to 32 for sprite classes, 24 otherwise). */
export function drawMapHero(canvasEl: HTMLCanvasElement, bob: boolean): void {
  const img = mapSheet(save.classId);
  if (!img) {
    canvasEl.width = canvasEl.height = 24;
    drawHero24(canvasEl, { abStage: 0, bob });
    return;
  }
  canvasEl.width = canvasEl.height = 32;
  const c = canvasEl.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.drawImage(img, bob ? 32 : 0, 0, 32, 32, 0, 0, 32, 32);
}

/** Map frame with the weapon's glow, painted again 12 times a second. One canvas per outfit on screen. */
const lit = new Map<string, { cv: HTMLCanvasElement; now: string }>();
function glowing(f: NonNullable<ReturnType<typeof dressedFrame>>, cls: string, n: number, gear: GearLook): HTMLCanvasElement {
  const id = `${cls}|${gearKey(gear)}|${gear.plus}`, now = `${n}|${glowTick(gear)}`;
  let e = lit.get(id);
  if (!e) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = f.W;
    if (lit.size > 24) lit.clear();
    lit.set(id, e = { cv, now: '' });
  }
  if (e.now !== now) {
    e.now = now;
    const c = e.cv.getContext('2d')!;
    c.clearRect(0, 0, f.W, f.W);
    c.drawImage(f.cv, 0, 0);
    paintGlow(c, f, gear.plus || 0);
  }
  return e.cv;
}

const mapFrames = new Map<string, HTMLCanvasElement[]>();

/** The map hero frame for this moment, or null when the class has no map sprite (use the 24px hero). */
const MAP_IDLE = [0, 0, 6, 7, 7, 8];
export function mapHeroFrame(walking: boolean, walkPhase: number, tSec: number, cls?: string, gear: GearLook | null = cls ? null : myGear()): HTMLCanvasElement | null {
  const classId = cls ?? save.classId;
  const form = cls ? null : myForm();
  if (form && gear) {
    const [at, len] = FORM_FILMS[blink(walking ? 'walk' : 'idle', tSec * 1000)], k = at + (walking ? Math.floor(walkPhase * 3) : Math.floor(tSec * 1000 / FORM_TICK)) % len, f = dressedFrame(form, 'map', k, gear);
    if (f) return gear.plus ? glowing(f, form, k, gear) : f.cv;
  }
  const n = walking ? 2 + (Math.floor(walkPhase * 2) % 4) : MAP_IDLE[Math.floor(tSec / 0.22) % MAP_IDLE.length];
  const worn = gear && MAP_SETS[classId] ? dressedFrame(classId, 'map', n, gear) : null;
  if (worn) return gear!.plus ? glowing(worn, classId, n, gear!) : worn.cv;
  const img = mapSheet(classId);
  if (!img) return null;
  let frames = mapFrames.get(classId);
  if (!frames) {
    frames = [];
    for (let i = 0; i < Math.floor(img.width / 32); i++) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 32;
      const c = cv.getContext('2d');
      if (c) { c.imageSmoothingEnabled = false; c.drawImage(img, i * 32, 0, 32, 32, 0, 0, 32, 32); }
      frames.push(cv);
    }
    mapFrames.set(classId, frames);
  }
  if (walking) return frames[2 + (Math.floor(walkPhase * 2) % 4)];
  // layered idle (frames 6-8: body settles, hair/arms follow, body rises first) when the sheet has it
  if (frames.length >= 9) return frames[MAP_IDLE[Math.floor(tSec / 0.22) % MAP_IDLE.length]];
  return frames[Math.floor(tSec * 2.2) % 2];
}

/**
 * Hero portrait for menus (PATCH 187): the class's 32px map sprite, idling. Boxes made for the old
 * 24px hero keep their size: 48px boxes show a head-to-waist crop, bigger ones the whole body, so one
 * sprite pixel is always exactly 2 CSS px. Without `tSec` it draws once (and again when the sheet loads).
 */
export function drawMenuHero(el: HTMLCanvasElement | null, opts: HeroRenderOptions = {}, tSec = 0): void {
  if (!el) return;
  const cls = opts.classId ?? save.classId;
  const frame = mapHeroFrame(false, 0, tSec, opts.classId, opts.gear ?? (opts.classId ? null : myGear()));
  if (!frame) {
    if (MAP_SETS[cls] && !tSec) {
      const path = `${import.meta.env.BASE_URL}${MAP_SETS[cls]}`;
      sharedImage(path).addEventListener('load', () => { if (el.isConnected) drawMenuHero(el, opts); }, { once: true });
    }
    if (el.width !== 24) el.width = el.height = 24;
    drawHero24(el, opts);
    return;
  }
  const bust = el.classList.contains('sp-24-2x');
  const n = bust ? 24 : 36;
  if (el.width !== n) el.width = el.height = n;
  const c = el.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, n, n);
  if (opts.flipX) c.setTransform(-1, 0, 0, 1, n, 0);
  // frames with gear have more room on each side and twice that above; in a bust one pixel of that is kept for the hat
  const pad = (frame.width - 32) / 2;
  c.drawImage(frame, (bust ? -4 : 2) - pad, bust ? (pad ? 1 - pad * 2 : 0) : 4 - pad * 2);
}

/** Frames of the attack sheet without a drawn arc or sparks in them: the blow of a plain day's work (farm, PATCH 289). */
const CHORE: Record<string, number> = { archer: 5, cleric: 3, frost: 3, scythe: 5, striker: 6, vanguard: 2 };
/** The hero lifting (`down` = false) or landing the weapon as a tool: picture and the pixel in it that stands on the ground. */
export function choreFrame(down: boolean): { cv: CanvasImageSource; size: number; x: number; y: number; sx: number } | null {
  const cls = save.classId, n = down ? CHORE[cls] ?? 3 : 0, form = myForm(), worn = (form && dressedFrame(form, 'act', FORM_FILMS.attack[0] + (down ? 13 : 5), myGear())) || dressedFrame(cls, 'act', n, myGear());
  if (worn) return { cv: worn.cv, size: WORN, x: 48, y: 76, sx: 0 };
  const act = sheetImg(actPath(cls));
  return act && { cv: act, size: 64, x: 32, y: 60, sx: n * 64 };
}
