import { battleSheetPaths, sharedImage } from './assetLoader';
import { save } from '../state/saveStore';
/**
 * Crisp Full-Stage Pixel-Art Combat & Ultimate Skill VFX
 * Rendered on #stageVfxCanvas (240x120 integer pixel grid, imageSmoothingEnabled = false)
 * directly over the Hero & Boss sprites in #battleStage!
 */

export type CombatVfxType =
  | 'slash'
  | 'ice_bolt'
  | 'star_bolt'
  | 'star_bolt_big'
  | 'skill_blizzard'
  | 'glacier_armor'
  | 'staff_crystal'
  | 'pierce'
  | 'smash'
  | 'magic'
  | 'heal'
  | 'shield'
  | 'boss_hit'
  | 'frost_skill'
  | 'cleric_skill'
  | 'striker_skill'
  | 'vanguard_skill'
  | 'skill_slash'
  | 'skill_flurry'
  | 'skill_shieldslam'
  | 'skill_bulwark'
  | 'skill_earthsplit'
  | 'skill_smite'
  | 'skill_judgement'
  | 'skill_holylight'
  | 'skill_battlerest'
  | 'skill_wind'
  | 'skill_adrenaline'
  | 'skill_ice'
  | 'skill_holy'
  | 'skill_quake'
  | 'skill_haste'
  | 'skill_ward'
  | 'skill_freeze'
  | 'skill_arrow'
  | 'archer_skill'
  | 'skill_scythe'
  | 'scythe_skill'
  | ClassFx;

interface ActiveVfx {
  skillLevel: number;
  target: 'hero' | 'boss';
  type: CombatVfxType;
  t0: number;
  dur: number;
}

const W = 240;
const H = 120;
// Default anchors; re-measured every frame from the fighters' BODIES (opaque pixels) in tickVfx.
let HERO_X = 58;
let BOSS_X = 182;
let CENTER_Y = 74;
let GROUND_Y = 104;

import { drawClassFx, type ClassFx, type FxStage } from './classFx';
import { heroCastState } from './heroSprites';
import { drawStrikerUlt } from './strikerUlt';
import { drawFrostUlt } from './frostUlt';
import { drawArcherUlt } from './archerUlt';
import { clearSpriteFx, spawnSpriteFx } from './spriteFx';
import { crescent, domeArcs, motes, PAL, pillar, rayBurst, rayImplode, streak } from './pixelArtFx';
// Hand-made 4-frame ice spike (user art, 32x32 frames): sprout, rise, full burst, shatter.
const iceSpikeImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/ice_spike.png`);
function iceSpike(cx: CanvasRenderingContext2D, x: number, groundY: number, p: number, scale = 1): void {
  if (p <= 0 || p >= 1 || !iceSpikeImg.complete || !iceSpikeImg.naturalWidth) return;
  const f = p < 0.09 ? 0 : p < 0.18 ? 1 : p < 0.62 ? 2 : 3;
  const s = 32 * scale;
  cx.save();
  if (p > 0.82) cx.globalAlpha *= (1 - p) / 0.18;
  cx.drawImage(iceSpikeImg, f * 32, 0, 32, 32, Math.round(x - s / 2), Math.round(groundY - s), s, s);
  cx.restore();
}
// Blizzard (user art, 4 x 32px: cloud with drips, falling hail, hail splash, ice residue) and
// Glacier Armor spikes (4 x 32px: sprout, rise, twin spikes, shatter).
const blizzImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/blizzard.png`);
const gSpikeImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/glacier_spikes.png`);
function sheetFrame(cx: CanvasRenderingContext2D, im: HTMLImageElement, f: number, x: number, bottomY: number, scale: number, alpha = 1): void {
  if (!im.complete || !im.naturalWidth || alpha <= 0) return;
  const s = 32 * scale;
  cx.save();
  cx.globalAlpha *= Math.min(1, alpha);
  cx.drawImage(im, f * 32, 0, 32, 32, Math.round(x - s / 2), Math.round(bottomY - s), s, s);
  cx.restore();
}
/** Hit moments of the Blizzard skill as fractions of its 1400 ms (combat.ts: 180 + k*260 ms). */
const BLIZZ_HITS = [0.13, 0.31, 0.5, 0.69];
function blizzard(cx: CanvasRenderingContext2D, body: BodyBox | null, tx: number, p: number): boolean {
  if (!blizzImg.complete || !blizzImg.naturalWidth) return false;
  const top = body ? body.top : CENTER_Y - 30;
  // the cloud gathers over the head, hangs there while it hails, then drifts away
  const cloudA = p < 0.08 ? p / 0.08 : p > 0.86 ? (1 - p) / 0.14 : 1;
  // cloud band = rows 2..9 of the frame; keep it below the HP panel, just over the head
  const cloudTop = Math.max(16, top - 12);
  sheetFrame(cx, blizzImg, 0, tx, cloudTop - 4 + 64, 2, cloudA);
  BLIZZ_HITS.forEach((h, k) => {
    const ox = (k % 2 ? 7 : -7);
    const fall = (p - (h - 0.1)) / 0.1;
    if (fall > 0 && fall < 1) {
      // hail falls with ease-in from the cloud onto the body
      const e = fall * fall;
      const y0 = cloudTop + 60;
      sheetFrame(cx, blizzImg, 1, tx + ox, y0 + (GROUND_Y + 2 - y0) * e, 2);
    }
    const imp = (p - h) / 0.16;
    if (imp >= 0 && imp < 1) sheetFrame(cx, blizzImg, imp < 0.5 ? 2 : 3, tx + ox, GROUND_Y + 2, 2, imp < 0.5 ? 1 : (1 - imp) / 0.5);
  });
  return true;
}
// Sparkling ice crystal on the staff tip while the hero casts (user snowflake sheet:
// small -> medium as the staff rises, big flash on the release frame, dust on the recover).
const tipFlakeImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/snowflake.png`);
function staffCrystal(cx: CanvasRenderingContext2D, now: number): void {
  const st = heroCastState();
  if (!st || !tipFlakeImg.complete || !tipFlakeImg.naturalWidth) return;
  const lr = rectOf(cx.canvas);
  if (!lr.width || !lr.height) return;
  const x = ((st.x - lr.left) * cx.canvas.width) / lr.width;
  const y = ((st.y - lr.top) * cx.canvas.height) / lr.height;
  if (save.classId !== 'frost') { swordGlint(cx, x, y, st.k, now); return; }
  const f = st.frame === 2 ? 0 : st.frame === 3 ? (st.k < 0.25 ? 0 : 1) : st.frame === 4 ? (st.k < 0.6 ? 2 : 1) : 3;
  const s = f === 2 ? 28 : 24;
  cx.save();
  if (f === 3) cx.globalAlpha = Math.max(0, 1 - (st.k - 0.78) / 0.22);
  cx.drawImage(tipFlakeImg, f * 32, 0, 32, 32, Math.round(x - s / 2), Math.round(y - s / 2), s, s);
  // twinkles: single pixels blinking around the crystal
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + now / 300;
    const rr = 8 + ((i * 37) % 5);
    if (Math.sin(now / 70 + i * 2.3) < 0.3) continue;
    cx.fillStyle = i % 2 ? '#ffffff' : '#7fe0ff';
    cx.fillRect(Math.round(x + Math.cos(a) * rr), Math.round(y + Math.sin(a) * rr), 1, 1);
  }
  cx.restore();
}
// Blade glint for weapon classes (no snowflake): a 4-point pixel star that grows on the sword tip,
// flashes at the peak and fades, plus blinking gold/white twinkles. No outline (user rule).
function swordGlint(cx: CanvasRenderingContext2D, x: number, y: number, k: number, now: number): void {
  const grow = k < 0.55 ? k / 0.55 : 1;
  const fade = k > 0.75 ? Math.max(0, 1 - (k - 0.75) / 0.25) : 1;
  const len = Math.round(2 + (1 - (1 - grow) * (1 - grow)) * 6 + (k > 0.5 && k < 0.62 ? 3 : 0));
  const X = Math.round(x), Y = Math.round(y);
  const ice = save.classId === 'scythe';
  cx.save();
  cx.globalAlpha = fade;
  for (let i = 1; i <= len; i++) {
    cx.fillStyle = i <= len * 0.4 ? '#ffffff' : i <= len * 0.75 ? (ice ? '#bff0ff' : '#fff2b8') : (ice ? '#4fb0e8' : '#f2c04a');
    cx.fillRect(X + i, Y, 1, 1); cx.fillRect(X - i, Y, 1, 1);
    if (i <= len * 0.7) { cx.fillRect(X, Y + i, 1, 1); cx.fillRect(X, Y - i, 1, 1); }
  }
  cx.fillStyle = '#ffffff'; cx.fillRect(X - 1, Y - 1, 3, 3);
  for (let i = 0; i < 5; i++) {
    if (Math.sin(now / 70 + i * 2.3) < 0.3) continue;
    const a = i * 1.257 + now / 260, rr = 7 + ((i * 29) % 5);
    cx.fillStyle = i % 2 ? '#ffffff' : ice ? '#7fe0ff' : '#ffd86a';
    cx.fillRect(Math.round(x + Math.cos(a) * rr), Math.round(y + Math.sin(a) * rr), 1, 1);
  }
  cx.restore();
}
function glacierSpikes(cx: CanvasRenderingContext2D, body: BodyBox | null, tx: number, p: number): void {
  const f = p < 0.1 ? 0 : p < 0.2 ? 1 : p < 0.72 ? 2 : 3;
  const scale = body && body.w > 40 ? 3 : 2;
  sheetFrame(cx, gSpikeImg, f, tx, GROUND_Y + 2, scale, p > 0.85 ? (1 - p) / 0.15 : 1);
}
// Striker skill sheets (user art, 4 x 64px frames, green-keyed): Flurry Slash (gold X slashes on the
// target), Wind Veil (wind vortex around the hero), Adrenaline Rush (red flame bursting up from the feet).
const flurryImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/flurry_slash.png`);
const windImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/wind_veil.png`);
const adrenImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/adrenaline.png`);
/** 64px frame f drawn with its centre (or its bottom when bottomY) at x/y, integer scale. */
function frame64(cx: CanvasRenderingContext2D, im: HTMLImageElement, f: number, x: number, y: number, scale: number, alpha: number, bottom = false): boolean {
  if (!im.complete || !im.naturalWidth) return false;
  if (alpha <= 0) return true;
  const s = 64 * scale;
  cx.save();
  cx.globalAlpha *= Math.min(1, alpha);
  cx.drawImage(im, f * 64, 0, 64, 64, Math.round(x - s / 2), Math.round(bottom ? y - s : y - s / 2), s, s);
  cx.restore();
  return true;
}
/** 4-step timing shared by the sheets: start, grow, peak (held), fade-out frame. */
function step4(p: number, a: number, b: number, c: number): number { return p < a ? 0 : p < b ? 1 : p < c ? 2 : 3; }
function fitScale(body: BodyBox | null, frac: number): number {
  return body ? Math.max(1, Math.round((Math.max(body.w, body.h) * frac) / 56)) : 1;
}
// Ward ring (user art, 4 x 32px: gather, arcs, full ring, scatter), centred on the body and
// scaled to cover nearly all of it.
const wardImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/ward_ring.png`);
const WARD_CX = 15.5, WARD_CY = 18, WARD_D = 27; // ring centre + diameter inside its 32px frame
function wardRing(cx: CanvasRenderingContext2D, body: BodyBox | null, p: number): boolean {
  if (!body || !wardImg.complete || !wardImg.naturalWidth) return false;
  if (p <= 0 || p >= 1) return true;
  const f = p < 0.1 ? 0 : p < 0.2 ? 1 : p < 0.72 ? 2 : 3;
  const scale = Math.max(2, Math.round((Math.max(body.w, body.h) * 0.92) / WARD_D));
  cx.save();
  if (p > 0.85) cx.globalAlpha *= (1 - p) / 0.15;
  cx.drawImage(wardImg, f * 32, 0, 32, 32, Math.round(body.cx - WARD_CX * scale), Math.round(body.cy - WARD_CY * scale), 32 * scale, 32 * scale);
  cx.restore();
  return true;
}
import { bodyBox, rectOf, type BodyBox } from './bodyAnchor';
// Shield Slam (user art, 6 x 32px): wind ring forms AROUND THE SHIELD, sonic-boom ring, widest ring
// parting the air, star burst on impact, fading shards, last sparkles. Drawn at the hero's own pixel size.
// The first two rings ride on the shield through the lunge (live rect: the wrapper is CSS-translated),
// the widest ring leaves the shield and rushes to the enemy, the burst lands on its body at SHIELD_SLAM_HIT.
const slamImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/shield_slam.png`);
export const SHIELD_SLAM_HIT = 0.3;
const SHIELD_PX: [number, number] = [20, 23.5]; // shield centre in the Vanguard bash frame (32px sprite)
const SLAM_C: [number, number] = [14.5, 15];
let slamBreak: [number, number] | null = null;   // where the hero tore through the ring      // ring centre inside a slam frame
function shieldSlam(cx: CanvasRenderingContext2D, p: number): boolean {
  if (!slamImg.complete || !slamImg.naturalWidth) return false;
  const cv = document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null;
  if (!cv) return false;
  const lr = rectOf(cx.canvas);
  const r = cv.getBoundingClientRect(); // live: follows the lunge transform (only while this effect runs)
  const sxk = cx.canvas.width / lr.width, syk = cx.canvas.height / lr.height;
  const heroPx = (r.width / 32) * sxk;            // one hero pixel in layer units
  const scale = Math.max(1, Math.round(heroPx));
  const shX = (r.left - lr.left + (SHIELD_PX[0] / 32) * r.width) * sxk;
  const shY = (r.top - lr.top + (SHIELD_PX[1] / 32) * r.height) * syk;
  const bb = bodyBox('bBossCanvas', cx.canvas);
  const ex = bb ? bb.cx : BOSS_X, ey = bb ? bb.cy : CENTER_Y;
  const nx = bb ? bb.cx - bb.w * 0.4 : BOSS_X - 20;
  const draw = (f: number, x: number, y: number, a = 1): void => {
    cx.save();
    cx.globalAlpha *= Math.max(0, Math.min(1, a));
    cx.drawImage(slamImg, f * 32, 0, 32, 32, Math.round(x - SLAM_C[0] * scale), Math.round(y - SLAM_C[1] * scale), 32 * scale, 32 * scale);
    cx.restore();
  };
  if (p < 0.07) { draw(0, shX, shY); slamBreak = null; }  // wind gathers around the shield
  else if (p < 0.13) { draw(1, shX, shY); slamBreak = [shX, shY]; } // sonic boom about to tear
  if (p >= 0.13 && p < 0.5) {                      // the hero has broken through: the widest ring stays
    const [bx, by] = slamBreak || [shX, shY];      // where the barrier tore and fades behind the charge
    const k = (p - 0.13) / 0.37;
    if (!(k > 0.6 && Math.floor(k * 30) % 2 === 0)) draw(2, bx + 4 * scale, by, 1 - Math.max(0, k - 0.4) / 0.6);
  }
  if (p >= SHIELD_SLAM_HIT) {                      // the shield hits: burst at the contact point
    const t = (p - SHIELD_SLAM_HIT) / (1 - SHIELD_SLAM_HIT);
    const f = t < 0.32 ? 3 : t < 0.66 ? 4 : 5;
    if (f === 5 && Math.floor(t * 24) % 2 === 0) return true;
    draw(f, (ex + nx) / 2, ey, f === 5 ? 1 - (t - 0.66) / 0.34 : 1);
  }
  return true;
}

// Bulwark (user art, 6 x 32px; row 0 = BACK part, row 1 = FRONT part): water ring on the floor, a pillar
// rising with spiral ribbons, the full pillar, then sparkles drifting away. Drawn on the hero's own pixel
// grid (frame row 30 = the hero's feet row) on two screen-resolution layers: the pillar and the ribbons go
// BEHIND the hero (face stays visible), the near edge of the floor ring and the sparkles in FRONT.
const bulwarkImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/bulwark.png`);
function hdLayer(id: string): CanvasRenderingContext2D | null {
  const cv = document.getElementById(id) as HTMLCanvasElement | null;
  if (!cv) return null;
  const r = rectOf(cv);
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const cx = cv.getContext('2d');
  if (cx) cx.imageSmoothingEnabled = false;
  return cx;
}
let hdDirty = false;
/** Both screen-resolution layers plus the two bodies measured on them (class effects, PATCH 183). */
function fxStage(): FxStage | null {
  const hero = document.getElementById('bPlayerCanvas');
  const front = hdLayer('stageFrontFxCanvas'), back = hdLayer('stageBackFxCanvas');
  if (!hero || !front || !back) return null;
  const hb = bodyBox('bPlayerCanvas', front.canvas), bb = bodyBox('bBossCanvas', front.canvas);
  if (!hb || !bb) return null;
  const px = (rectOf(hero).width / 32) * (front.canvas.width / rectOf(front.canvas).width);
  hdDirty = true;
  return { front, back, hb, bb, half: Math.max(1, Math.round(px / 2)), ground: Math.round(Math.max(hb.bottom, bb.bottom)) };
}
function clearHdLayers(): void {
  if (!hdDirty) return;
  hdDirty = false;
  for (const id of ['stageBackFxCanvas', 'stageFrontFxCanvas']) {
    const cv = document.getElementById(id) as HTMLCanvasElement | null;
    cv?.getContext('2d')?.clearRect(0, 0, cv.width, cv.height);
  }
}
function bulwark(p: number): boolean {
  if (!bulwarkImg.complete || !bulwarkImg.naturalWidth) return false;
  const hero = document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null;
  const back = hdLayer('stageBackFxCanvas'), front = hdLayer('stageFrontFxCanvas');
  if (!hero || !back || !front) return false;
  const lr = rectOf(back.canvas), hr = rectOf(hero);
  const k = back.canvas.width / lr.width;
  const px = (hr.width / 32) * k;                       // one hero pixel on this layer
  const left = (hr.left - lr.left) * k, top = (hr.top - lr.top) * k;
  const body = bodyBox('bPlayerCanvas', back.canvas);
  const off = body ? Math.round((body.cx - left) / px - 15.5) : 0; // centre on the body, snapped to the hero grid
  const f = p < 0.1 ? 0 : p < 0.2 ? 1 : p < 0.55 ? 2 : p < 0.7 ? 3 : p < 0.85 ? 4 : 5;
  if (f === 5 && Math.floor(p * 40) % 2 === 0) return true;
  const x = Math.round(left + off * px), y = Math.round(top), s = Math.round(32 * px);
  // user rule (PATCH 84): Bulwark may cover the hero, so the whole effect goes on the FRONT layer
  front.drawImage(bulwarkImg, f * 32, 0, 32, 32, x, y, s, s);
  // PATCH 85 (user): the full pillar keeps going up to the top of the screen. Its top row (x 12-19 of
  // frame 2) is stretched upward: it shoots up with ease-out as the frame lands, then fades at the end.
  if (f === 2 && y > 0) {
    const k = Math.min(1, (p - 0.2) / 0.07);
    const reach = y * (1 - (1 - k) * (1 - k) * (1 - k));
    const fade = p > 0.47 ? Math.max(0, 1 - (p - 0.47) / 0.08) : 1;
    const ph = Math.max(1, Math.round(px));
    const top = Math.round(y - reach);
    front.save();
    front.globalAlpha = fade;
    for (let yy = y - ph; yy > top - ph; yy -= ph) // whole hero pixels, alternating the two top rows for shimmer
      front.drawImage(bulwarkImg, 64 + 12, ((y - yy) / ph + Math.floor(p * 30)) % 2, 8, 1, x + Math.round(12 * px), Math.max(top, yy), Math.round(8 * px), ph);
    front.restore();
  }
  front.drawImage(bulwarkImg, f * 32, 32, 32, 32, x, y, s, s);
  hdDirty = true;
  return true;
}

// Earthsplitter (user art, 10 x 64px, drawn on a 64 grid so its pixels are HALF a hero pixel): a crack I draw
// runs along the floor from the hero's feet to the enemy's (0 -> 0.14), then the user's rock pillars erupt
// under the enemy (sheet bottom row = the enemy's feet line), hold, crack, crumble and settle into rubble.
const earthImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/earthsplit.png`);
export const EARTHSPLIT_HIT = 0.26;                       // the big rise (frame 3 -> 4)
const EARTH_T = [0.12, 0.16, 0.2, 0.24, 0.26, 0.44, 0.56, 0.66, 0.76, 0.88, 1];
function earthSplit(p: number): boolean {
  if (!earthImg.complete || !earthImg.naturalWidth) return false;
  const hero = document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null;
  const front = hdLayer('stageFrontFxCanvas');
  if (!hero || !front) return false;
  const lr = rectOf(front.canvas), hr = rectOf(hero);
  const k = front.canvas.width / lr.width;
  const hp = Math.max(1, Math.round((hr.width / 32) * k));   // one hero pixel on this layer
  const half = Math.max(1, Math.round(hp / 2));
  const hb = bodyBox('bPlayerCanvas', front.canvas), bb = bodyBox('bBossCanvas', front.canvas);
  if (!hb || !bb) return false;
  const gy = Math.round(Math.max(hb.bottom, bb.bottom));     // shared feet line
  hdDirty = true;
  // 1) the crack: a jagged 1-hero-pixel line with a light lip, racing (ease-in) toward the enemy, then closing
  if (p < 0.34) {
    const x0 = hb.cx + hb.w * 0.3, x1 = bb.cx;
    const t = Math.min(1, p / 0.14), e = t * t;
    const xe = x0 + (x1 - x0) * e;
    const fade = p > 0.26 ? 1 - (p - 0.26) / 0.08 : 1;
    front.save();
    front.globalAlpha = fade;
    let i = 0;
    for (let x = x0; x < xe; x += hp, i++) {
      const j = ((i * 7919) % 5) - 2;                        // hashed zig-zag, same every frame
      const yy = gy - hp + (j > 1 ? -hp : j < -1 ? hp : 0) * 0.5;
      front.fillStyle = '#3a2f2b';
      front.fillRect(Math.round(x), Math.round(yy), hp, hp);
      front.fillStyle = '#c9b08a';
      front.fillRect(Math.round(x), Math.round(yy) - half, hp, half);
    }
    front.restore();
  }
  // 2) the rock pillars under the enemy
  let f = -1;
  for (let i = 0; i < 10; i++) if (p >= EARTH_T[i] && p < EARTH_T[i + 1]) f = i;
  if (f < 0) return true;
  if (f === 9 && Math.floor(p * 50) % 2 === 0) return true;
  const s = 64 * half;
  front.drawImage(earthImg, f * 64, 0, 64, 64, Math.round(bb.cx - 32 * half), gy - s + half, s, s);
  return true;
}

// Smite (user art, 8 x 64x72, drawn on a 64 grid = HALF a hero pixel per sheet pixel): a halo ring forms on the
// floor under the enemy, sparkles rise, a pillar of light falls from the sky (its top row is repeated up to the top
// of the stage so it really comes from above), bursts on the ground (SMITE_HIT), then scatters into gold dust.
const smiteImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/smite.png`);
// Judgement (user art, 8 x 64x80): halo ring, golden ribbons spiral up, a LANCE of light falls, pierces the
// ground (hit), erupts into a full pillar to the sky, then scatters.
const judgeImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/judgement.png`);
interface PillarSheet { img: HTMLImageElement; h: number; feet: number; t: number[]; beam: number[]; beamRow: number }
const SMITE_SHEET: PillarSheet = { img: smiteImg, h: 72, feet: 71, t: [0, 0.1, 0.2, 0.28, 0.36, 0.5, 0.66, 0.82, 1], beam: [2, 3, 4, 5], beamRow: 3 };
const JUDGE_SHEET: PillarSheet = { img: judgeImg, h: 80, feet: 77, t: [0, 0.1, 0.2, 0.3, 0.38, 0.5, 0.66, 0.82, 1], beam: [5], beamRow: 1 };
export const SMITE_MS = 1200;
export const SMITE_HIT = 0.36;                                    // smite frame 4 = the burst
export const JUDGE_HIT = 0.38;                                    // judgement frame 4 = the lance pierces the ground
/** Judgement = 3 lances, one every JUDGE_GAP ms, left / right / centre of the enemy. */
export const JUDGE_GAP = 300;
export const JUDGE_MS = SMITE_MS + 2 * JUDGE_GAP;
function easeSmite(t: number): number {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}
function smite(p: number, xShift = 0, sh: PillarSheet = SMITE_SHEET, level = 1): boolean {
  const img = sh.img;
  if (!img.complete || !img.naturalWidth) return false;
  if (p < 0 || p >= 1) return true;
  const hero = document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null;
  const front = hdLayer('stageFrontFxCanvas');
  if (!hero || !front) return false;
  const lr = rectOf(front.canvas), hr = rectOf(hero);
  const k = front.canvas.width / lr.width;
  const hp = Math.max(1, Math.round((hr.width / 32) * k));
  const half = Math.max(1, Math.round(hp / 2));
  const hb = bodyBox('bPlayerCanvas', front.canvas), bb = bodyBox('bBossCanvas', front.canvas);
  if (!hb || !bb) return false;
  const gy = Math.round(Math.max(hb.bottom, bb.bottom));
  let f = 0;
  for (let i = 0; i < 8; i++) if (p >= sh.t[i]) f = i;
  const x = Math.round(bb.cx + xShift * bb.w - 32 * half);
  const y = gy - sh.feet * half;                                  // sheet feet row = the feet line
  hdDirty = true;
  // Transient VFX may cross the HP bars. Ease from the stage top to the original burst cue.
  const isSmite = sh === SMITE_SHEET;
  const drop = easeSmite((p - sh.t[2]) / (SMITE_HIT - sh.t[2]));
  const height = Math.round(gy * drop);
  const light = easeSmite((sh.t[6] - p) / (sh.t[6] - sh.t[5]));
  // Smite remains one hit. Narrow flanking shafts land together with frame 4, behind the main burst.
  if (isSmite && level >= 3 && p >= sh.t[2] && p < sh.t[6]) {
    const pairs = level >= 5 ? 2 : 1;
    const center = x + 32 * half;
    const space = Math.min(30 * half, center - 5 * half, front.canvas.width - center - 5 * half);
    const step = Math.floor(space / 2);
    front.save();
    for (let i = 1; i <= pairs && step >= 7 * half; i++) {
      for (const sign of [-1, 1]) {
        const cx = center + sign * i * step;
        const radius = (i === 1 ? 3 : 2) * half;
        front.globalAlpha = .28 * light;
        front.fillStyle = '#ffa720';
        front.fillRect(cx-radius-half, 0, 2*(radius+half), height);
        front.globalAlpha = .87 * light;
        front.fillStyle = '#ffdc63';
        front.fillRect(cx-radius, 0, 2*radius, height);
        front.fillStyle = '#fffbe0';
        front.fillRect(cx-half, 0, 2*half, height);
        // Small travelling flecks break up the straight edges of the secondary beams.
        for (let n = 0; n < 4; n++) {
          const y = Math.floor(((n * .25 + i * .13 + p * 3) % 1) * height);
          const x = cx + (n % 2 ? 1 : -1) * (radius + 2 * half);
          front.fillRect(x - half, y, 3 * half, half);
          front.fillRect(x, y - half, half, 3 * half);
        }
        // Diamond point on descent and a horizontal flare at the ground.
        for (let j = 0; j < radius; j += half)
          front.fillRect(cx-radius+j, height+j, 2*(radius-j), half);
        if (drop === 1) front.fillRect(cx-6*half, gy-2*half, 12*half, half);
      }
    }
    front.restore();
  }
  if (isSmite && (f === 2 || f === 3)) {
    // Keep the floor halo stationary. Slide the hand-drawn tip from frame 2 without
    // stretching its pixels, repeating the straight shaft above it as it descends.
    front.drawImage(img, 2 * 64, 43, 64, 29, x, y + 43 * half, 64 * half, 29 * half);
    const tipY = height - 43 * half;
    const shaftX = x + 24 * half;
    if (tipY > 0) front.drawImage(img, 2 * 64 + 24, sh.beamRow, 16, 1, shaftX, 0, 16 * half, tipY);
    front.drawImage(img, 2 * 64 + 24, 0, 16, 43, shaftX, tipY, 16 * half, 43 * half);
    return true;
  }
  const opacity = !isSmite ? 1 : f === 5 ? light : f >= 6
    ? easeSmite((1 - p) / (1 - sh.t[7])) : easeSmite(p / sh.t[1]);
  if (sh.beam.includes(f)) {                                      // the beam continues up to the top of the stage
    let x0 = 64, x1 = 0;
    const d = beamRow(sh, f);
    for (let i = 0; i < 64; i++) if (d[i]) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); }
    if (x1 >= x0) {
      const last = sh.beam[sh.beam.length - 1];
      const fade = f === last ? Math.max(0, 1 - (p - sh.t[f]) / (sh.t[f + 1] - sh.t[f])) : 1;
      front.save();
      front.globalAlpha = isSmite ? opacity : fade;
      for (let yy = y + sh.beamRow * half - half; yy > -half; yy -= half)
        front.drawImage(img, f * 64 + x0, sh.beamRow + (Math.floor((y - yy) / half + p * 40) % 2), x1 - x0 + 1, 1, x + x0 * half, yy, (x1 - x0 + 1) * half, half);
      front.restore();
    }
  }
  front.save();
  front.globalAlpha = opacity;
  front.drawImage(img, f * 64, 0, 64, sh.h, x, y, 64 * half, sh.h * half);
  if (isSmite && f === 5) {
    // Crossfade into the gold dust so the recovery does not blink at frame 6.
    front.globalAlpha = 1 - opacity;
    front.drawImage(img, 6 * 64, 0, 64, sh.h, x, y, 64 * half, sh.h * half);
  }
  front.restore();
  return true;
}
// Holy Light (user art, 8 x 64x88, 64 grid = HALF a hero pixel per sheet pixel; frame 3 was mirrored so the ring
// keeps drawing itself the same way round): a halo ring draws itself on the floor around the HERO (ring middle
// row 77 = the feet line), sparkles rise, angel wings unfold above the head with a soft light column (HOLY_HIT =
// the heal lands), the wings spread and shed feathers, then everything scatters. Rows above the ring's middle go
// BEHIND the hero (wings, back half of the ring), the near half of the ring in FRONT.
const holyImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/holy_light.png`);
export const HOLY_MS = 1500;
export const HOLY_HIT = 0.34;
const HOLY_T = [0, 0.07, 0.14, 0.22, 0.34, 0.5, 0.68, 0.84, 1];
const HOLY_H = 88, HOLY_MID = 77;
function holyLight(p: number): boolean {
  if (!holyImg.complete || !holyImg.naturalWidth) return false;
  if (p < 0 || p >= 1) return true;
  const hero = document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null;
  const back = hdLayer('stageBackFxCanvas'), front = hdLayer('stageFrontFxCanvas');
  if (!hero || !back || !front) return false;
  const lr = rectOf(front.canvas), hr = rectOf(hero);
  const k = front.canvas.width / lr.width;
  const hp = Math.max(1, Math.round((hr.width / 32) * k));
  const hb = bodyBox('bPlayerCanvas', front.canvas);
  if (!hb) return false;
  let f = 0;
  for (let i = 0; i < 8; i++) if (p >= HOLY_T[i]) f = i;
  if (f === 7 && Math.floor(p * 40) % 2 === 0) return true;      // last frame blinks out
  // drawn a bit bigger than the other 64-grid sheets (~0.625 hero px per sheet px) so the ring is wider than the body; lifted if the near edge of the ring would leave the bottom of the stage
  const half2 = Math.max(1, Math.round(hp * 0.625));
  const x = Math.round(hb.cx - 32 * half2);
  const y = Math.min(Math.round(hb.bottom) - HOLY_MID * half2, front.canvas.height - HOLY_H * half2);
  hdDirty = true;
  // The stage has little room above the head, so everything above the ring (wings, sparkles, feathers; sheet rows
  // < HOLY_RING) is lowered until the wing root (row 30) sits at the hero's shoulders: angel wings on her back.
  const HOLY_RING = 63;
  const want = hb.top + hb.h * 0.5, nat = y + 30 * half2;
  const d = Math.max(0, Math.round((want - nat) / half2)) * half2;
  if (f === 4 || f === 5) {                                       // soft light column from the ring up to the wings
    const fade = f === 5 ? Math.max(0, 1 - (p - HOLY_T[5]) / (HOLY_T[6] - HOLY_T[5])) : Math.min(1, (p - HOLY_T[4]) / 0.04);
    const r0 = Math.round(36 + d / half2), r1 = HOLY_MID;
    back.save();
    back.fillStyle = '#ffe28a';
    for (let r = r0; r < r1; r++) {
      back.globalAlpha = fade * (0.18 + 0.32 * ((r - r0) / Math.max(1, r1 - r0)));
      for (let c = 21; c < 43; c++) if ((c + r) % 2 === 0) back.fillRect(x + c * half2, y + r * half2, half2, half2);
    }
    back.restore();
  }
  back.drawImage(holyImg, f * 64, HOLY_RING, 64, HOLY_MID - HOLY_RING, x, y + HOLY_RING * half2, 64 * half2, (HOLY_MID - HOLY_RING) * half2);
  back.drawImage(holyImg, f * 64, 0, 64, HOLY_RING, x, y + d, 64 * half2, HOLY_RING * half2);
  front.drawImage(holyImg, f * 64, HOLY_MID, 64, HOLY_H - HOLY_MID, x, y + HOLY_MID * half2, 64 * half2, (HOLY_H - HOLY_MID) * half2);
  return true;
}
// Cleric ULT Warm Milk (user art, 7 x 72x128, half a hero pixel per sheet pixel; frame 0 mirrored so the handle
// stays on the left):
// mug pops in with sparkles, tilts, pours, the milk hits the floor (WARM_HIT = crown splash + big heart = the heal),
// the heart rises over a ripple, small hearts drift away. The mug part was moved 48 rows down in the sheet (only
// stream-only rows dropped; in frame 4 the heart stays in front of the mug) so it fits the one-hero-tall stage.
// The puddle's far half (rows WM_BACK..WM_FEET) is on the back layer, the near half in front.
const milkImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/warm_milk.png`);
export const WARM_MS = 2400;
export const WARM_HIT = 0.5;
const WARM_T = [0, 0.1, 0.2, 0.34, 0.5, 0.66, 0.82, 1];
const WM_W = 72, WM_H = 128, WM_FEET = 118, WM_BACK = 98;
let milkAt = { x: 0, y: 0 };   // screen px (CSS, viewport) of the splash, for the hearts that fly to the board
export function warmMilkSplash(): { x: number; y: number } { return milkAt; }
function warmMilk(p: number): boolean {
  if (!milkImg.complete || !milkImg.naturalWidth) return false;
  if (p < 0 || p >= 1) return true;
  const hero = document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null;
  const back = hdLayer('stageBackFxCanvas'), front = hdLayer('stageFrontFxCanvas');
  if (!hero || !back || !front) return false;
  const lr = rectOf(front.canvas), hr = rectOf(hero);
  const k = front.canvas.width / lr.width;
  const hp = Math.max(1, Math.round((hr.width / 32) * k));
  const half = Math.max(1, Math.round(hp / 2));
  const hb = bodyBox('bPlayerCanvas', front.canvas);
  if (!hb) return false;
  let f = 0;
  for (let i = 0; i < 7; i++) if (p >= WARM_T[i]) f = i;
  if (f === 6 && Math.floor(p * 50) % 2 === 0) return true;       // last frame blinks out
  // the mug hangs just in front of her face (its left edge 2 hero px inside her body's front edge) and pours toward
  // the enemy; the stage is only about one hero tall, so there is no room above her head
  const x = Math.min(Math.round(hb.cx + hb.w / 2 - 2 * hp - 3 * half), front.canvas.width - WM_W * half);
  const y = Math.max(-WM_BACK * half, Math.round(hb.bottom) - WM_FEET * half);
  milkAt = { x: lr.left + (x + 36 * half) / k, y: lr.top + (y + WM_FEET * half) / k };
  hdDirty = true;
  const sx = f * WM_W;
  front.drawImage(milkImg, sx, 0, WM_W, WM_BACK, x, y, WM_W * half, WM_BACK * half);
  back.drawImage(milkImg, sx, WM_BACK, WM_W, WM_FEET - WM_BACK, x, y + WM_BACK * half, WM_W * half, (WM_FEET - WM_BACK) * half);
  front.drawImage(milkImg, sx, WM_FEET, WM_W, WM_H - WM_FEET, x, y + WM_FEET * half, WM_W * half, (WM_H - WM_FEET) * half);
  return true;
}
// Vanguard Battle Rest (user art, 8 x 64x68, half a hero pixel per sheet pixel): holly sprouts at the feet, a holly
// wreath forms on the floor and rises to the waist, glows (BR_HIT = the heal), a green heart pops up, the wreath
// breaks into flying leaves, sparkles. Row BR_FEET sits on the feet line. The ring's far half (rows above its middle,
// BR_SPLIT per frame) is drawn BEHIND the hero, the near half in front, so it wraps the body without covering the
// face; the heart (rows < 27 of frames 4-5) is moved in front of the hero's face toward the enemy so it stays visible.
const restImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/battle_rest.png`);
export const BR_MS = 1300;
export const BR_HIT = 0.26;
const BR_T = [0, 0.08, 0.16, 0.26, 0.4, 0.56, 0.72, 0.86, 1];
const BR_H = 68, BR_FEET = 58, BR_SPLIT = [0, 52, 42, 36, 38, 0, 0, 0];
function battleRest(p: number): boolean {
  if (!restImg.complete || !restImg.naturalWidth) return false;
  if (p < 0 || p >= 1) return true;
  const hero = document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null;
  const back = hdLayer('stageBackFxCanvas'), front = hdLayer('stageFrontFxCanvas');
  if (!hero || !back || !front) return false;
  const lr = rectOf(front.canvas), hr = rectOf(hero);
  const k = front.canvas.width / lr.width;
  const hp = Math.max(1, Math.round((hr.width / 32) * k));
  const half = Math.max(1, Math.round(hp / 2));
  const hb = bodyBox('bPlayerCanvas', front.canvas);
  if (!hb) return false;
  let f = 0;
  for (let i = 0; i < 8; i++) if (p >= BR_T[i]) f = i;
  if (f === 7 && Math.floor(p * 40) % 2 === 0) return true;
  const x = Math.round(hb.cx - 32 * half);
  const y = Math.round(hb.bottom) - BR_FEET * half;
  hdDirty = true;
  const sx = f * 64;
  let top = 0;
  if (f === 4 || f === 5) {                       // heart beside the face, in front
    const hx = Math.round(hb.w * 0.55 / half) * half;
    front.drawImage(restImg, sx, 0, 64, 27, x + hx, y, 64 * half, 27 * half);
    top = 27;
  }
  const sp = Math.max(top, BR_SPLIT[f]);
  if (sp > top) back.drawImage(restImg, sx, top, 64, sp - top, x, y + top * half, 64 * half, (sp - top) * half);
  front.drawImage(restImg, sx, sp, 64, BR_H - sp, x, y + sp * half, 64 * half, (BR_H - sp) * half);
  return true;
}
const beamRows = new Map<string, Uint8Array>();
function beamRow(sh: PillarSheet, f: number): Uint8Array {
  const key = sh.img.src + f;
  const hit = beamRows.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(sh.img, f * 64, sh.beamRow, 64, 1, 0, 0, 64, 1);
  const px = g.getImageData(0, 0, 64, 1).data, out = new Uint8Array(64);
  for (let i = 0; i < 64; i++) out[i] = px[i * 4 + 3] > 0 ? 1 : 0;
  beamRows.set(key, out);
  return out;
}

// Vanguard ULT ground pound (user art, 7 frames of 96x72, half a hero pixel each). User choreography: the hero
// stands, raises the shield, leaps off the top of the screen (frame 0 = take-off dust at the hero's feet), then dives
// shield-first into the ground in front of the enemy; on that impact (POUND.impact) the rock spikes erupt under the
// enemy (frames 1-3 = sprout, grow, full burst) and crack / crumble / settle (4-6). groundPoundDive() in combat.ts
// moves the hero on the same fractions of the 2100 ms effect.
const poundImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/ground_pound.png`);
export const POUND = { raise: 0.08, leap: 0.2, gone: 0.32, dive: 0.42, impact: 0.5, back: 0.62, home: 0.76 };
// User: frames 0-1 = dust at the TAKE-OFF spot (while the hero leaves), frames 2-6 = rocks at the LANDING spot.
const POUND_F: [number, number, number][] = [[0, 0.2, 0.27], [1, 0.27, 0.34], [2, 0.5, 0.58], [3, 0.58, 0.74], [4, 0.74, 0.82], [5, 0.82, 0.9], [6, 0.9, 1]];
let poundLandX = 0; // screen x (CSS px) where the dive lands, set by groundPoundDive() in combat.ts
export function setPoundLanding(screenX: number): void { poundLandX = screenX; setLandingX(screenX); }
function groundPound(p: number): boolean {
  if (!poundImg.complete || !poundImg.naturalWidth) return false;
  const hero = document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null;
  const front = hdLayer('stageFrontFxCanvas');
  if (!hero || !front) return false;
  const lr = rectOf(front.canvas), hr = rectOf(hero);
  const k = front.canvas.width / lr.width;
  const hp = Math.max(1, Math.round((hr.width / 32) * k));
  const half = Math.max(1, Math.round(hp / 2));
  const hb = bodyBox('bPlayerCanvas', front.canvas), bb = bodyBox('bBossCanvas', front.canvas);
  if (!hb || !bb) return false;
  const gy = Math.round(Math.max(hb.bottom, bb.bottom));
  hdDirty = true;
  let f = -1;
  for (const [fr, t0, t1] of POUND_F) if (p >= t0 && p < t1) f = fr;
  if (f < 0) return true;                                    // nothing while the hero is in the sky
  if (f === 6 && Math.floor(p * 60) % 2 === 0) return true;
  const w = 96 * half, h = 72 * half;
  const landX = poundLandX ? (poundLandX - lr.left) * k : bb.cx;
  const cxF = f <= 1 ? hb.cx : landX;
  const x0 = Math.min(Math.round(cxF - 48 * half), front.canvas.width - w);   // keep the burst on screen
  front.drawImage(poundImg, f * 96, 0, 96, 72, x0, gy - h + half, w, h);
  return true;
}

import { ultLevel } from '../data/skills';

// Ice ball (user art, 4 x 32px: swirl charge, ball, flying ball with trail, shatter).
// Timeline (spawned at the wind-up): charge 0-0.36 at the staff tip, flight 0.36-0.53, shatter after.
const boltImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/ice_bolt.png`);
export const ICE_BOLT_HIT = 0.53;
function iceBolt(cx: CanvasRenderingContext2D, p: number): void {
  if (!boltImg.complete || !boltImg.naturalWidth) return;
  const hb = bodyBox('bPlayerCanvas', cx.canvas);
  const bb = bodyBox('bBossCanvas', cx.canvas);
  const sx = hb ? hb.cx + hb.w * 0.5 + 6 : HERO_X + 26, sy = hb ? hb.top + hb.h * 0.46 : CENTER_Y - 6; // just ahead of the staff tip
  const ex = bb ? bb.cx : BOSS_X, ey = bb ? bb.cy : CENTER_Y;
  const draw = (f: number, x: number, y: number, ax: number, ay: number, scale: number): void => {
    cx.drawImage(boltImg, f * 32, 0, 32, 32, Math.round(x - ax * scale), Math.round(y - ay * scale), 32 * scale, 32 * scale);
  };
  if (p < 0.36) {               // swirl gathers, then the ball snaps into shape
    draw(p < 0.22 ? 0 : 1, sx, sy, 16, 16, 1);
  } else if (p < ICE_BOLT_HIT) { // flight: ease-in (accelerates into the target)
    const k = (p - 0.36) / (ICE_BOLT_HIT - 0.36);
    const e = k * k;
    const x = sx + (ex - sx) * e, y = sy + (ey - sy) * e - Math.sin(k * Math.PI) * 6;
    draw(2, x, y, 21.5, 16.5, 1);
  } else {                      // impact: shatter frame, a little bigger, blinks out
    const k = (p - ICE_BOLT_HIT) / (1 - ICE_BOLT_HIT);
    if (k > 0.7 && Math.floor(k * 20) % 2 === 0) return;
    draw(3, ex, ey, 22, 16, 2);
  }
}
// Star bolt (user art, 8 x 64x54 on a 64 grid = HALF a hero pixel per sheet pixel; crit = a whole hero pixel):
// the Cleric's normal attack. Spawned at the wind-up like the ice ball: sparkles gather just ahead of her staff,
// cluster, spin into a star orb (0 -> 0.3), the orb flies with its sparkle tail (ease-in, slight arc) and bursts
// on the enemy at STAR_BOLT_HIT, then a ring of light orbs, a ring of stars and gold dust centred on the body.
const starImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/star_bolt.png`);
export const STAR_BOLT_HIT = 0.45;
const STAR_T = [0, 0.1, 0.2, 0.3, STAR_BOLT_HIT, 0.57, 0.71, 0.85, 1];
function starBolt(p: number, big: boolean): boolean {
  if (!starImg.complete || !starImg.naturalWidth) return false;
  if (p < 0 || p >= 1) return true;
  const hero = document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null;
  const front = hdLayer('stageFrontFxCanvas');
  if (!hero || !front) return false;
  const lr = rectOf(front.canvas), hr = rectOf(hero);
  const hp = Math.max(1, Math.round((hr.width / 32) * (front.canvas.width / lr.width)));
  const u = big ? hp : Math.max(1, Math.round(hp / 2));
  const hb = bodyBox('bPlayerCanvas', front.canvas), bb = bodyBox('bBossCanvas', front.canvas);
  if (!hb || !bb) return false;
  let f = 0;
  for (let i = 0; i < 8; i++) if (p >= STAR_T[i]) f = i;
  if (f === 7 && Math.floor(p * 50) % 2 === 0) return true;
  const sx = hb.cx + hb.w * 0.5 + 2 * hp, sy = hb.top + hb.h * 0.46;   // just ahead of the staff
  const ex = bb.cx, ey = bb.cy;
  const draw = (ax: number, ay: number, x: number, y: number): void => {
    front.drawImage(starImg, f * 64, 0, 64, 54, Math.round(x - ax * u), Math.round(y - ay * u), 64 * u, 54 * u);
  };
  hdDirty = true;
  if (f < 3) draw(32, 26.5, sx, sy);
  else if (f === 3) {                                             // flight: ease-in toward the body, small arc
    const k = (p - STAR_T[3]) / (STAR_BOLT_HIT - STAR_T[3]), e = k * k;
    draw(47, 26.5, sx + (ex - bb.w * 0.15 - sx) * e, sy + (ey - sy) * e - Math.sin(k * Math.PI) * 4 * hp);
  } else if (f === 4) draw(47, 27, ex - bb.w * 0.15, ey);         // burst at the contact point
  else draw(32, 26, ex, ey);                                       // rings + dust centred on the body
  return true;
}
import { particlesFor } from './particleRecipes';
import { clearParticles, setLandingX } from './pixelParticles';
import { groundDust, healCrosses, hitStar, iceShards, implode, lightColumn, shieldDome, sparks } from './simpleFx';

let activeEffects: ActiveVfx[] = [];
let rafId = 0;

function getStageCtx(): CanvasRenderingContext2D | null {
  const cv = document.getElementById('stageVfxCanvas') as HTMLCanvasElement | null;
  if (!cv) return null;
  const cx = cv.getContext('2d');
  if (cx) cx.imageSmoothingEnabled = false;
  return cx;
}

export function warmUpStageVfx(): void {
  const cx = getStageCtx();
  if (!cx) return;
  // Draw every effect sheet once (invisible) so the GPU texture upload happens behind the
  // loading screen instead of on the frame where the effect first appears.
  cx.save();
  cx.globalAlpha = 0.01;
  for (const p of battleSheetPaths()) {
    const im = sharedImage(p);
    if (im.complete && im.naturalWidth) cx.drawImage(im, 0, 0, 1, 1);
  }
  const hero = document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null;
  if (hero && hero.width) cx.drawImage(hero, 0, 0, 1, 1);
  cx.restore();
  cx.clearRect(0, 0, W, H);
}

export function clearStageVfx(): void {
  clearSpriteFx();
  clearParticles();
  activeEffects = [];
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  const cx = getStageCtx();
  if (cx) cx.clearRect(0, 0, W, H);
  hdDirty = true;
  clearHdLayers();
}

export function spawnCombatVfx(
  target: 'hero' | 'boss',
  type: CombatVfxType,
  durationMs = 520,
  skillLevel = 1
): void {
  if (target === 'boss') { // the Reaper and the Archer strike with their own art
    if (type === 'slash' && save.classId === 'scythe') type = 'reap_hit';
    if (type === 'pierce' && save.classId === 'archer') type = 'arrow_hit';
  }
  particlesFor(target, type, Math.max(240, durationMs));
  if (spawnSpriteFx(target, type)) return;
  activeEffects.push({
    skillLevel,
    target,
    type,
    t0: performance.now(),
    dur: Math.max(240, durationMs)
  });
  if (!rafId) {
    rafId = requestAnimationFrame(tickVfx);
  }
}

function tickVfx(now: number): void {
  const cx = getStageCtx();
  if (!cx) {
    activeEffects = [];
    rafId = 0;
    return;
  }
  cx.clearRect(0, 0, W, H);
  clearHdLayers();
  cx.imageSmoothingEnabled = false;
  {
    const hb = bodyBox('bPlayerCanvas', cx.canvas);
    const bb = bodyBox('bBossCanvas', cx.canvas);
    if (hb) HERO_X = Math.round(hb.cx);
    if (bb) { BOSS_X = Math.round(bb.cx); CENTER_Y = Math.round(bb.cy); }
    if (hb || bb) GROUND_Y = Math.round(Math.max(hb ? hb.bottom : 0, bb ? bb.bottom : 0)) - 1;
  }

  const next: ActiveVfx[] = [];
  for (const fx of activeEffects) {
    const p = (now - fx.t0) / fx.dur;
    if (p >= 1) continue;
    next.push(fx);
    const clampedP = Math.max(0, Math.min(1, p));
    // anchor on the fighter's BODY (its opaque pixels), not the middle of its image frame
    const body = bodyBox(fx.target === 'hero' ? 'bPlayerCanvas' : 'bBossCanvas', cx.canvas);
    const tx = body ? Math.round(body.cx) : fx.target === 'hero' ? HERO_X : BOSS_X;
    const ty = body ? Math.round(body.cy) : CENTER_Y;

    cx.save();
    switch (fx.type) {
      case 'frost_skill':
        if (drawFrostUlt(clampedP, fxStage())) break;
        drawFrostWaveUltimate(cx, clampedP);
        rayBurst(cx, { x: BOSS_X, y: CENTER_Y, rays: 10, len: 30, width: 5, pal: PAL.ice, seed: 201 }, (clampedP - 0.5) / 0.4);
        break;
      case 'cleric_skill':
        if (!warmMilk(clampedP)) drawClericWingsHealUltimate(cx, clampedP);
        break;
      case 'striker_skill':
        if (!drawStrikerUlt(clampedP, fxStage())) drawStrikerFlurryUltimate(cx, clampedP);
        break;
      case 'vanguard_skill':
        if (!groundPound(clampedP)) drawVanguardHammerUltimate(cx, clampedP);
        break;
      case 'staff_crystal': // hero casting: crystal on the staff tip (follows the cast frames)
        staffCrystal(cx, now);
        break;
      case 'glacier_armor': // Glacier Armor blocks a hit: twin ice spikes rise around the hero's feet
        glacierSpikes(cx, body, tx, clampedP);
        break;
      case 'skill_blizzard': // user's blizzard: cloud over the head, 4 hail drops, splash on the feet line
        if (blizzard(cx, body, tx, clampedP)) break;
        for (let k = 0; k < 4; k++) {
          const t0 = 0.08 + k * 0.19;
          for (let j = 0; j < 4; j++) {
            const lp = (clampedP - t0 - j * 0.025) / 0.16;
            if (lp <= 0 || lp >= 1.4) continue;
            const ox = (j - 1.5) * 9 + (k % 2 ? 4 : -4), oy = (j % 2) * 6 - 3;
            streak(cx, { x0: tx + ox - 46, y0: ty + oy - 58, x1: tx + ox, y1: ty + oy, width: 4, pal: PAL.ice }, Math.min(1, lp));
          }
          rayBurst(cx, { x: tx, y: ty, rays: 7, len: 16, width: 3, pal: PAL.ice, seed: 300 + k }, (clampedP - t0 - 0.1) / 0.2);
        }
        motes(cx, tx, GROUND_Y - 4, clampedP, PAL.ice, 12, 30, 311);
        break;
      case 'star_bolt': case 'star_bolt_big': // Cleric normal attack: user's star orb
        if (!starBolt(clampedP, fx.type === 'star_bolt_big')) rayBurst(cx, { x: tx, y: ty, rays: 8, len: 18, width: 4, pal: PAL.gold, delay: 0.4, seed: 72 }, clampedP);
        break;
      case 'ice_bolt': // Ice Mage normal attack: user's ice ball — charge at the staff, fly, shatter on the body
        iceBolt(cx, clampedP);
        break;
      case 'skill_reap': case 'skill_execute': case 'skill_chain': case 'skill_snare': case 'skill_pierce':
      case 'skill_volley': case 'skill_barrage': case 'reap_hit': case 'arrow_hit':
        if (!drawClassFx(fx.type, clampedP, fxStage())) rayBurst(cx, { x: tx, y: ty, rays: 10, len: 24, width: 4, pal: PAL.ice, delay: 0.3, seed: 183 }, clampedP);
        break;
      case 'slash': // one clean crescent cut down-right across the target
        crescent(cx, { x: tx - 2, y: ty + 8, r: 30, a0: -2.5, a1: -0.2, tilt: -0.6, squash: 0.5, width: 16, pal: PAL.gold, sparks: 7, seed: 2 }, clampedP);
        rayBurst(cx, { x: tx + 2, y: ty, rays: 6, len: 16, width: 3, pal: PAL.gold, delay: 0.28, seed: 4 }, clampedP);
        break;
      case 'boss_hit': // three claw rakes, staggered
        if (fx.target === 'hero' && drawClassFx('boss_hit', clampedP, fxStage())) break;
        for (let k = 0; k < 3; k++) {
          crescent(cx, { x: tx + 10 + k * 7, y: ty - 6 + k * 3, r: 22, a0: -2.5, a1: 0.2, tilt: 0.95, squash: 0.42, width: 8, pal: PAL.blood, sparks: 3, seed: 7 + k }, (clampedP - k * 0.07) / 0.86);
        }
        break;
      case 'pierce': // spear of light thrusts in, star bursts at the tip
        streak(cx, { x0: tx - 58, y0: ty + 2, x1: tx + 4, y1: ty - 1, width: 7, pal: PAL.gold }, clampedP);
        rayBurst(cx, { x: tx + 2, y: ty - 1, rays: 8, len: 18, width: 3, pal: PAL.gold, delay: 0.22, seed: 5 }, clampedP);
        break;
      case 'smash': // heavy hit: tapered impact star + dust on the floor
        rayBurst(cx, { x: tx, y: ty, rays: 10, len: 26, width: 5, pal: PAL.fire, seed: 3 }, clampedP);
        groundDust(cx, tx, GROUND_Y, clampedP, '#b8a088', 36);
        break;
      case 'magic':
        rayImplode(cx, { x: tx, y: ty, rays: 6, len: 22, width: 3, pal: PAL.violet, seed: 71 }, clampedP / 0.45);
        rayBurst(cx, { x: tx, y: ty, rays: 8, len: 18, width: 4, pal: PAL.violet, delay: 0.4, seed: 72 }, clampedP);
        break;
      case 'heal':
        healCrosses(cx, tx, ty, clampedP);
        motes(cx, tx, GROUND_Y - 4, clampedP, PAL.green, 10, 14, 81);
        break;
      case 'shield':
        if (!wardRing(cx, body, clampedP)) domeArcs(cx, tx, GROUND_Y, clampedP, PAL.ice, 22, 6);
        break;
      case 'skill_slash': // fiery X: two crescents crossing, then a burst
        crescent(cx, { x: tx - 2, y: ty + 8, r: 32, a0: -2.5, a1: -0.2, tilt: -0.6, squash: 0.5, width: 16, pal: PAL.fire, sparks: 8, seed: 11 }, clampedP / 0.8);
        crescent(cx, { x: tx + 2, y: ty + 8, r: 32, a0: -0.64, a1: -2.94, tilt: 0.6, squash: 0.5, width: 16, pal: PAL.fire, sparks: 8, seed: 12 }, (clampedP - 0.16) / 0.8);
        rayBurst(cx, { x: tx, y: ty - 2, rays: 10, len: 24, width: 4, pal: PAL.fire, delay: 0.32, seed: 13 }, clampedP);
        break;
      case 'skill_ice': // user-drawn ice spikes burst out under the target
        iceSpike(cx, tx - 20, GROUND_Y + 2, (clampedP - 0.1) / 0.85, 1);
        iceSpike(cx, tx + 22, GROUND_Y + 2, (clampedP - 0.16) / 0.84, 1);
        iceSpike(cx, tx, GROUND_Y + 2, clampedP / 0.9, 2);
        motes(cx, tx, GROUND_Y - 6, (clampedP - 0.2) / 0.8, PAL.ice, 8, 18, 93);
        break;
      case 'skill_holy':
        pillar(cx, tx, GROUND_Y, clampedP, PAL.holy, 12, 101);
        healCrosses(cx, tx, ty, Math.max(0, clampedP - 0.25) / 0.75, '#f2cf72', 5);
        break;
      case 'skill_shieldslam':
        if (!shieldSlam(cx, clampedP)) rayBurst(cx, { x: tx, y: ty, rays: 10, len: 24, width: 4, pal: PAL.ice, delay: 0.3, seed: 171 }, clampedP);
        break;
      case 'skill_battlerest':
        if (battleRest(clampedP)) break;
        pillar(cx, tx, GROUND_Y, clampedP, PAL.holy, 12, 101);
        break;
      case 'skill_holylight':
        if (holyLight(clampedP)) break;
        pillar(cx, tx, GROUND_Y, clampedP, PAL.holy, 12, 101);
        healCrosses(cx, tx, ty, Math.max(0, clampedP - 0.25) / 0.75, '#f2cf72', 5);
        break;
      case 'skill_smite':
        if (smite(clampedP, 0, SMITE_SHEET, fx.skillLevel)) break;
        pillar(cx, tx, GROUND_Y, clampedP, PAL.holy, 12, 101);
        break;
      case 'skill_judgement': {
        const ms = clampedP * JUDGE_MS;
        let ok = true;
        [-0.6, 0.3, 0].forEach((sh, i) => { ok = smite((ms - i * JUDGE_GAP) / SMITE_MS, sh, JUDGE_SHEET) && ok; });
        if (!ok) pillar(cx, tx, GROUND_Y, clampedP, PAL.holy, 12, 101);
        break;
      }
      case 'skill_earthsplit':
        if (earthSplit(clampedP)) break;
        groundDust(cx, tx, GROUND_Y, clampedP, '#b8a088', 52);
        break;
      case 'skill_quake':
        groundDust(cx, tx, GROUND_Y, clampedP, '#b8a088', 52);
        rayBurst(cx, { x: tx, y: GROUND_Y - 8, rays: 7, len: 22, width: 4, pal: PAL.gold, tilt: -Math.PI / 2, seed: 111 }, clampedP);
        break;
      case 'skill_haste':
        drawSkillHaste(cx, tx, ty, clampedP);
        break;
      case 'skill_flurry': { // gold X slashes land on the body, peak flash held, sparks scatter
        const f = step4(clampedP, 0.1, 0.22, 0.62);
        if (!frame64(cx, flurryImg, f, tx, ty, fitScale(body, 1.05), f === 3 ? (1 - clampedP) / 0.38 : 1))
          crescent(cx, { x: tx, y: ty + 8, r: 32, a0: -2.5, a1: -0.2, tilt: -0.6, squash: 0.5, width: 16, pal: PAL.gold, sparks: 8, seed: 11 }, clampedP / 0.8);
        break;
      }
      case 'skill_wind': { // wind vortex wraps the hero's body
        const f = step4(clampedP, 0.12, 0.26, 0.74);
        if (!frame64(cx, windImg, f, tx, ty, fitScale(body, 1.0), f === 3 ? (1 - clampedP) / 0.26 : f === 2 ? 0.82 : 1)) // peak a bit see-through so the face stays visible
          domeArcs(cx, tx, GROUND_Y, clampedP, PAL.ice, 25, 7);
        break;
      }
      case 'skill_adrenaline': { // red flame bursts up from the feet line
        const f = step4(clampedP, 0.1, 0.24, 0.66);
        if (!frame64(cx, adrenImg, f, tx, GROUND_Y + 4, fitScale(body, 1.0), f === 3 ? (1 - clampedP) / 0.34 : 1, true))
          drawSkillHaste(cx, tx, ty, clampedP);
        break;
      }
      case 'skill_bulwark':
        if (!bulwark(clampedP) && !wardRing(cx, body, clampedP)) domeArcs(cx, tx, GROUND_Y, clampedP, PAL.ice, 25, 7);
        break;
      case 'skill_ward':
        if (!wardRing(cx, body, clampedP)) domeArcs(cx, tx, GROUND_Y, clampedP, PAL.holy, 25, 7);
        break;
      case 'skill_freeze':
        if (drawClassFx('skill_freeze', clampedP, fxStage())) break;
        rayImplode(cx, { x: tx, y: ty, rays: 8, len: 30, width: 4, pal: PAL.ice, seed: 121 }, clampedP / 0.55);
        rayBurst(cx, { x: tx, y: ty, rays: 6, len: 20, width: 5, pal: PAL.ice, delay: 0.5, tilt: 0.4, seed: 122 }, clampedP);
        motes(cx, tx, ty + 10, clampedP, PAL.ice, 8, 14, 123);
        break;
      case 'skill_arrow':
        streak(cx, { x0: HERO_X + 10, y0: CENTER_Y - 4, x1: tx, y1: ty - 2, width: 5, pal: PAL.steel }, clampedP / 0.7);
        rayBurst(cx, { x: tx, y: ty - 2, rays: 8, len: 18, width: 3, pal: PAL.gold, delay: 0.3, seed: 131 }, clampedP);
        break;
      case 'skill_scythe':
        crescent(cx, { x: tx + 4, y: ty + 10, r: 34, a0: -0.3, a1: -2.9, tilt: 0.2, squash: 0.55, width: 15, pal: PAL.reaper, sparks: 8, seed: 141 }, clampedP / 0.8);
        break;
      case 'scythe_skill':
        if (drawClassFx('scythe_skill', clampedP, fxStage())) break;
        crescent(cx, { x: tx + 4, y: ty + 10, r: 36, a0: -0.3, a1: -2.9, tilt: 0.2, squash: 0.55, width: 17, pal: PAL.reaper, sparks: 10, seed: 151 }, clampedP / 0.4);
        crescent(cx, { x: tx - 4, y: ty + 6, r: 36, a0: -2.8, a1: -0.2, tilt: -0.4, squash: 0.5, width: 17, pal: PAL.reaper, sparks: 10, seed: 152 }, (clampedP - 0.22) / 0.4);
        rayImplode(cx, { x: tx, y: ty, rays: 10, len: 40, width: 4, pal: PAL.ice, seed: 153 }, (clampedP - 0.5) / 0.22);
        rayBurst(cx, { x: tx, y: ty, rays: 12, len: 34, width: 6, pal: PAL.ice, delay: 0.7, seed: 154 }, clampedP);
        motes(cx, tx, GROUND_Y - 4, (clampedP - 0.6) / 0.4, PAL.ice, 12, 22, 155);
        break;
      case 'archer_skill':
        if (drawArcherUlt(clampedP, fxStage())) break;
        for (let k = 0; k < 7; k++) { // arrows rain diagonally from the sky, each lands with a small burst
          const t0 = k * 0.07;
          const lx = tx - 18 + ((k * 13) % 36);
          const ly = ty - 6 + ((k * 7) % 14);
          streak(cx, { x0: lx - 34, y0: -6, x1: lx, y1: ly, width: 4, pal: PAL.steel }, (clampedP - t0) / 0.22);
          rayBurst(cx, { x: lx, y: ly, rays: 6, len: 12, width: 3, pal: PAL.gold, seed: 160 + k }, (clampedP - t0 - 0.1) / 0.3);
        }
        streak(cx, { x0: HERO_X + 10, y0: CENTER_Y - 4, x1: tx, y1: ty - 2, width: 8, pal: PAL.gold }, (clampedP - 0.55) / 0.3);
        rayBurst(cx, { x: tx, y: ty - 2, rays: 12, len: 32, width: 6, pal: PAL.fire, seed: 170 }, (clampedP - 0.68) / 0.32);
        break;
    }
    cx.restore();
  }

  activeEffects = next;
  if (activeEffects.length > 0) {
    rafId = requestAnimationFrame(tickVfx);
  } else {
    rafId = 0;
    cx.clearRect(0, 0, W, H);
    clearHdLayers();
  }
}

function px(cx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string): void {
  cx.fillStyle = col;
  cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/**
 * Draw a crisp jagged pixel-art ice crystal pillar erupting upward from (baseX, baseY).
 */
function drawIceCrystalPillar(
  cx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  maxH: number,
  halfW: number,
  grow: number
): void {
  if (grow <= 0.02) return;
  const h = Math.max(4, Math.round(maxH * grow));
  const topY = baseY - h;

  // Stepped pixel pyramid/crystal silhouette
  for (let row = 0; row < h; row += 2) {
    const frac = row / Math.max(1, h); // 0 = tip, 1 = base
    const w = Math.max(2, Math.round((frac < 0.35 ? frac / 0.35 : 1 - (frac - 0.35) * 0.25) * halfW * 2));
    const x0 = Math.round(baseX - w / 2);
    const y0 = topY + row;
    // darker left facet instead of an outline (user rule: no outlines on VFX)
    px(cx, x0, y0, Math.max(1, Math.floor(w * 0.3)), 2, '#3f8fd0');
    // Main glacier cyan body
    px(cx, x0 + Math.max(1, Math.floor(w * 0.3)), y0, w - Math.max(1, Math.floor(w * 0.3)), 2, '#73ccf5');
    // Bright right facet
    if (w >= 4) {
      px(cx, x0 + Math.floor(w * 0.45), y0, Math.ceil(w * 0.55), 2, '#b9eeff');
    }
    // Crisp white specular highlight along leading edge
    px(cx, x0 + 1, y0, Math.max(1, Math.floor(w * 0.22)), 2, '#f4fcff');
  }
  // Sharp crystal tip pixel
  px(cx, baseX - 1, topY - 2, 2, 2, '#ffffff');
}

/**
 * FROST MAGE ULTIMATE — Sweeping wave of jagged pixel-art ice crystal pillars
 * erupting from the ground across the arena to impale & freeze the boss!
 */
function drawFrostWaveUltimate(cx: CanvasRenderingContext2D, p: number): void {
  const fade = p < 0.78 ? 1 : (1 - p) / 0.22;
  cx.globalAlpha = Math.max(0, fade);

  // Chilling ground frost wave streak
  const waveHeadX = HERO_X + 16 + Math.min(1, p * 1.65) * 145;
  px(cx, HERO_X + 12, GROUND_Y - 2, Math.max(4, waveHeadX - (HERO_X + 12)), 4, 'rgba(147, 218, 250, 0.55)');
  px(cx, HERO_X + 16, GROUND_Y - 1, Math.max(2, waveHeadX - (HERO_X + 16)), 2, '#e6f9ff');

  // 7 user-drawn ice spikes erupting out of the ground from hero -> boss!
  const pillars = [
    { x: 82, h: 24, w: 6, delay: 0.0 },
    { x: 102, h: 34, w: 7, delay: 0.08 },
    { x: 124, h: 42, w: 8, delay: 0.16 },
    { x: 146, h: 52, w: 9, delay: 0.24 },
    { x: 168, h: 64, w: 11, delay: 0.32 },
    { x: 186, h: 74, w: 13, delay: 0.38 },
    { x: 204, h: 50, w: 9, delay: 0.44 }
  ];
  if (ultLevel('frost') >= 2) { // ULT LV.2: two extra spikes flank the boss
    pillars.push({ x: BOSS_X - 34, h: 40, w: 8, delay: 0.40 }, { x: BOSS_X + 30, h: 46, w: 8, delay: 0.47 });
  }

  for (const pil of pillars) {
    iceSpike(cx, pil.x, GROUND_Y + 2, (p - pil.delay) / 0.5, pil.h >= 60 ? 2 : 1);
  }

  // Crystalline frost burst & snowflakes around the boss on impact
  if (p > 0.36) {
    const bp = Math.min(1, (p - 0.36) / 0.64);
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + bp * 1.4;
      const dist = 10 + bp * 36;
      const sx = BOSS_X + Math.cos(ang) * dist;
      const sy = CENTER_Y - 4 + Math.sin(ang) * dist * 0.72;
      px(cx, sx, sy, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2, i % 2 === 0 ? '#ffffff' : '#93ddf9');
    }
    // Pixel snowflake star above boss
    const starY = 26 - Math.round(bp * 8);
    px(cx, BOSS_X - 1, starY - 7, 2, 14, '#e6f9ff');
    px(cx, BOSS_X - 7, starY - 1, 14, 2, '#e6f9ff');
    px(cx, BOSS_X - 4, starY - 4, 2, 2, '#73ccf5');
    px(cx, BOSS_X + 2, starY + 2, 2, 2, '#73ccf5');
    px(cx, BOSS_X + 2, starY - 4, 2, 2, '#73ccf5');
    px(cx, BOSS_X - 4, starY + 2, 2, 2, '#73ccf5');
  }
}

/**
 * Basic Frost / Magic Attack: mini rising ice spikes erupting under target!
 */
function drawPixelIceSpikes(cx: CanvasRenderingContext2D, tx: number, p: number): void {
  const fade = p < 0.72 ? 1 : (1 - p) / 0.28;
  cx.globalAlpha = Math.max(0, fade);
  const spikes = [
    { dx: -18, h: 30, w: 6, delay: 0.0 },
    { dx: 0, h: 46, w: 9, delay: 0.1 },
    { dx: 18, h: 34, w: 7, delay: 0.18 }
  ];
  for (const sp of spikes) {
    const lp = Math.min(1, Math.max(0, (p - sp.delay) / 0.28));
    drawIceCrystalPillar(cx, tx + sp.dx, GROUND_Y, sp.h, sp.w, Math.sin(lp * (Math.PI / 2)));
  }
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + p * 3.2;
    const dist = 8 + p * 22;
    px(cx, tx + Math.cos(ang) * dist, CENTER_Y + Math.sin(ang) * dist * 0.7, 2, 2, i % 2 === 0 ? '#ffffff' : '#85d5f7');
  }
}

/**
 * Draw a crisp pixel-art '+' healing cross
 */
function drawPixelPlus(cx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const r = Math.max(2, Math.round(size));
  // Dark emerald outline
  px(cx, x - 2, y - r - 1, 4, r * 2 + 2, '#2d6b47');
  px(cx, x - r - 1, y - 2, r * 2 + 2, 4, '#2d6b47');
  // Vivid emerald core
  px(cx, x - 1, y - r, 2, r * 2, '#6df0a2');
  px(cx, x - r, y - 1, r * 2, 2, '#6df0a2');
  // Bright highlight center
  px(cx, x - 1, y - 1, 2, 2, '#ecfff3');
}

/**
 * Draw luminous unfurling pixel-art angel wings behind/around (cx0, cy0)
 */
function drawPixelAngelWings(cx: CanvasRenderingContext2D, cx0: number, cy0: number, spread: number): void {
  if (spread <= 0.05) return;
  const maxSpan = Math.round(44 * spread);
  // 4 layered feather tiers on both left and right sides
  const tiers = [
    { dy: -16, len: 1.0, thick: 5, lift: 14 },
    { dy: -9, len: 0.88, thick: 5, lift: 9 },
    { dy: -2, len: 0.72, thick: 4, lift: 4 },
    { dy: 5, len: 0.52, thick: 3, lift: 1 }
  ];

  for (const side of [-1, 1] as const) {
    for (const tr of tiers) {
      const segs = Math.max(3, Math.round((maxSpan * tr.len) / 4));
      for (let i = 0; i < segs; i++) {
        const f = i / Math.max(1, segs - 1);
        const fx = cx0 + side * (10 + i * 4);
        const curveY = Math.sin(f * Math.PI * 0.85) * tr.lift;
        const fy = cy0 + tr.dy - curveY;
        const th = Math.max(2, Math.round(tr.thick * (1 - f * 0.45)));
        // Emerald/gold outline
        px(cx, fx - 1, fy - 1, 5, th + 2, '#4ba877');
        // Soft mint inner feathers
        px(cx, fx, fy, 4, th, f > 0.72 ? '#fff4be' : '#b8f7d0');
        // Pure white top highlight
        px(cx, fx, fy, 3, Math.max(1, Math.floor(th * 0.45)), '#ffffff');
      }
    }
  }
}

/**
 * CLERIC ULTIMATE — Rising emerald light beams from the ground + unfurling pixel angel wings
 * + glowing green '+' crosses & golden sparkles!
 */
function drawClericWingsHealUltimate(cx: CanvasRenderingContext2D, p: number): void {
  // heaven light on the hero, healing crosses rise; then judgement light strikes the boss
  pillar(cx, HERO_X, GROUND_Y, p / 0.7, PAL.holy, 14, 181);
  healCrosses(cx, HERO_X, CENTER_Y, (p - 0.15) / 0.6, '#3fc860', 8);
  pillar(cx, BOSS_X, GROUND_Y, (p - 0.4) / 0.55, PAL.holy, 10, 182);
  rayBurst(cx, { x: BOSS_X, y: CENTER_Y, rays: 10, len: 26, width: 5, pal: PAL.holy, seed: 183 }, (p - 0.55) / 0.45);
}

function drawPixelHealBeams(cx: CanvasRenderingContext2D, tx: number, p: number, withWings: boolean): void {
  const fade = p < 0.76 ? 1 : (1 - p) / 0.24;
  cx.globalAlpha = Math.max(0, fade);

  // 1) Radiant ground aura ring
  const ringW = Math.round(34 + Math.sin(p * Math.PI) * 16);
  px(cx, tx - ringW / 2, GROUND_Y - 2, ringW, 4, 'rgba(92, 224, 146, 0.55)');
  px(cx, tx - ringW / 2 + 4, GROUND_Y - 1, Math.max(4, ringW - 8), 2, '#e6fff0');

  // 2) Rising emerald & golden pixel light streaks shooting up from the ground!
  const beamOffsets = withWings
    ? [-24, -14, -6, 0, 7, 15, 24]
    : [-16, -7, 0, 8, 16];
  for (let i = 0; i < beamOffsets.length; i++) {
    const bx = tx + beamOffsets[i];
    const phase = (p * 1.4 + i * 0.14) % 1;
    const bh = Math.round((withWings ? 62 : 42) * Math.sin(Math.min(1, p * 1.5) * (Math.PI / 2)));
    const by = GROUND_Y - bh - Math.round(phase * 16);
    const col = i % 3 === 0 ? 'rgba(247, 230, 156, 0.72)' : 'rgba(109, 240, 162, 0.65)';
    px(cx, bx - 1, by, 3, bh, col);
    px(cx, bx, by + 2, 1, Math.max(4, bh - 4), '#f2fff7');
  }

  // 3) Unfurling pixel-art angel wings (Cleric Ultimate!)
  if (withWings) {
    const spread = Math.min(1, Math.sin(Math.min(1, p * 1.7) * (Math.PI / 2)));
    drawPixelAngelWings(cx, tx, CENTER_Y - 4, spread);
  }

  // 4) Floating emerald-green pixel '+' crosses rising upward
  const crosses = withWings
    ? [
        { dx: -26, y0: 94, spd: 56, sz: 4 },
        { dx: -10, y0: 98, spd: 68, sz: 5 },
        { dx: 12, y0: 96, spd: 62, sz: 5 },
        { dx: 28, y0: 90, spd: 52, sz: 4 },
        { dx: 0, y0: 82, spd: 58, sz: 6 }
      ]
    : [
        { dx: -16, y0: 92, spd: 44, sz: 4 },
        { dx: 0, y0: 96, spd: 52, sz: 5 },
        { dx: 16, y0: 90, spd: 46, sz: 4 }
      ];

  for (const cr of crosses) {
    drawPixelPlus(cx, tx + cr.dx, cr.y0 - p * cr.spd, cr.sz);
  }
}

/**
 * STRIKER ULTIMATE — High-speed crimson-gold dash streaks + triple katana X-slash flurry on boss!
 */
function drawStrikerFlurryUltimate(cx: CanvasRenderingContext2D, p: number): void {
  // dash: three spears of light race from the hero to the boss
  for (let k = 0; k < 3; k++) {
    streak(cx, { x0: HERO_X + 8, y0: CENTER_Y - 10 + k * 10, x1: BOSS_X - 6, y1: CENTER_Y - 8 + k * 8, width: 5 - k, pal: k === 1 ? PAL.fire : PAL.gold }, (p - k * 0.04) / 0.3);
  }
  // flurry: four crescents at different angles, each drawing then wiping
  const cuts = [
    { t: 0.18, tilt: -0.5, a0: -2.7, a1: 0.45, dx: -6 },
    { t: 0.3, tilt: 0.55, a0: -0.45, a1: -3.6, dx: 6 },
    { t: 0.42, tilt: -1.2, a0: -2.6, a1: 0.4, dx: 0 },
    { t: 0.54, tilt: 0.1, a0: -2.9, a1: 0.2, dx: 0 }
  ];
  cuts.forEach((k, i) => crescent(cx, { x: BOSS_X + k.dx, y: CENTER_Y - 4, r: 28 + i * 2, a0: k.a0, a1: k.a1, tilt: k.tilt, squash: 0.5, width: 9 + i, pal: i % 2 ? PAL.fire : PAL.gold, sparks: 6, seed: 20 + i }, (p - k.t) / 0.3));
  // finisher
  rayBurst(cx, { x: BOSS_X, y: CENTER_Y - 2, rays: 12, len: 34, width: 6, pal: PAL.fire, seed: 31, delay: 0.68 }, p);
}

function drawVanguardHammerUltimate(cx: CanvasRenderingContext2D, p: number): void {
  // guard up on the hero, then three heavy slams on the boss: star + sparks + dust that stays on the floor
  domeArcs(cx, HERO_X, GROUND_Y, Math.min(1, p / 0.55), PAL.gold, 22, 7);
  for (let k = 0; k < 3; k++) {
    const t0 = 0.3 + k * 0.18;
    if (p < t0) continue;
    const lp = Math.min(1, (p - t0) / 0.42);
    rayBurst(cx, { x: BOSS_X + (k - 1) * 6, y: CENTER_Y + 4, rays: 8 + k * 2, len: 22 + k * 6, width: 4 + k, pal: k === 2 ? PAL.fire : PAL.gold, seed: 190 + k }, lp);
    groundDust(cx, BOSS_X, GROUND_Y, lp, '#b8a088', 40 + k * 10, 13 + k);
  }
}

function drawPixelSlash(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number, reverse: boolean): void {
  const alpha = p < 0.7 ? 1 : (1 - p) / 0.3;
  cx.globalAlpha = Math.max(0, alpha);
  const outer = reverse ? '#9c3a56' : '#d6525e';
  const mid = reverse ? '#f08298' : '#f2cf72';
  const core = '#fffaf0';

  const steps = 18;
  const maxIdx = Math.min(steps, Math.floor(p * (steps + 6)));
  const minIdx = Math.max(0, Math.floor((p - 0.42) * (steps + 6)));
  for (let i = minIdx; i < maxIdx; i++) {
    const t = i / steps;
    const x = tx + (reverse ? 28 - t * 56 : -28 + t * 56);
    const curve = Math.sin(t * Math.PI) * 14;
    const y = ty - 24 + t * 48 - curve;
    const thick = Math.max(2, Math.round(Math.sin(t * Math.PI) * 6));
    px(cx, x - 1, y - 1, thick + 2, thick + 2, outer);
    px(cx, x, y, thick, thick, mid);
    px(cx, x, y, Math.max(1, thick - 2), 2, core);
  }
  for (let s = 0; s < 8; s++) {
    const ang = s * 0.8 + 0.25;
    const dist = 8 + p * 28;
    px(cx, tx + Math.cos(ang) * dist, ty + Math.sin(ang) * dist, 3, 3, s % 2 === 0 ? core : mid);
  }
}

function drawPixelPierce(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number): void {
  const alpha = p < 0.68 ? 1 : (1 - p) / 0.32;
  cx.globalAlpha = Math.max(0, alpha);
  const len = Math.round(16 + Math.min(1, p * 2.1) * 56);
  const x0 = Math.round(tx - 38 + p * 14);
  px(cx, x0, ty - 4, len, 9, '#ba954a');
  px(cx, x0 + 2, ty - 3, Math.max(4, len - 4), 7, '#f2cf72');
  px(cx, x0 + 4, ty - 1, Math.max(4, len - 8), 3, '#fffaf0');

  if (p > 0.22) {
    const r = Math.round((p - 0.22) * 26);
    const tipX = Math.min(tx + 34, x0 + len);
    px(cx, tipX - 1, ty - r, 3, r * 2 + 2, '#fffaf0');
    px(cx, tipX - r, ty - 1, r * 2 + 2, 3, '#fffaf0');
    px(cx, tipX - Math.round(r * 0.7), ty - Math.round(r * 0.7), 3, 3, '#f2cf72');
    px(cx, tipX + Math.round(r * 0.7), ty + Math.round(r * 0.7), 3, 3, '#f2cf72');
    px(cx, tipX + Math.round(r * 0.7), ty - Math.round(r * 0.7), 3, 3, '#f2cf72');
    px(cx, tipX - Math.round(r * 0.7), ty + Math.round(r * 0.7), 3, 3, '#f2cf72');
  }
}

function drawPixelSmash(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number): void {
  const alpha = p < 0.68 ? 1 : (1 - p) / 0.32;
  cx.globalAlpha = Math.max(0, alpha);
  const r = Math.round(6 + p * 32);
  for (let a = 0; a < 22; a++) {
    const ang = (a / 22) * Math.PI * 2;
    const rx = tx + Math.cos(ang) * r;
    const ry = ty + 4 + Math.sin(ang) * (r * 0.68);
    px(cx, rx - 1, ry - 1, 4, 4, a % 2 === 0 ? '#f2cf72' : '#d68954');
  }
  if (p < 0.45) {
    const s = Math.round((1 - p / 0.45) * 16);
    px(cx, tx - s, ty - s + 4, s * 2, s * 2, '#fff9e6');
  }
  for (let i = 0; i < 8; i++) {
    const dx = (i - 3.5) * 9;
    const bx = tx + dx * p * 1.45;
    const by = ty + 8 - Math.sin(p * Math.PI) * (18 + (i % 3) * 8) + p * 14;
    px(cx, bx, by, 4, 4, i % 2 === 0 ? '#ba954a' : '#f2cf72');
  }
}

function drawPixelShield(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number): void {
  const alpha = p < 0.74 ? 1 : (1 - p) / 0.26;
  cx.globalAlpha = Math.max(0, alpha);
  const r = Math.round(20 + Math.sin(p * Math.PI) * 8);
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2 + p * 1.2;
    const x = tx + Math.cos(ang) * r;
    const y = ty + Math.sin(ang) * r * 0.9;
    px(cx, x - 1, y - 1, 3, 3, i % 3 === 0 ? '#f2cf72' : '#85d5f7');
  }
  // Crystalline pixel kite-shield emblem
  px(cx, tx - 7, ty - 9, 14, 14, 'rgba(133, 213, 247, 0.45)');
  px(cx, tx - 5, ty - 7, 10, 10, '#f9f3e3');
  px(cx, tx - 3, ty + 3, 6, 3, '#f9f3e3');
  px(cx, tx - 1, ty + 6, 2, 2, '#f9f3e3');
}


// ───────────────────────── Auto-skill VFX (bigger and longer than normal hits) ─────────────────────────
function fadeOut(p: number, from = 0.7): number {
  return p < from ? 1 : Math.max(0, (1 - p) / (1 - from));
}

/** Flurry of five criss-crossing diagonal slashes with a bright impact flash. */
function drawSkillSlash(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number): void {
  cx.globalAlpha = fadeOut(p, 0.6);
  for (let i = 0; i < 5; i++) {
    const st = i * 0.11;
    const k = Math.max(0, Math.min(1, (p - st) / 0.28));
    if (k <= 0) continue;
    const len = Math.round(46 * k);
    const dir = i % 2 === 0 ? 1 : -1;
    const ox = tx + (i - 2) * 6;
    const oy = ty - 6 + (i % 3) * 5;
    for (let j = 0; j < len; j++) {
      const x = ox - dir * (len / 2) + dir * j;
      const y = oy - (len / 2) + j;
      px(cx, x, y, 3, 3, '#3d3347');
      px(cx, x, y, 2, 2, j % 4 === 0 ? '#fffbe6' : '#f6d96a');
    }
  }
  if (p > 0.2 && p < 0.55) {
    cx.globalAlpha = 0.5 * (1 - Math.abs(p - 0.37) / 0.18);
    px(cx, tx - 22, ty - 22, 44, 44, '#fffbe6');
  }
}

/** Ice lance: a big crystal lance crashes in, then shards burst outward. */
function drawSkillIce(cx: CanvasRenderingContext2D, tx: number, p: number): void {
  cx.globalAlpha = fadeOut(p, 0.72);
  const k = Math.min(1, p / 0.3);
  const lx = HERO_X + 14 + (tx - HERO_X - 14) * k;
  if (p < 0.34) {
    for (let i = 0; i < 28; i++) {
      px(cx, lx - 28 + i, CENTER_Y - 3 + (i < 20 ? 0 : -((i - 20) >> 1)), 1, 6, i > 22 ? '#ffffff' : i > 12 ? '#b9eeff' : '#73ccf5');
    }
  } else {
    drawIceCrystalPillar(cx, tx - 16, GROUND_Y, 52, 6, Math.min(1, (p - 0.3) / 0.25));
    drawIceCrystalPillar(cx, tx + 4, GROUND_Y, 66, 8, Math.min(1, (p - 0.34) / 0.25));
    drawIceCrystalPillar(cx, tx + 22, GROUND_Y, 44, 6, Math.min(1, (p - 0.38) / 0.25));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const d = 8 + (p - 0.3) * 60;
      px(cx, tx + Math.cos(a) * d, CENTER_Y + Math.sin(a) * d * 0.7, 2, 2, i % 2 ? '#ffffff' : '#9fe0ff');
    }
  }
}

/** Holy pillar of light with rising sparkles (used for both heals and smite). */
function drawSkillHoly(cx: CanvasRenderingContext2D, tx: number, p: number): void {
  cx.globalAlpha = fadeOut(p, 0.62);
  const w = Math.round(18 * Math.sin(Math.min(1, p / 0.25) * Math.PI / 2));
  px(cx, tx - w - 3, 0, (w + 3) * 2, GROUND_Y, 'rgba(255,244,190,0.28)');
  px(cx, tx - w, 0, w * 2, GROUND_Y, 'rgba(255,248,214,0.55)');
  px(cx, tx - (w >> 1), 0, w, GROUND_Y, '#fffbe8');
  px(cx, tx - w - 6, GROUND_Y - 3, (w + 6) * 2, 4, '#f6d96a');
  for (let i = 0; i < 10; i++) {
    const y = GROUND_Y - ((p * 90 + i * 17) % 100);
    const x = tx + Math.sin(i * 2.3 + p * 6) * 22;
    drawPixelPlus(cx, x, y, i % 3 === 0 ? 3 : 2);
  }
}

/** Ground-shaking slam: shock ring, dust and flying rocks. */
function drawSkillQuake(cx: CanvasRenderingContext2D, tx: number, p: number): void {
  cx.globalAlpha = fadeOut(p, 0.6);
  const r = Math.round(10 + p * 62);
  for (let x = -r; x <= r; x += 2) {
    const y = Math.round(Math.sqrt(Math.max(0, r * r - x * x)) * 0.22);
    px(cx, tx + x, GROUND_Y - y, 2, 2, x % 6 === 0 ? '#fffbe6' : '#e8c27a');
  }
  const hammerY = p < 0.2 ? 20 + p * 380 : GROUND_Y - 6;
  if (p < 0.36) {
    px(cx, tx - 5, hammerY - 36, 10, 36, '#6a4a38');
    px(cx, tx - 15, hammerY - 48, 30, 16, '#3d3347');
    px(cx, tx - 13, hammerY - 46, 26, 12, '#b8c4d0');
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI;
    const d = p * 56 + (i % 3) * 5;
    px(cx, tx + Math.cos(a) * d * 1.1, GROUND_Y - Math.sin(a) * d * 0.9 + p * p * 40, 3, 3, i % 2 ? '#8a7a6a' : '#c8b8a0');
  }
  if (p > 0.18 && p < 0.4) {
    cx.globalAlpha = 0.45;
    px(cx, 0, 0, W, H, '#fffbe6');
  }
}

/** Speed lines and afterimage streaks around the hero. */
function drawSkillHaste(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number): void {
  cx.globalAlpha = fadeOut(p, 0.5);
  for (let i = 0; i < 16; i++) {
    const y = ty - 26 + ((i * 11) % 52);
    const len = 14 + (i % 4) * 8;
    const x = tx - 40 + ((p * 160 + i * 23) % 100);
    px(cx, x, y, len, 1, i % 2 ? '#fffbe6' : '#f6a34a');
  }
  const r = Math.round(12 + p * 20);
  for (let a = 0; a < 24; a++) {
    const ang = (a / 24) * Math.PI * 2 + p * 5;
    px(cx, tx + Math.cos(ang) * r, ty + Math.sin(ang) * r * 0.8, 2, 2, '#f6d03a');
  }
}

/** Rotating shield rings that lock into a glowing dome. */
function drawSkillWard(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number): void {
  cx.globalAlpha = fadeOut(p, 0.6);
  for (let ring = 0; ring < 3; ring++) {
    const r = 16 + ring * 6 + Math.round(Math.sin(p * 6 + ring) * 2);
    for (let a = 0; a < 40; a++) {
      const ang = (a / 40) * Math.PI * 2 + p * (ring % 2 ? -4 : 4);
      if (a % 3 === 0) continue;
      px(cx, tx + Math.cos(ang) * r, ty + Math.sin(ang) * r * 0.9, 2, 2, ring === 1 ? '#ffffff' : '#7fc8f0');
    }
  }
  cx.globalAlpha = 0.18 * fadeOut(p, 0.6);
  px(cx, tx - 22, ty - 22, 44, 44, '#bfe6ff');
}

/** Frozen shell: snowflakes swirl and an ice block locks around the boss. */
function drawSkillFreeze(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number): void {
  cx.globalAlpha = fadeOut(p, 0.75);
  const k = Math.min(1, p / 0.35);
  const w = Math.round(26 * k);
  const h = Math.round(46 * k);
  px(cx, tx - w, ty - h + 10, w * 2, h * 2 - 10, 'rgba(160,220,255,0.35)');
  px(cx, tx - w, ty - h + 10, w * 2, 3, '#e6f9ff');
  px(cx, tx - w, ty + h - 3, w * 2, 3, '#4d7b9e');
  px(cx, tx - w, ty - h + 10, 3, h * 2 - 10, '#9fe0ff');
  px(cx, tx + w - 3, ty - h + 10, 3, h * 2 - 10, '#73ccf5');
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2 + p * 4;
    const rr = 30 + (i % 3) * 8 - p * 14;
    px(cx, tx + Math.cos(ang) * rr, ty + Math.sin(ang) * rr * 0.8, 2, 2, '#ffffff');
  }
}


/** Arrow volley: 3 arrows streak from the hero and thud into the target. */
function drawArrow(cx: CanvasRenderingContext2D, x: number, y: number, len: number): void {
  for (let i = 0; i < len; i++) px(cx, x - i, y, 1, 1, i < 2 ? '#f5e4b3' : '#7a5a3a');
  px(cx, x - len, y - 1, 2, 3, '#cf4b4b');
  px(cx, x + 1, y - 1, 1, 3, '#dfe7ee');
  px(cx, x + 2, y, 1, 1, '#ffffff');
}

function drawSkillArrow(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number): void {
  cx.globalAlpha = fadeOut(p, 0.7);
  for (let i = 0; i < 3; i++) {
    const st = i * 0.1;
    const k = Math.max(0, Math.min(1, (p - st) / 0.3));
    if (k <= 0) continue;
    const y = ty - 8 + i * 8;
    const x = HERO_X + 16 + (tx - HERO_X - 16) * k;
    drawArrow(cx, x, y, 16);
    if (k >= 1) {
      const b = Math.min(1, (p - st - 0.3) / 0.25);
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * Math.PI * 2;
        px(cx, tx + Math.cos(a) * b * 10, y + Math.sin(a) * b * 7, 2, 2, j % 2 ? '#fffbe6' : '#7ed18f');
      }
    }
  }
}

/** Ultimate: a sky full of arrows hammers the boss, then a green burst. */
function drawArcherRainUltimate(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number): void {
  cx.globalAlpha = fadeOut(p, 0.8);
  px(cx, 0, 0, 240, 120, '#0b2a18');
  cx.globalAlpha = fadeOut(p, 0.8) * 0.35;
  px(cx, 0, 0, 240, 120, '#0b2a18');
  cx.globalAlpha = fadeOut(p, 0.8);
  for (let i = 0; i < 26; i++) {
    const st = (i * 0.027) % 0.6;
    const k = (p - st) / 0.22;
    if (k <= 0 || k > 1.6) continue;
    const x = tx - 54 + ((i * 37) % 108);
    const y = -10 + Math.min(1, k) * (ty + 6 - (i % 5) * 4 + 10);
    for (let j = 0; j < 14; j++) px(cx, x - j * 0.5, y - j * 1.2, 1, 1, j < 3 ? '#fffbe6' : '#7ed18f');
    px(cx, x - 1, y - 18, 3, 3, '#cf4b4b');
    if (k >= 1) {
      const b = Math.min(1, (k - 1) / 0.6);
      px(cx, x - 2 - b * 3, ty + 8 + (i % 4), 5 + b * 6, 1, '#b7f2c2');
    }
  }
  if (p > 0.5 && p < 0.85) {
    cx.globalAlpha = 0.5 * (1 - Math.abs(p - 0.67) / 0.18);
    px(cx, tx - 40, ty - 40, 80, 80, '#d8ffe0');
  }
}


/** Ice crescent: a glowing arc sweeps across the target, trailing frost sparkles. */
function drawScytheArc(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number, scale: number): void {
  cx.globalAlpha = fadeOut(p, 0.6);
  const sweep = Math.min(1, p / 0.45);
  const R = 30 * scale;
  const a0 = -2.4;
  const a1 = a0 + sweep * 2.6;
  for (let a = a0; a < a1; a += 0.04) {
    const t = (a - a0) / 2.6;
    const x = tx + Math.cos(a) * R;
    const y = ty - 4 + Math.sin(a) * R * 0.9;
    const w = Math.max(1, Math.round(1 + 4 * Math.sin(t * Math.PI)));
    px(cx, x, y, w + 1, w + 1, '#1d3a52');
    px(cx, x, y, w, w, t > 0.7 ? '#ffffff' : t > 0.35 ? '#c9f1ff' : '#73ccf5');
  }
  if (p > 0.3) {
    const b = Math.min(1, (p - 0.3) / 0.5);
    for (let i = 0; i < 12; i++) {
      const a = i * 0.9 + 0.3;
      px(cx, tx + Math.cos(a) * (8 + b * 26), ty + Math.sin(a) * (6 + b * 20), 2, 2, i % 2 ? '#ffffff' : '#9fe0ff');
    }
  }
}

/** Ultimate: a huge scythe sweep, then a frost shockwave across the whole stage. */
function drawScytheUltimate(cx: CanvasRenderingContext2D, tx: number, ty: number, p: number): void {
  cx.globalAlpha = fadeOut(p, 0.85) * 0.4;
  px(cx, 0, 0, 240, 120, '#0a2238');
  cx.globalAlpha = 1;
  drawScytheArc(cx, tx, ty, Math.min(1, p * 1.4), 2);
  if (p > 0.35) {
    const b = Math.min(1, (p - 0.35) / 0.5);
    cx.globalAlpha = fadeOut(p, 0.8);
    for (let x = 0; x < 240; x += 6) {
      const h = Math.round(4 + ((x * 13) % 22) * b);
      px(cx, x, GROUND_Y - h, 3, h, x % 12 ? '#9fe0ff' : '#ffffff');
    }
    px(cx, 0, GROUND_Y, 240, 2, '#d9f5ff');
  }
  if (p > 0.4 && p < 0.7) {
    cx.globalAlpha = 0.5 * (1 - Math.abs(p - 0.55) / 0.15);
    px(cx, tx - 50, ty - 50, 100, 100, '#e8fbff');
  }
}
