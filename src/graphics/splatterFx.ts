import type { StageDef } from '../data/itemsAndStages';
import { getCutInAssetPath, getLoadedSprite } from './assetLoader';
import { drawBoss24 } from './bossAndUnitRenderer';
import { drawHero24 } from './heroRenderer';
import { sleep } from './pixelPrimitives';

interface SplatterDot {
  x: number;
  y: number;
  w: number;
  h: number;
  col: string;
  dripY: number;
  dripSpeed: number;
  hold: number;
  fade: number;
  age: number;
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

let splatters: SplatterDot[] = [];

export function spawnPixelSplatter(appX: number, appY: number, intensity = 2): void {
  const splatC = document.getElementById('splatterCanvas') as HTMLCanvasElement | null;
  const appEl = document.getElementById('app');
  if (!splatC || !appEl) return;

  const aw = appEl.offsetWidth || 380;
  const ah = appEl.offsetHeight || 680;
  const sx = (appX / aw) * splatC.width;
  const sy = (appY / ah) * splatC.height;
  const reds = ['#b83d49', '#992b36', '#d15660', '#7d202b'];
  const count = 8 + intensity * 7;

  for (let i = 0; i < count; i++) {
    const toEdge = i % 3 === 0;
    let x: number;
    let y: number;
    if (toEdge) {
      const side = Math.floor(Math.random() * 4);
      x = side === 0
        ? Math.random() * 24
        : side === 1
          ? splatC.width - 24 + Math.random() * 24
          : Math.random() * splatC.width;
      y = side === 2
        ? Math.random() * 34
        : side === 3
          ? splatC.height - 34 + Math.random() * 34
          : Math.random() * splatC.height;
    } else {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * (18 + intensity * 16);
      x = sx + Math.cos(ang) * dist;
      y = sy + Math.sin(ang) * dist;
    }
    const sz = 2 + Math.floor(Math.random() * (2 + intensity));
    splatters.push({
      x: Math.max(0, Math.min(splatC.width - sz, x)),
      y: Math.max(0, Math.min(splatC.height - sz, y)),
      w: sz,
      h: sz + (Math.random() < 0.4 ? 1 : 0),
      col: reds[Math.floor(Math.random() * reds.length)],
      dripY: 0,
      dripSpeed: 0.7 + Math.random() * 1.9,
      hold: 5.0 + Math.random() * 1.2,
      fade: 1.4,
      age: 0
    });
  }
  if (splatters.length > 180) splatters = splatters.slice(-180);
}

export function updateAndDrawSplatter(dt: number): void {
  const splatC = document.getElementById('splatterCanvas') as HTMLCanvasElement | null;
  if (!splatC) return;
  const splatX = splatC.getContext('2d');
  if (!splatX) return;

  splatX.clearRect(0, 0, splatC.width, splatC.height);
  if (!splatters.length) return;
  splatX.imageSmoothingEnabled = false;

  for (const s of splatters) {
    s.age += dt;
    if (s.age < s.hold) s.dripY = Math.min(18, s.dripY + s.dripSpeed * dt);
    const alpha = s.age < s.hold ? 0.88 : Math.max(0, 0.88 * (1 - (s.age - s.hold) / s.fade));
    if (alpha <= 0.01) continue;
    splatX.globalAlpha = alpha;
    splatX.fillStyle = s.col;
    const rx = Math.round(s.x);
    const ry = Math.round(s.y);
    splatX.fillRect(rx, ry, s.w, s.h);
    if (s.dripY > 1) {
      splatX.fillRect(rx + Math.floor(s.w / 2), ry + s.h, Math.max(1, Math.floor(s.w * 0.5)), Math.round(s.dripY));
    }
  }
  splatX.globalAlpha = 1;
  splatters = splatters.filter(s => s.age < s.hold + s.fade);
}

export async function playCutIn({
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
  titleEl.textContent = title;
  subEl.textContent = sub;

  const customCutIn = getLoadedSprite(getCutInAssetPath(theme));
  if (customCutIn && who === 'hero') {
    cx.drawImage(customCutIn, 0, 0, 180, 74);
  } else {
    cx.fillStyle = bgD; cx.fillRect(0, 0, 180, 74);
    cx.fillStyle = bgM;
    for (let y = 4; y < 70; y += 8) cx.fillRect(0, y, 180, 4);
    cx.fillStyle = acc;
    for (let i = 0; i < 14; i++) {
      const sy = (i * 11) % 70, sw = 24 + (i * 17) % 60, sx = (i * 29) % 140;
      cx.fillRect(sx, sy, sw, 2);
    }

    const tmp = document.createElement('canvas');
    tmp.width = 24;
    tmp.height = 24;
    if (who === 'boss') drawBoss24(tmp, stageObj, abStage, false);
    else drawHero24(tmp, { abStage, swing: isSkill });
    cx.fillStyle = '#43394f'; cx.fillRect(102, 2, 74, 70);
    cx.fillStyle = '#9eb2c0'; cx.fillRect(104, 4, 70, 66);
    cx.drawImage(tmp, 103, 1, 72, 72);
  }

  ov.classList.remove('active');
  void strip.offsetWidth;
  ov.classList.add('active');
  await sleep(1320);
  ov.classList.remove('active');
}
