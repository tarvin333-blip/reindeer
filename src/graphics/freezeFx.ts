import { sharedImage } from './assetLoader';
// Deep Freeze crystal (user art, public/assets/vfx/ice_freeze.png: 4 x 32px frames =
// sprout, spikes, full crystal, shatter). The frozen boss is drawn as a dark-ice silhouette
// (bossAndUnitRenderer isFrozen) and the crystal sits IN FRONT of it, semi-transparent,
// so the monster reads as trapped inside. Driven every frame from tickBattle by the freeze timer.
import { SFX } from '../audio/sfx';
import { bodyBox } from './bodyAnchor';
import { freezeParticles } from './particleRecipes';

const img = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/ice_freeze.png`);

const SCALE = 2;
const FORM_MS = 90;      // per sprout frame
const SHATTER_MS = 420;
const st = { frozen: false, t0: 0, shatterT0: 0 };

function layer(): HTMLCanvasElement | null {
  return document.getElementById('stageFreezeCanvas') as HTMLCanvasElement | null;
}

let holdUntil = 0;
/** Keep the crystal and the silhouette hidden for `ms` (the ULT freezes on the stroke of its clock). */
export function holdFreezeFx(ms: number): void { holdUntil = performance.now() + ms; }
let bareUntil = 0;
/** For `ms` a frozen enemy shows as a silhouette only: the move that froze it draws its own prison (Polar Night). */
export function noCrystal(ms: number): void { bareUntil = performance.now() + ms; }
/** Is the enemy visibly frozen right now? */
export const freezeShown = (timer: number): boolean => timer > 0 && performance.now() >= holdUntil;

// ───────── cracks in the ice (Frost Witch, PATCH 333) ─────────
let cracks = 0, crackT0 = 0;
/** The crystal shows `n` cracks; `hit` = a new one just opened. */
export function drawCracksOn(n: number, hit = false): void { cracks = n; if (hit) crackT0 = performance.now(); }
const crackArt = new Map<number, HTMLCanvasElement>();
/** Cracks run zigzag from the wounds outwards, only over the ice itself; every step adds branches (six looks). */
function crackSheet(step: number): HTMLCanvasElement {
  const hit = crackArt.get(step);
  if (hit) return hit;
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const c = cv.getContext('2d')!;
  const line = (x: number, y: number, dx: number, dy: number, len: number, seed: number): void => {
    for (let i = 0; i < len; i++) {
      const bend = (seed + i) % 3;
      x += bend === 2 ? 0 : dx; y += bend === 1 ? 0 : dy;
      c.fillStyle = '#ffffff'; c.fillRect(x + 1, y, 1, 1);
      c.fillStyle = '#123a78'; c.fillRect(x, y, 1, 1);
    }
  };
  const runs: [number, number, number, number, number][] = [[17, 14, -1, 1, 8], [17, 14, 1, -1, 7], [16, 15, 1, 1, 9], [15, 19, -1, -1, 8], [14, 23, 1, 1, 6], [20, 20, 1, -1, 7], [16, 10, -1, -1, 6], [18, 24, -1, 1, 6], [12, 17, -1, 1, 6], [19, 12, 1, 1, 6], [15, 26, -1, -1, 7], [16, 8, 1, 1, 7]];
  runs.slice(0, step * 2).forEach((r, i) => line(...r, i));
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(img, 64, 0, 32, 32, 0, 0, 32, 32);
  crackArt.set(step, cv);
  return cv;
}

export function resetFreezeFx(): void {
  holdUntil = bareUntil = 0;
  st.frozen = false; st.t0 = 0; st.shatterT0 = 0;
  const cv = layer();
  cv?.getContext('2d')?.clearRect(0, 0, cv.width, cv.height);
}

/** Returns true when the frozen state just changed (caller redraws the boss as / out of silhouette). */
export function tickFreezeFx(frozen: boolean): boolean {
  const now = performance.now();
  const changed = frozen !== st.frozen;
  if (frozen && !st.frozen) { st.t0 = now; st.shatterT0 = 0; if (now >= bareUntil) freezeParticles('form'); }
  if (!frozen && st.frozen) { if (now >= bareUntil) { st.shatterT0 = now; SFX.iceShatter(3); freezeParticles('shatter'); } }
  st.frozen = frozen;
  draw(frozen, now);
  return changed;
}

function draw(frozen: boolean, now: number): void {
  const cv = layer();
  const c = cv?.getContext('2d');
  if (!cv || !c) return;
  c.clearRect(0, 0, cv.width, cv.height);
  if (now < bareUntil) return;
  if (!frozen && (!st.shatterT0 || now - st.shatterT0 > SHATTER_MS)) return;
  if (!img.complete || !img.naturalWidth) return;

  // put the crystal on the boss: map its DOM canvas into layer pixels
  // centre on the boss's BODY (opaque pixels), feet on its lowest pixel
  const body = bodyBox('bBossCanvas', cv);
  if (!body) return;
  const cx = body.cx;
  const foot = body.bottom;

  let frame: number;
  let alpha = 1;
  if (frozen) {
    const t = now - st.t0;
    frame = t < FORM_MS ? 0 : t < FORM_MS * 2 ? 1 : 2;
    if (frame === 2) alpha = 0.62; // see-through: the silhouette stays visible inside
  } else {
    frame = 3;
    const p = (now - st.shatterT0) / SHATTER_MS;
    alpha = p < 0.5 ? 1 : 1 - (p - 0.5) / 0.5;
  }
  const s = 32 * SCALE;
  c.imageSmoothingEnabled = false;
  c.globalAlpha = alpha;
  c.drawImage(img, frame * 32, 0, 32, 32, Math.round(cx - s / 2), Math.round(foot - s + SCALE), s, s);
  if (frozen && cracks && frame === 2) {
    const jolt = now - crackT0 < 120 ? (Math.floor((now - crackT0) / 40) % 2 ? SCALE : -SCALE) : 0;
    c.globalAlpha = 1;
    c.drawImage(crackSheet(Math.min(6, Math.ceil(cracks / 2))), Math.round(cx - s / 2) + jolt, Math.round(foot - s + SCALE), s, s);
  }
  c.globalAlpha = 1;
}
