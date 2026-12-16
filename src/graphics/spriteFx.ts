/**
 * Hand-drawn sprite-sheet VFX layered over the battle stage.
 * Sheets live in public/assets/vfx/{name}.png (frames laid out left→right, top→bottom).
 * Drawn on #stageSpriteFxCanvas (480×240 = 2× the 240×120 stage grid).
 */
import type { CombatVfxType } from './combatVfx';

interface SheetMeta { w: number; h: number; n: number; fps: number }

const SHEETS: Record<string, SheetMeta> = {
  crescent: { w: 189, h: 71, n: 16, fps: 16 },
  fireslash: { w: 164, h: 90, n: 8, fps: 16 },
  crossclaw: { w: 62, h: 61, n: 9, fps: 16 },
  crit: { w: 96, h: 96, n: 9, fps: 16 },
  impact: { w: 136, h: 121, n: 10, fps: 14 },
  groundslam: { w: 130, h: 128, n: 14, fps: 16 },
  frost: { w: 106, h: 78, n: 10, fps: 12 },
  crystalbreak: { w: 60, h: 79, n: 12, fps: 12 },
  holyaura: { w: 96, h: 112, n: 12, fps: 12 },
  holyhand: { w: 76, h: 109, n: 16, fps: 12 },
  heavenlight: { w: 211, h: 564, n: 32, fps: 24 },
  barrier: { w: 104, h: 112, n: 24, fps: 18 },
  barrier2: { w: 128, h: 128, n: 16, fps: 16 },
  moonbeam: { w: 240, h: 96, n: 16, fps: 20 },
  meteor: { w: 118, h: 119, n: 12, fps: 16 },
  stormslash: { w: 55, h: 58, n: 6, fps: 12 },
  moonlight: { w: 96, h: 112, n: 16, fps: 14 }
};

/** One sprite in an effect. Positions are in 240×120 stage units. */
interface Spec {
  sheet: keyof typeof SHEETS;
  /** draw width in stage units */
  w: number;
  dx?: number;
  dy?: number;
  delay?: number;
  flip?: boolean;
  /** 'center' = on the fighter's body, 'ground' = feet on the floor */
  anchor?: 'center' | 'ground';
  /** override which fighter it plays on */
  at?: 'hero' | 'boss';
  /** playback speed multiplier */
  speed?: number;
}

/** Effects that use sprite art. `replace` = skip the old procedural drawing. */
export const SPRITE_FX: Partial<Record<CombatVfxType, { replace: boolean; specs: Spec[] }>> = {
  slash: { replace: true, specs: [{ sheet: 'crescent', w: 104, dx: -6, speed: 1.6 }] },
  pierce: { replace: true, specs: [{ sheet: 'crit', w: 72 }] },
  boss_hit: { replace: true, specs: [{ sheet: 'crossclaw', w: 56, flip: true }] },
  skill_slash: {
    replace: true,
    specs: [
      { sheet: 'fireslash', w: 124, dx: -10 },
      { sheet: 'crossclaw', w: 66, delay: 170 },
      { sheet: 'crit', w: 78, delay: 330 }
    ]
  },
  striker_skill: {
    replace: false,
    specs: [
      { sheet: 'fireslash', w: 118, delay: 180, dx: -8 },
      { sheet: 'fireslash', w: 118, delay: 480, flip: true, dx: 8, dy: 6 },
      { sheet: 'crit', w: 78, delay: 760 }
    ]
  },
  skill_arrow: {
    replace: true,
    specs: [
      { sheet: 'moonbeam', w: 150, at: 'hero', dx: 62, dy: -4, speed: 1.3 },
      { sheet: 'crit', w: 62, delay: 260 }
    ]
  },
  archer_skill: {
    replace: true,
    specs: [
      { sheet: 'meteor', w: 84, dx: -22, dy: -14 },
      { sheet: 'meteor', w: 84, dx: 10, dy: -20, delay: 160 },
      { sheet: 'meteor', w: 84, dx: -4, dy: -4, delay: 320 },
      { sheet: 'meteor', w: 84, dx: 24, dy: -8, delay: 480 },
      { sheet: 'meteor', w: 84, dx: -18, dy: 2, delay: 640 },
      { sheet: 'meteor', w: 84, dx: 14, dy: -16, delay: 800 },
      { sheet: 'moonbeam', w: 150, at: 'hero', dx: 62, dy: -4, delay: 1000, speed: 1.3 },
      { sheet: 'crit', w: 84, delay: 1250 }
    ]
  },
  skill_scythe: {
    replace: true,
    specs: [
      { sheet: 'stormslash', w: 70, dx: -4 }
    ]
  },
  scythe_skill: {
    replace: false,
    specs: [
      { sheet: 'stormslash', w: 96, dx: -6 },
      { sheet: 'stormslash', w: 96, flip: true, dx: 6, dy: 4, delay: 380 }
    ]
  },
  cleric_skill: {
    replace: false,
    specs: [
      { sheet: 'heavenlight', w: 44, anchor: 'ground', at: 'hero' },
      { sheet: 'holyhand', w: 46, anchor: 'ground', at: 'hero', delay: 500 },
      { sheet: 'heavenlight', w: 34, anchor: 'ground', at: 'boss', delay: 900 }
    ]
  }
};

const HERO_X = 58;
const BOSS_X = 182;
const CENTER_Y = 74;
const GROUND_Y = 106;
const SCALE = 2;

const images: Record<string, HTMLImageElement> = {};
interface Live { spec: Spec; x: number; y: number; t0: number }
let live: Live[] = [];
let raf = 0;

export function spriteFxPaths(): string[] {
  // only preload sheets that an effect still uses
  const used = new Set<string>();
  for (const def of Object.values(SPRITE_FX)) def?.specs.forEach(sp => used.add(sp.sheet));
  return Object.keys(SHEETS).filter(n => used.has(n)).map(n => `${import.meta.env.BASE_URL}assets/vfx/${n}.png`);
}

function img(name: string): HTMLImageElement {
  let im = images[name];
  if (!im) {
    im = new Image();
    im.src = `${import.meta.env.BASE_URL}assets/vfx/${name}.png`;
    images[name] = im;
  }
  return im;
}

export function preloadSpriteFx(): void {
  Object.keys(SHEETS).forEach(img);
}

function ctx(): CanvasRenderingContext2D | null {
  const cv = document.getElementById('stageSpriteFxCanvas') as HTMLCanvasElement | null;
  return cv ? cv.getContext('2d') : null;
}

/** Returns true when the procedural effect should be skipped. */
export function spawnSpriteFx(target: 'hero' | 'boss', type: CombatVfxType): boolean {
  const def = SPRITE_FX[type];
  if (!def || !ctx()) return false;
  const now = performance.now();
  for (const spec of def.specs) {
    img(spec.sheet);
    const who = spec.at ?? target;
    const x = (who === 'hero' ? HERO_X : BOSS_X) + (spec.dx ?? 0);
    const y = (spec.anchor === 'ground' ? GROUND_Y : CENTER_Y) + (spec.dy ?? 0);
    live.push({ spec, x, y, t0: now + (spec.delay ?? 0) });
  }
  if (!raf) raf = requestAnimationFrame(tick);
  return def.replace;
}

export function clearSpriteFx(): void {
  live = [];
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  const c = ctx();
  if (c) c.clearRect(0, 0, c.canvas.width, c.canvas.height);
}

function tick(now: number): void {
  const c = ctx();
  if (!c) { live = []; raf = 0; return; }
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  c.imageSmoothingEnabled = false;
  const keep: Live[] = [];
  for (const l of live) {
    const m = SHEETS[l.spec.sheet];
    const el = now - l.t0;
    if (el < 0) { keep.push(l); continue; }
    const frame = Math.floor((el / 1000) * m.fps * (l.spec.speed ?? 1));
    if (frame >= m.n) continue;
    keep.push(l);
    const im = images[l.spec.sheet];
    if (!im || !im.complete || !im.naturalWidth) continue;
    const cols = Math.max(1, Math.floor(im.naturalWidth / m.w));
    const sx = (frame % cols) * m.w;
    const sy = Math.floor(frame / cols) * m.h;
    const dw = l.spec.w * SCALE;
    const dh = dw * (m.h / m.w);
    const cxp = l.x * SCALE;
    const top = l.spec.anchor === 'ground' ? l.y * SCALE - dh : l.y * SCALE - dh / 2;
    // fade the last 25% of frames
    c.globalAlpha = frame > m.n * 0.75 ? Math.max(0.25, (m.n - frame) / (m.n * 0.25)) : 1;
    c.save();
    if (l.spec.flip) {
      c.translate(cxp, 0);
      c.scale(-1, 1);
      c.drawImage(im, sx, sy, m.w, m.h, Math.round(-dw / 2), Math.round(top), Math.round(dw), Math.round(dh));
    } else {
      c.drawImage(im, sx, sy, m.w, m.h, Math.round(cxp - dw / 2), Math.round(top), Math.round(dw), Math.round(dh));
    }
    c.restore();
  }
  c.globalAlpha = 1;
  live = keep;
  raf = live.length ? requestAnimationFrame(tick) : 0;
}
