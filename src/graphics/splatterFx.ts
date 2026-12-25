import { bodyBox } from './bodyAnchor';
import { drawChibi, isChibi } from './chibiBoss';
import { SFX } from '../audio/sfx';
import type { StageDef } from '../data/itemsAndStages';
import { isAdultMode, save } from '../state/saveStore';
import { shoutFor } from '../data/shouts';
import { makeShout } from './shoutArt';
import { BREAK, openCutInRig, type CutInRig } from './layerRig';
import { getBossCutInAssetPath, getCutInAssetPath, getLoadedSprite, preloadSprite } from './assetLoader';
import { drawBoss24 } from './bossAndUnitRenderer';
import { drawHero24 } from './heroRenderer';
import { sleep } from './pixelPrimitives';

type SplatterZone = 'screen' | 'ui' | 'stage';

interface ViscousDrop {
  zone: SplatterZone;
  x: number;
  y: number;
  w: number;
  h: number;
  colDark: string;
  colMid: string;
  colHi: string;
  clingTime: number; // Brief pause before viscosity yields to gravity
  dripY: number;
  dripVy: number;
  maxDrip: number;
  viscosity: number; // Higher = thicker, slower ooze
  hold: number;      // Staggered hold time before fading
  fade: number;      // Staggered fade duration
  age: number;
  satellites: { ox: number; oy: number; s: number }[];
}

export interface CutInOptions {
  who?: 'hero' | 'boss';
  stageObj?: StageDef | null;
  abStage?: number;
  isSkill?: boolean;
  theme?: string;
  title?: string;
  sub?: string;
}

let overlayDrops: ViscousDrop[] = [];
let stageDrops: ViscousDrop[] = [];

const BLOOD_PALETTES: [string, string, string][] = [
  ['#5e121d', '#9c1f2e', '#d65663'],
  ['#4f0e17', '#871826', '#c74855'],
  ['#691622', '#ab2636', '#e06772']
];

function makeDrop(
  zone: SplatterZone,
  x: number,
  y: number,
  maxW: number,
  maxH: number,
  intensity: number
): ViscousDrop {
  const [colDark, colMid, colHi] = BLOOD_PALETTES[Math.floor(Math.random() * BLOOD_PALETTES.length)];
  const w = Math.max(2, Math.min(7, 2 + Math.floor(Math.random() * (2 + intensity))));
  const h = w + (Math.random() < 0.45 ? 1 : 0);

  // Staggered lifespans: center screen fades faster (2-3s) so it doesn't obstruct play;
  // UI edges & stage/characters linger longer (5-8s) and fade unevenly.
  const hold =
    zone === 'screen'
      ? 0.9 + Math.random() * 0.9
      : zone === 'ui'
        ? 2.6 + Math.random() * 1.8
        : 3.2 + Math.random() * 2.2;

  const fade =
    zone === 'screen'
      ? 0.8 + Math.random() * 0.7
      : 1.5 + Math.random() * 1.2;

  const satCount = w >= 4 ? 2 + Math.floor(Math.random() * 3) : Math.random() < 0.5 ? 1 : 0;
  const satellites = Array.from({ length: satCount }, () => ({
    ox: Math.round((Math.random() - 0.5) * (w * 2.8)),
    oy: Math.round((Math.random() - 0.5) * (h * 2.4)),
    s: Math.random() < 0.35 ? 2 : 1
  }));

  const isHeavy = w >= 3 && Math.random() < 0.72;
  return {
    zone,
    x: Math.max(1, Math.min(maxW - w - 1, x)),
    y: Math.max(1, Math.min(maxH - h - 1, y)),
    w,
    h,
    colDark,
    colMid,
    colHi,
    clingTime: 0.14 + Math.random() * 0.48,
    dripY: 0,
    dripVy: isHeavy ? 2.4 + Math.random() * 3.6 : 0,
    maxDrip: isHeavy ? 8 + Math.random() * (14 + intensity * 4) : 0,
    viscosity: 0.55 + Math.random() * 0.45,
    hold,
    fade,
    age: 0,
    satellites
  };
}

export const GORE_SPRITE_PATHS = [
  `${import.meta.env.BASE_URL}assets/gore/skull.png`,
  `${import.meta.env.BASE_URL}assets/gore/bone.png`,
  `${import.meta.env.BASE_URL}assets/gore/meat_1.png`,
  `${import.meta.env.BASE_URL}assets/gore/meat_2.png`,
  `${import.meta.env.BASE_URL}assets/gore/meat_3.png`
];

/**
 * Spawns viscous blood splatter on BOTH center screen (fades fast, 2-3s)
 * and surrounding UI borders/HUD (lingers 5-8s, fades staggered).
 * Disabled automatically when 18+ mode is off.
 */
export function spawnPixelSplatter(appX: number, appY: number, intensity = 2): void {
  if (!isAdultMode()) return;
  const splatC = document.getElementById('splatterCanvas') as HTMLCanvasElement | null;
  const appEl = document.getElementById('app');
  if (!splatC || !appEl) return;
  SFX.splat(intensity);

  const aw = appEl.offsetWidth || 380;
  const ah = appEl.offsetHeight || 680;
  const sx = (appX / aw) * splatC.width;
  const sy = (appY / ah) * splatC.height;
  const count = 6 + intensity * 4;

  for (let i = 0; i < count; i++) {
    // 55% cling to surrounding UI borders/HUD, 45% splash near center impact
    // Keep the puzzle board readable: blood clings to the UI edges; only a big hit (intensity 4) puts a few drops mid-screen.
    const toUiEdge = intensity < 4 || i % 10 < 8;
    if (toUiEdge) {
      const side = Math.floor(Math.random() * 4);
      const x =
        side === 0
          ? Math.random() * 20
          : side === 1
            ? splatC.width - 20 + Math.random() * 20
            : Math.random() * splatC.width;
      const y =
        side === 2
          ? Math.random() * 38
          : side === 3
            ? splatC.height - 36 + Math.random() * 36
            : Math.random() * splatC.height;
      overlayDrops.push(makeDrop('ui', x, y, splatC.width, splatC.height, intensity));
    } else {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * (16 + intensity * 14);
      overlayDrops.push(
        makeDrop('screen', sx + Math.cos(ang) * dist, sy + Math.sin(ang) * dist, splatC.width, splatC.height, intensity)
      );
    }
  }
  if (overlayDrops.length > 220) overlayDrops = overlayDrops.slice(-220);
}

/**
 * Spawns viscous blood splatter directly onto the Battle Stage, Hero, and/or Boss sprites!
 * Lingers 5-8s and oozes down with thick teardrop physics.
 */
/** The body the blood stuck to is gone (deathFx.ts). `x` = share of the stage from which drops are wiped. */
export function wipeStageSplatter(x: number): void {
  const w = (document.getElementById('stageSplatterCanvas') as HTMLCanvasElement | null)?.width ?? 0;
  stageDrops = stageDrops.filter(d => d.x < w * x);
}
export function spawnStageSplatter(target: 'hero' | 'boss' | 'both', intensity = 2): void {
  if (!isAdultMode()) return;
  const sc = document.getElementById('stageSplatterCanvas') as HTMLCanvasElement | null;
  if (!sc) return;

  const spots: { cx: number; cy: number }[] = [];
  if (target === 'hero' || target === 'both') spots.push(bodyBox('bPlayerCanvas', sc) ?? { cx: sc.width * 0.17, cy: sc.height * 0.72 });
  if (target === 'boss' || target === 'both') spots.push(bodyBox('bBossCanvas', sc) ?? { cx: sc.width * 0.83, cy: sc.height * 0.72 });

  const perSpot = 7 + intensity * 5;
  for (const sp of spots) {
    for (let i = 0; i < perSpot; i++) {
      const onFighter = i < perSpot * 0.68;
      const ang = Math.random() * Math.PI * 2;
      const dist = onFighter ? Math.random() * 24 : 18 + Math.random() * 44;
      const x = sp.cx + Math.cos(ang) * dist;
      const y = sp.cy + Math.sin(ang) * (dist * 0.75);
      stageDrops.push(makeDrop('stage', x, y, sc.width, sc.height, intensity));
    }
  }
  if (stageDrops.length > 160) stageDrops = stageDrops.slice(-160);
}

/**
 * Spawns pixel-art bones, skulls, and cartoon meat chunks from shattered blocks
 * that fly outward, spin, and zoom toward the camera as if bursting onto the screen!
 */
export function spawnGoreDebrisBurst(appX: number, appY: number, blockCount = 4): void {
  if (!isAdultMode()) return;
  const layer = document.getElementById('flyFxLayer');
  if (!layer) return;

  // Readability first: small clears throw no debris; big ones throw at most 3 pieces that fly away from the board.
  if (blockCount < 6) return;
  const isBig = blockCount >= 8;
  const count = isBig ? 3 : 2;

  for (let i = 0; i < count; i++) {
    const isHeroChunk = isBig && i === 0;
    const src = isHeroChunk
      ? GORE_SPRITE_PATHS[Math.random() < 0.5 ? 0 : 2]
      : GORE_SPRITE_PATHS[Math.floor(Math.random() * GORE_SPRITE_PATHS.length)];

    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.className = 'gore-debris-fly';
    const baseSize = isHeroChunk ? 36 : 26 + Math.floor(Math.random() * 8);
    img.style.width = `${baseSize}px`;
    img.style.height = `${baseSize}px`;
    img.style.left = `${Math.round(appX - baseSize / 2)}px`;
    img.style.top = `${Math.round(appY - baseSize / 2)}px`;
    layer.appendChild(img);

    // fan out upward/sideways (away from the board below), never toward the camera over the blocks
    const ang = -Math.PI / 2 + ((i / Math.max(1, count - 1)) - 0.5) * 2.4 + (Math.random() - 0.5) * 0.3;
    const dist = isHeroChunk ? 60 + Math.random() * 30 : 110 + Math.random() * 80;
    const dx = Math.cos(ang) * dist;
    const dy = Math.sin(ang) * dist - (isHeroChunk ? 12 : 20);
    const spin = (Math.random() < 0.5 ? -1 : 1) * (isHeroChunk ? 24 + Math.random() * 28 : 200 + Math.random() * 260);
    const endScale = isHeroChunk ? 1.5 : 1.1 + Math.random() * 0.3;
    const dur = 520 + Math.floor(Math.random() * 160);

    const anim = img.animate(
      [
        { transform: 'translate(0px, 0px) scale(0.32) rotate(0deg)', opacity: 0.95 },
        { transform: `translate(${Math.round(dx * 0.55)}px, ${Math.round(dy * 0.55)}px) scale(${(endScale * 0.78).toFixed(2)}) rotate(${Math.round(spin * 0.5)}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${Math.round(dx)}px, ${Math.round(dy)}px) scale(${endScale.toFixed(2)}) rotate(${Math.round(spin)}deg)`, opacity: 0 }
      ],
      { duration: dur, easing: 'cubic-bezier(0.18, 0.88, 0.32, 1)', fill: 'forwards' }
    );
    anim.onfinish = () => img.remove();
    window.setTimeout(() => img.remove(), dur + 100);
  }
}

function stepAndDrawLayer(
  canvasEl: HTMLCanvasElement | null,
  drops: ViscousDrop[],
  dt: number
): ViscousDrop[] {
  if (!canvasEl) return drops;
  const ctx = canvasEl.getContext('2d');
  if (!ctx) return drops;

  ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
  if (!drops.length) return drops;
  ctx.imageSmoothingEnabled = false;

  for (const d of drops) {
    d.age += dt;

    // Viscous gravity with initial cling pause & sticky deceleration
    if (d.age > d.clingTime && d.dripY < d.maxDrip && d.dripVy > 0.05) {
      const progress = d.dripY / Math.max(1, d.maxDrip);
      // Thick blood oozes fastest at first, then slows down as surface tension drags it
      const speed = d.dripVy * (1 - progress * 0.78) * (1.15 - d.viscosity * 0.45);
      d.dripY = Math.min(d.maxDrip, d.dripY + Math.max(0.25, speed) * dt);
    }

    const alpha =
      d.age < d.hold
        ? 0.92
        : Math.max(0, 0.92 * (1 - (d.age - d.hold) / d.fade));
    if (alpha <= 0.01) continue;

    ctx.globalAlpha = alpha;
    const rx = Math.round(d.x);
    const ry = Math.round(d.y);

    // 1) Coagulated dark outer rim + organic impact splat pool
    ctx.fillStyle = d.colDark;
    ctx.fillRect(rx, ry, d.w, d.h);
    if (d.w >= 3) {
      ctx.fillStyle = d.colMid;
      ctx.fillRect(rx, ry, d.w - 1, Math.max(1, d.h - 1));
    }
    // Wet glossy specular pixel on top-left of pool
    if (d.age < d.hold * 0.85 && d.w >= 3) {
      ctx.fillStyle = d.colHi;
      ctx.fillRect(rx, ry, 1, 1);
    }

    // 2) Micro satellite splash dots around the impact
    ctx.fillStyle = d.colMid;
    for (const sat of d.satellites) {
      ctx.fillRect(rx + sat.ox, ry + sat.oy, sat.s, sat.s);
    }

    // 3) Viscous dripping trail + thick bulbous hanging teardrop head
    if (d.dripY > 1) {
      const dripLen = Math.round(d.dripY);
      const trailW = Math.max(1, Math.floor(d.w * 0.42));
      const trailX = rx + Math.floor((d.w - trailW) / 2);

      // Narrower dark trail left behind
      ctx.fillStyle = d.colDark;
      ctx.fillRect(trailX, ry + d.h, trailW, dripLen);

      // Thick bulbous teardrop bead pooled at the bottom tip
      const beadW = Math.min(d.w, trailW + 1);
      const beadH = Math.max(2, Math.min(4, Math.round(d.h * 0.65)));
      const beadX = rx + Math.floor((d.w - beadW) / 2);
      const beadY = ry + d.h + dripLen - 1;

      ctx.fillStyle = d.colDark;
      ctx.fillRect(beadX, beadY, beadW, beadH);
      ctx.fillStyle = d.colMid;
      ctx.fillRect(beadX, beadY, Math.max(1, beadW - 1), Math.max(1, beadH - 1));
      if (d.age < d.hold * 0.9) {
        ctx.fillStyle = d.colHi;
        ctx.fillRect(beadX, beadY, 1, 1);
      }
    }
  }

  ctx.globalAlpha = 1;
  return drops.filter(d => d.age < d.hold + d.fade);
}

export function updateAndDrawSplatter(dt: number): void {
  overlayDrops = stepAndDrawLayer(
    document.getElementById('splatterCanvas') as HTMLCanvasElement | null,
    overlayDrops,
    dt
  );
  stageDrops = stepAndDrawLayer(
    document.getElementById('stageSplatterCanvas') as HTMLCanvasElement | null,
    stageDrops,
    dt
  );
}

export function clearStageSplatter(): void {
  stageDrops = [];
  const sc = document.getElementById('stageSplatterCanvas') as HTMLCanvasElement | null;
  if (sc) sc.getContext('2d')?.clearRect(0, 0, sc.width, sc.height);
}

// Owner-approved cut-in review IDs 07, 16, 23, 31, 50, 53, 62.
const MIRRORED_CUTIN_PATHS = new Set([
  'heroes/striker/bonus_1.webp',
  'cutins/frost_s1.png',
  'cutins/cleric_s1.png',
  'cutins/archer_s1.png',
  'bosses/b1/hurt_2.webp',
  'bosses/boss_2_s1.png',
  'bosses/boss_5_s1.png',
].map(path => import.meta.env.BASE_URL + 'assets/' + path));

/** dark, mid, light of the living cut-in: deeper than the banner colours so the hero stands out */
const RIG_SCENE: Record<string, [string, string, string]> = {
  frost: ['#24508c', '#4c8fd0', '#c8ecff'],
  vanguard: ['#5a3a86', '#a07ad0', '#ffe6a8'],
  striker: ['#3a2a5a', '#8a5a8c', '#ffe0a0'],
  archer: ['#1f5a4a', '#58a878', '#f0ffc0'],
  cleric: ['#3c6a6a', '#8cb8a0', '#fff2c0'],
  scythe: ['#3a2c78', '#8468c8', '#d8f0ff'],
  // bosses: a colour their own silhouette stands out from
  boss1: ['#2c5a4c', '#6ca880', '#ffe8b0'],
  boss2: ['#2a3278', '#5a6cc0', '#c8f0ff'],
  boss3: ['#24486a', '#5a8cb0', '#ffe6a0'],
  boss4: ['#4a2a7a', '#8c62c4', '#d8f4ff'],
  boss5: ['#7a2a2c', '#c8603c', '#ffd890'],
  boss6: ['#1f4a5c', '#4a90a0', '#ffd890'],
  boss7: ['#23604e', '#66b890', '#fff0e0'],
  boss8: ['#8a5a2a', '#dca850', '#fff2b8'],
  boss9: ['#1f5058', '#4c9c98', '#ffeaa0'],
  boss10: ['#2c3c84', '#6078c8', '#fff0b8']
};
/** Bosses with rigged poses (cut-ins). */
export const bossRigId = (s?: { id: number; artId?: number } | null) => (s && s.id !== 900 && s.artId && s.artId <= 10 ? `boss${s.artId}` : null);
/** armour break: the band turns hot */
const HURT_SCENE: [string, string, string] = ['#7a2438', '#c8505a', '#ffd9b0'];
/** the last break, laughed off: warm gold */
const PROUD_SCENE: [string, string, string] = ['#8a4a24', '#e8a040', '#fff0b8'];

/** Living cut-in: rays and driven streaks behind, the rigged hero in front, everything stays inside the band. */
async function playRigCutIn(
  ov: HTMLElement, strip: HTMLElement, cv: HTMLCanvasElement, cx: CanvasRenderingContext2D,
  rig: CutInRig, enemy: boolean, [dark, mid, light]: [string, string, string], hurt: boolean
): Promise<void> {
  const W = 195, H = 110, [ow, oh] = [cv.width, cv.height];
  [cv.width, cv.height] = [W, H];
  rig.canvas.className = 'cutin-rig';
  strip.insertBefore(rig.canvas, cv.nextSibling);
  strip.classList.add('rigged');
  strip.classList.toggle('boss-side', enemy);
  strip.classList.toggle('breaks', rig.breakAt > 0);
  strip.style.backgroundColor = hurt ? '#2a1024' : '#1b1838';
  const away = hurt !== enemy; // streaks always run the way the blow travels
  const sky = (a: string, b: string, c: string) => {
    const g = cx.createRadialGradient(88, 52, 8, 88, 52, 118);
    g.addColorStop(0, a); g.addColorStop(0.45, b); g.addColorStop(1, c);
    return g;
  };
  const glow = sky(mid, dark, hurt ? '#2a1024' : '#1b1838'), hush = rig.breakAt ? sky('#4a3a6c', '#2a2148', '#16122c') : glow; // before the armour goes: held breath, dark
  if (rig.breakAt) { // PATCH 250: crack, crack, crack ... and it bursts
    BREAK.cracks.forEach((q, i) => setTimeout(() => SFX.crunch(i), q * 1000));
    setTimeout(() => SFX.armorBreak(), rig.breakAt * 1000);
  } else if (hurt) SFX.armorBreak();
  const scene = (all: number) => {
    const sec = all < rig.breakAt ? all * 0.35 : all - rig.breakAt;
    cx.globalAlpha = 1; cx.fillStyle = all < rig.breakAt ? hush : glow; cx.fillRect(0, 0, W, H);
    cx.fillStyle = light;
    for (let i = 0; i < 13; i++) { // slow turning rays
      const a = i * 0.4833 + sec * (i % 2 ? 0.1 : -0.07), w = 0.05 + (i % 3) * 0.035;
      cx.globalAlpha = 0.07 + (i % 4) * 0.025;
      cx.beginPath(); cx.moveTo(88, 52);
      cx.lineTo(88 + Math.cos(a - w) * 200, 52 + Math.sin(a - w) * 200);
      cx.lineTo(88 + Math.cos(a + w) * 200, 52 + Math.sin(a + w) * 200);
      cx.fill();
    }
    for (let i = 0; i < 24; i++) { // wind: fast when she rushes in, then a drift
      const len = 18 + (i * 19) % 46, speed = 60 + (i * 37) % 70;
      const run = (i * 61 + sec * speed + 260 * (1 - Math.exp(-sec * 4)) * 0.8) % (W + 80) - 70, y = (i * 47) % H;
      const x = away ? W - run - len : run;
      for (let q = 0; q < 4; q++) { cx.globalAlpha = 0.1 + (away ? 3 - q : q) * 0.13; cx.fillRect(Math.round(x + q * len / 4), y, Math.ceil(len / 4), i % 5 ? 1 : 2); }
    }
    const flash = all < rig.breakAt ? 0 : Math.max(0, 1 - sec / 0.2) * (rig.breakAt ? 1 : 0.8);
    if (rig.breakAt && all >= rig.breakAt && sec < 0.55) { // the blast runs out as a ring of light
      const r = 20 + 190 * (1 - (1 - sec / 0.55) ** 3);
      cx.strokeStyle = light; cx.lineWidth = 9 * (1 - sec / 0.55); cx.globalAlpha = 0.8 * (1 - sec / 0.55);
      cx.beginPath(); cx.arc(enemy ? W * 0.58 : W * 0.42, 55, r, 0, 7); cx.stroke();
    }
    if (flash) { cx.globalAlpha = flash; cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, W, H); }
    cx.globalAlpha = 1;
  };
  scene(0); rig.draw(0, 0);
  ov.classList.remove('active');
  void strip.offsetWidth;
  ov.classList.add('active');
  const t0 = performance.now();
  let raf = requestAnimationFrame(function step(now: number) {
    const sec = Math.max(0, (now - t0) / 1000);
    scene(sec); rig.draw(Math.min(1, sec / 2.25), sec);
    raf = requestAnimationFrame(step);
  });
  await sleep(2300);
  cancelAnimationFrame(raf);
  ov.classList.remove('active');
  strip.classList.remove('rigged', 'boss-side', 'breaks');
  rig.canvas.remove();
  [cv.width, cv.height] = [ow, oh];
}

/** PATCH 255: everything behind a cut-in holds still, so the phone has only the cut-in to draw. */
export async function playCutIn(options: CutInOptions): Promise<void> {
  const behind = document.getElementById('battleScreen');
  behind?.classList.add('behind-cutin');
  try { await runCutIn(options); } finally { behind?.classList.remove('behind-cutin'); }
}

async function runCutIn({
  who = 'hero',
  stageObj = null,
  abStage = 0,
  isSkill = true,
  theme = 'striker',
  title = 'SKILL!',
  sub = ''
}: CutInOptions): Promise<void> {
  const ov = document.getElementById('cutinOverlay');
  const strip = document.getElementById('cutinStrip');
  const cv = document.getElementById('cutinCanvas') as HTMLCanvasElement | null;
  const titleEl = document.getElementById('cutinTitle');
  const subEl = document.getElementById('cutinSub');
  if (!ov || !strip || !cv || !titleEl || !subEl) return;

  const cx = cv.getContext('2d');
  if (!cx) return;
  if (isSkill) SFX.wind(2250, 0.28, 1.35, 0.06, 0.75); else SFX.wind(2250, 0.24, 0.7, 0.04, 0.8); // the band's own wind: a gust in, then it dies down
  cx.imageSmoothingEnabled = false;

  const themeCols: Record<string, [string, string, string]> = {
    striker:    ['#9c4d54', '#cf7278', '#dfb96e'],
    vanguard:   ['#6a5680', '#a58fbc', '#eed59e'],
    frost:      ['#4d7391', '#83a8c2', '#e6f0f7'],
    cleric:     ['#4c735d', '#7ea890', '#f1e9db'],
    break_hero: ['#8f434b', '#cf7278', '#f0d89e'],
    break_boss: ['#57466b', '#a58fbc', '#cf7278']
  };
  const [bgD, bgM, acc] = themeCols[theme] || themeCols.striker;
  strip.style.backgroundColor = bgD;
  titleEl.textContent = title.split(' • ')[0];

  // Speedlines and portrait travel toward the opponent on attack, away on hurt:
  // Hero Attack / Boss Hurt  -> +1 (Left to Right)
  // Hero Hurt   / Boss Attack -> -1 (Right to Left)
  const dir = (who === 'hero') === isSkill ? 1 : -1;
  const toward = who === 'hero' ? 40 : -40;
  const slideFrom = isSkill ? 0 : toward;
  const slideTo = isSkill ? toward : 0;
  strip.style.setProperty('--cutin-from', slideFrom + 'px');
  strip.style.setProperty('--cutin-to', slideTo + 'px');

  // Draw crisp dynamic anime speedlines on #cutinCanvas flowing strictly in `dir`!
  const drawSpeedlines = (frame: number) => {
    cx.fillStyle = bgD;
    cx.fillRect(0, 0, 180, 74);
    cx.fillStyle = bgM;
    for (let y = 3; y < 72; y += 7) {
      cx.fillRect(0, y, 180, 3);
    }
    cx.fillStyle = acc;
    for (let i = 0; i < 22; i++) {
      const sy = (i * 13 + 2) % 70;
      const sw = 28 + ((i * 19) % 68);
      const raw = (i * 37 + dir * frame * (14 + (i % 5) * 4)) % 240;
      const sx = ((raw + 240) % 240) - 60;
      cx.fillRect(sx, sy, sw, i % 3 === 0 ? 3 : 2);
    }
    // Bright energy streak lines
    cx.fillStyle = '#faecc2';
    for (let i = 0; i < 8; i++) {
      const sy = (i * 19 + 5) % 68;
      const sw = 18 + ((i * 23) % 44);
      const raw = (i * 53 + dir * frame * 22) % 240;
      const sx = ((raw + 240) % 240) - 50;
      cx.fillRect(sx, sy, sw, 1);
    }
  };

  drawSpeedlines(0);

  const portraitImg = document.getElementById('cutinPortraitImg') as HTMLImageElement | null;
  const heroKey = ['striker', 'vanguard', 'frost', 'cleric', 'archer', 'scythe'].includes(theme) ? theme : save.classId;
  const isPvpBoss = who === 'boss' && stageObj?.id === 900 && ['striker', 'vanguard', 'frost', 'cleric', 'archer', 'scythe'].includes(theme);

  // PATCH 220/221: heroes with rigged poses come alive, both when they strike and when their armour breaks
  const bossId = who === 'boss' && !isPvpBoss ? bossRigId(stageObj) : null;
  /** PATCH 271: the speaker screams in 3D pixel letters on the lower edge of the band; the name of the move stands on a ribbon under them. */
  const shoutIn = (late: number) => {
    const speaker = bossId ?? (who === 'hero' || isPvpBoss ? (isPvpBoss ? theme : heroKey) : ''), v = shoutFor(speaker, isSkill, abStage) ?? { cry: title.split(' • ')[0], chant: '' };
    subEl.textContent = isSkill ? v.chant : title.split(' • ')[1] || sub;
    ov.style.setProperty('--say', (late ? late + 0.15 : 0.35) + 's');
    const s = makeShout(v.cry, speaker, ov.clientWidth || 390, { delay: late ? late + 0.08 : 0.24, mood: !isSkill ? 'hurt' : speaker === 'frost' || speaker === 'cleric' || speaker === 'scythe' ? 'cast' : 'cry', enemy: who === 'boss' });
    ov.appendChild(s.canvas);
    const t0 = performance.now();
    requestAnimationFrame(function step(now: number) {
      const sec = Math.max(0, (now - t0) / 1000);
      if (sec > 2.3) { s.canvas.remove(); return; }
      s.draw(sec);
      requestAnimationFrame(step);
    });
  };
  if (who === 'hero' || isPvpBoss || bossId) {
    const heroId = bossId ?? (isPvpBoss ? theme : heroKey);
    const band = 220, rig = openCutInRig(heroId, isAdultMode() ? abStage : 0, !isSkill, ov.clientWidth || strip.clientWidth || 390, band);
    if (rig) {
      portraitImg?.classList.remove('show', 'boss-side', 'cutin-mirror', 'axe-pose');
      shoutIn(rig.breakAt);
      await playRigCutIn(ov, strip, cv, cx, rig, who === 'boss', isSkill ? RIG_SCENE[heroId] || themeCols[heroId] || themeCols.striker : rig.proud ? PROUD_SCENE : HURT_SCENE, !isSkill);
      return;
    }
  }

  shoutIn(0);
  if (!isSkill) SFX.armorBreak();
  // Ordered fallback chain:
  // If attacking while damaged (isSkill && abStage >= 1): _sN_atk.png -> _sN.png -> base.png
  // If taking armor-break hit (!isSkill && abStage >= 1): _sN.png -> base.png
  const candidatePaths: string[] = [];
  const resolvePath = (st: number, atk: boolean) =>
    isPvpBoss
      ? getCutInAssetPath(theme, st, atk)
      : who === 'boss' && stageObj
        ? getBossCutInAssetPath(stageObj, st, atk)
        : getCutInAssetPath(heroKey, st, atk);

  const effectiveAb = isAdultMode() ? abStage : 0;
  if (isSkill) candidatePaths.push(resolvePath(effectiveAb, true));
  if (effectiveAb >= 1) candidatePaths.push(resolvePath(effectiveAb, false));
  candidatePaths.push(resolvePath(0, false));

  let hasPortraitPng = false;
  if (portraitImg) {
    let chosenPath = candidatePaths[candidatePaths.length - 1];
    let loaded: HTMLImageElement | null = null;
    for (const p of candidatePaths) {
      loaded = getLoadedSprite(p) || (await preloadSprite(p));
      if (loaded) {
        chosenPath = p;
        break;
      }
    }
    if (loaded) {
      hasPortraitPng = true;
      portraitImg.src = chosenPath;
      strip.classList.toggle('boss-side', who === 'boss');
      portraitImg.classList.toggle('boss-side', who === 'boss');
      // A PvP opponent stands on the opposite side. Cancel the two flips if both apply.
      portraitImg.classList.toggle('cutin-mirror', MIRRORED_CUTIN_PATHS.has(chosenPath) !== isPvpBoss);
      portraitImg.classList.toggle('axe-pose', chosenPath.endsWith('/bosses/b1/atk_0.webp'));
      portraitImg.classList.add('show');
    } else {
      strip.classList.toggle('boss-side', who === 'boss');
      portraitImg.classList.remove('show', 'boss-side', 'cutin-mirror', 'axe-pose');
    }
  }

  const fallback = !hasPortraitPng ? document.createElement('canvas') : null;
  if (fallback) {
    const tmp = fallback;
    tmp.width = 24;
    tmp.height = 24;
    if (who === 'boss' && !isPvpBoss && stageObj && isChibi(stageObj)) {
      drawChibi(tmp, stageObj.type, abStage, false, isSkill ? 'attack' : 'idle');
    } else if (who === 'boss') drawBoss24(tmp, stageObj, abStage, false);
    else drawHero24(tmp, { abStage, swing: isSkill });
  }

  ov.classList.remove('active');
  void strip.offsetWidth;
  ov.classList.add('active');

  // The speedline canvas fills a variable-width band. Keep fallback sprites square.
  const drawFallbackSprite = (progress: number) => {
    if (!fallback || !cv.clientWidth) return;
    const w = 66 * cv.width * cv.clientHeight / (cv.height * cv.clientWidth);
    const glide = Math.max(0, Math.min(1, (progress - 0.1) / 0.8));
    const offset = Math.round((slideFrom + (slideTo - slideFrom) * glide) / 4) * 4;
    const x = (who === 'boss' ? cv.width - w - 4 : 4) + offset * cv.width / cv.clientWidth;
    cx.drawImage(fallback, x, 4, w, 66);
  };
  drawFallbackSprite(0);

  // Animate speedlines continuously during the 2.3s cut-in so text & full-art are easy to read!
  // Speed lines rush in fast with the strip, ease down to a readable drift, then whip up again on exit.
  let animFrame = 0;
  const t0 = performance.now();
  const speedTimer = setInterval(() => {
    const k = (performance.now() - t0) / 2250;
    const rush = k < 0.18 ? 3.2 - (k / 0.18) ** 0.5 * 2.4 : k > 0.86 ? 0.8 + ((k - 0.86) / 0.14) ** 2 * 3 : 0.8;
    animFrame += rush;
    drawSpeedlines(Math.round(animFrame));
    if (!hasPortraitPng) {
      drawFallbackSprite(k);
    }
  }, 45);

  await sleep(2300);
  clearInterval(speedTimer);
  ov.classList.remove('active');
  strip.classList.remove('boss-side');
  portraitImg?.classList.remove('show', 'boss-side', 'cutin-mirror', 'axe-pose');
}
