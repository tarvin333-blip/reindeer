import { sharedImage } from './assetLoader';
import { mapHeroFrame, mapHeroPath } from './heroSprites';

/**
 * Title scene (PATCH 204): a quiet blue-hour village; the camera rises slowly until the ice castle
 * comes out from behind the forest. Four painted layers move at different speeds.
 * All positions are art pixels; the canvas is resized to the screen's shape and shown pixelated.
 */
const ART_W = 384;
const HOLD = 1.8;
const PAN = 9;
/** Seconds after the start when the logo begins to fade in. */
const LOGO_AT = HOLD + PAN * 0.74;

export const introState = { time: 0, cam: 1, done: false, logoShown: false, menuShown: false };

const file = (n: string) => `${import.meta.env.BASE_URL}assets/title/${n}`;
const FAR = file('far.webp');
const WOOD2 = file('wood2.webp');
const WOOD1 = file('wood1.webp');
const NEAR = file('near.webp');
/** Who sits by the fire: class, x, feet y, looks left. */
const CAMP: [string, number, number, boolean][] = [
  ['vanguard', 150, 564, false], ['cleric', 173, 570, false], ['striker', 227, 570, true], ['frost', 249, 563, true]
];
const FIRE = { x: 200, y: 571 };
const LAMP = { x: 111, y: 514 };
const CHIMNEYS = [[55, 479], [129, 468], [273, 464], [335, 486]];

export function titleArtPaths(): string[] {
  const heroes = CAMP.map(h => mapHeroPath(h[0])).filter((p): p is string => !!p);
  return [FAR, WOOD2, WOOD1, NEAR, file('logo.png'), ...heroes];
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const rough = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

function bake(w: number, h: number, alpha: (x: number, y: number) => number, rgb: string): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  c.fillStyle = rgb;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alpha(x, y) > rough(x, y)) c.fillRect(x, y, 1, 1);
  return cv;
}

const glow = (rx: number, ry: number, k: number, rgb: string) =>
  bake(rx * 2, ry * 2, (x, y) => (1 - Math.hypot((x - rx) / rx, (y - ry) / ry)) * k, rgb);

let parts: { fog: HTMLCanvasElement; fire: HTMLCanvasElement[]; lamp: HTMLCanvasElement; spark: HTMLCanvasElement } | null = null;
function baked() {
  parts ??= {
    // 512 px wide and periodic, so it can drift forever
    fog: bake(512, 46, (x, y) => {
      const a = x / 512 * Math.PI * 2;
      const mid = 23 + Math.sin(a * 2) * 6 + Math.sin(a * 5 + 1) * 3;
      const half = 11 + Math.sin(a * 3 + 2) * 6;
      return 0.8 - Math.abs(y - mid) / half;
    }, '#e6dcf6'),
    fire: [glow(62, 20, 0.95, '#ffc890'), glow(56, 18, 0.95, '#ffc890')],
    lamp: glow(16, 16, 0.8, '#ffd9a0'),
    spark: glow(9, 9, 0.75, '#ffe6bc')
  };
  return parts;
}

const dusk = new Map<HTMLCanvasElement, HTMLCanvasElement>();
/** The sprite in evening light. */
function inDusk(src: HTMLCanvasElement): HTMLCanvasElement {
  let cv = dusk.get(src);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const c = cv.getContext('2d')!;
    c.drawImage(src, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(66,64,130,0.3)';
    c.fillRect(0, 0, 32, 32);
    dusk.set(src, cv);
  }
  return cv;
}

const flakes = Array.from({ length: 54 }, (_, i) => ({
  x: Math.random(), y: Math.random(), ph: Math.random() * 6.28,
  near: i % 9 === 0 ? 2 : i % 3 === 0 ? 1 : 0
}));

const smooth = (t: number) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, t)))) / 2;

function drawFire(c: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  c.fillStyle = '#4a3440';
  c.fillRect(x - 6, y - 2, 13, 2);
  c.fillStyle = '#6b4a4a';
  c.fillRect(x - 4, y - 3, 9, 1);
  const f = Math.floor(t * 7);
  // three tongues whose heights follow a fixed, uneven rhythm
  const H = [[7, 11, 6], [8, 9, 7], [6, 12, 5], [7, 10, 8], [5, 11, 7]][f % 5];
  [-3, 0, 3].forEach((dx, i) => {
    for (let k = 0; k < H[i]; k++) {
      const w = k < H[i] * 0.45 ? 3 : k < H[i] * 0.8 ? 2 : 1;
      const lean = k > H[i] * 0.6 && (f + i) % 2 ? 1 : 0;
      c.fillStyle = k < 3 ? '#fff0bc' : k < H[i] * 0.6 ? '#ffb65c' : '#e87a58';
      c.fillRect(x + dx - (w >> 1) + lean, y - 4 - k, w, 1);
    }
  });
  for (let i = 0; i < 4; i++) {
    const a = (t * 0.32 + i * 0.25) % 1;
    if (a > 0.75) continue;
    c.fillStyle = a < 0.4 ? '#ffd48a' : '#d98a80';
    c.fillRect(Math.round(x + Math.sin(a * 7 + i * 2) * 4), Math.round(y - 14 - a * 34), 1, 1);
  }
}

function drawVillage(c: CanvasRenderingContext2D, ox: number, oy: number, t: number): void {
  const p = baked();
  const px = (x: number) => ox + x;
  const py = (y: number) => oy + y - 320; // near.webp starts at row 320 of the painting
  for (const [i, [x, y]] of CHIMNEYS.entries()) {
    for (let k = 0; k < 5; k++) {
      const a = (t * 0.09 + k / 5 + i * 0.13) % 1;
      const size = a < 0.3 ? 2 : a < 0.7 ? 3 : 4;
      c.globalAlpha = 0.34 * (1 - a) * Math.min(1, a * 8);
      c.fillStyle = '#eee6fa';
      c.fillRect(Math.round(px(x) + a * 13 + Math.sin(a * 5 + i) * 2), Math.round(py(y) - a * 38), size, size);
    }
  }
  c.globalAlpha = 0.5 + Math.sin(t * 1.1) * 0.08;
  c.drawImage(p.lamp, px(LAMP.x) - 16, py(LAMP.y) - 16);
  c.globalAlpha = 1;

  const fx = px(FIRE.x);
  const fy = py(FIRE.y);
  const g = p.fire[Math.floor(t * 3) % 2];
  c.globalAlpha = 0.6;
  c.drawImage(g, fx - g.width / 2, fy - g.height / 2 + 1);
  c.globalAlpha = 1;
  for (const [cls, x, y, left] of CAMP) {
    const spr = mapHeroFrame(false, 0, t + x * 0.037, cls);
    if (!spr) continue;
    c.fillStyle = 'rgba(70,72,130,0.35)';
    c.fillRect(px(x) - 8, py(y) - 1, 16, 2);
    c.fillRect(px(x) - 6, py(y) + 1, 12, 1);
    c.save();
    c.translate(px(x), py(y) - 31);
    if (left) c.scale(-1, 1);
    c.drawImage(inDusk(spr), -16, 0);
    c.restore();
  }
  drawFire(c, fx, fy, t);
  // the fire's broken reflection on the ice
  for (let i = 0; i < 7; i++) {
    const w = 11 - i + Math.round(Math.sin(t * 1.7 + i * 1.9) * 2);
    c.globalAlpha = 0.5 - i * 0.06;
    c.fillStyle = i % 2 ? '#f0b48c' : '#ffd9a4';
    c.fillRect(Math.round(fx - w / 2 + Math.sin(t * 0.9 + i) * 1.6), py(585) + i * 4, w, 1);
  }
  c.globalAlpha = 1;
}

function drawFog(c: CanvasRenderingContext2D, W: number, y: number, drift: number, alpha: number): void {
  const { fog } = baked();
  const x = -(((Math.round(drift) % 512) + 512) % 512);
  c.globalAlpha = alpha;
  c.drawImage(fog, x, y);
  if (x + 512 < W) c.drawImage(fog, x + 512, y);
  c.globalAlpha = 1;
}

/** Also the backdrop of YOUR HEROES (`village`): the camera glides back down to the fire. */
export function renderCinematicTitle(dt: number, tSec: number, onCompleteIntro: () => void, village = false): void {
  const cv = document.getElementById(village ? 'hsBgCanvas' : 'titleBgCanvas') as HTMLCanvasElement | null;
  const c = cv?.getContext('2d');
  if (!cv || !c || !cv.clientWidth || !cv.clientHeight) return;
  const ratio = cv.clientHeight / cv.clientWidth;
  // tall phones see a 272 px wide view, squat windows more of the painting
  const W = Math.round(Math.max(272, Math.min(ART_W, 440 / ratio)));
  const V = Math.min(760, Math.round(W * ratio));
  if (cv.width !== W || cv.height !== V) { cv.width = W; cv.height = V; }

  const art = [FAR, WOOD2, WOOD1, NEAR].map(sharedImage);
  const ready = art.every(i => i.complete && i.naturalWidth);
  if (village) {
    introState.cam += (1 - introState.cam) * (1 - Math.exp(-dt * 2.2));
    if (introState.cam > 0.998) introState.cam = 1;
  } else if (!introState.done) {
    // wait while the loading screen or the age question still covers the scene
    const covered = document.querySelector('#loadingScreen.show, #ageGateModal.open');
    if (ready && !covered) introState.time += dt;
    introState.cam = 1 - smooth((introState.time - HOLD) / PAN);
    if (introState.time >= LOGO_AT && !introState.logoShown) {
      introState.logoShown = true;
      document.getElementById('ffLogoWrap')?.classList.add('visible');
    }
    if (introState.time >= HOLD + PAN) onCompleteIntro();
  } else {
    // a skipped intro still glides up instead of jumping
    introState.cam = introState.cam < 0.002 ? 0 : introState.cam * Math.exp(-dt * 2.4);
  }
  if (!ready) return;

  c.imageSmoothingEnabled = false;
  const ox = -((ART_W - W) >> 1);
  const at = (end: number, start: number) => Math.round(end + (start - end) * introState.cam);
  const farY = at(0.42 * V, 0.64 * V) - 474; // the castle's top is row 474 of far.webp
  const nearY = at(V * 1.58, V) - 352;
  const wood2Y = at(0.71 * V, 0.27 * V);
  const wood1Y = at(0.81 * V, 0.34 * V);

  c.drawImage(art[0], ox, farY);
  // a few stars breathe
  for (let i = 0; i < 9; i++) {
    const a = Math.sin(tSec * 0.7 + i * 2.3);
    if (a < 0.2) continue;
    const x = ox + 60 + (i * 97) % 264;
    const y = farY + 150 + (i * 61) % 230;
    c.globalAlpha = a * 0.8;
    c.fillStyle = '#f4efff';
    c.fillRect(x, y, 1, 1);
    if (a > 0.85) { c.globalAlpha = 0.3; c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); }
  }
  // the one lit window of the castle
  c.globalAlpha = 0.5 + Math.sin(tSec * 0.8) * 0.2;
  c.drawImage(baked().spark, ox + 192 - 9, farY + 330 + 194 - 9);
  c.globalAlpha = 1;
  drawFog(c, W, farY + 330 + 232, tSec * 3, 0.55);
  c.drawImage(art[1], ox, wood2Y);
  drawFog(c, W, wood2Y + 92, 200 - tSec * 4, 0.6);
  c.drawImage(art[2], ox, wood1Y);
  drawFog(c, W, wood1Y + 96, 90 + tSec * 5, 0.6);
  if (nearY < V) {
    c.drawImage(art[3], ox, nearY);
    drawVillage(c, ox, nearY, tSec);
  }

  for (const f of flakes) {
    f.y += (f.near === 2 ? 0.05 : f.near ? 0.036 : 0.024) * dt;
    if (f.y > 1) { f.y -= 1; f.x = Math.random(); }
    const x = f.x * W + Math.sin(tSec * 0.5 + f.ph) * (5 + f.near * 4);
    const s = f.near === 2 ? 2 : 1;
    c.globalAlpha = f.near ? 0.85 : 0.55;
    c.fillStyle = '#f6f3ff';
    // snow is part of the world: it sinks a little faster while the camera rises
    const y = (f.y * V + introState.cam * -V * 0.35 * (1 + f.near * 0.3)) % V;
    c.fillRect(Math.round((x + W) % W), Math.round((y + V) % V), s, s);
  }
  c.globalAlpha = 1;
}
