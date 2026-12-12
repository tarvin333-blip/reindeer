import { CLASSES, type ClassId, type RaceId } from '../data/racesAndClasses';
import { drawHero24 } from './heroRenderer';

const PANO_W = 180;
const PANO_H = 540;
const VIEW_H = 320;
const panoCache = document.createElement('canvas');
panoCache.width = PANO_W;
panoCache.height = PANO_H;
let panoBuilt = false;

export const introState = {
  time: 0,
  duration: 6.2,
  done: false,
  logoShown: false,
  menuShown: false
};

const snowLayers = [
  ...Array.from({ length: 24 }, () => ({ x: Math.random() * PANO_W, y: Math.random() * VIEW_H, s: 1, vy: 14 + Math.random() * 8, ph: Math.random() * 6.28, amp: 5, col: '#d8e5ee' })),
  ...Array.from({ length: 20 }, () => ({ x: Math.random() * PANO_W, y: Math.random() * VIEW_H, s: 2, vy: 24 + Math.random() * 10, ph: Math.random() * 6.28, amp: 9, col: '#eef4f7' })),
  ...Array.from({ length: 12 }, () => ({ x: Math.random() * PANO_W, y: Math.random() * VIEW_H, s: 3, vy: 36 + Math.random() * 12, ph: Math.random() * 6.28, amp: 13, col: '#f8f4ec' }))
];

const smokePuffs = Array.from({ length: 8 }, (_, i) => ({ x: 54, y: 416 - i * 6, t: i * 0.35 }));
const heroTmpC = document.createElement('canvas');
heroTmpC.width = 24;
heroTmpC.height = 24;

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const BAYER4 = [
  [0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]
];

function fillDitherBand(
  c: CanvasRenderingContext2D,
  y0: number,
  h: number,
  colTop: string,
  colBot: string
): void {
  for (let y = 0; y < h; y++) {
    const ratio = (y + 0.5) / h;
    for (let x = 0; x < PANO_W; x++) {
      const thresh = (BAYER4[(y0 + y) & 3][x & 3] + 0.5) / 16;
      c.fillStyle = ratio > thresh ? colBot : colTop;
      c.fillRect(x, y0 + y, 1, 1);
    }
  }
}

function drawPixelCloud(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  hiCol: string,
  midCol: string,
  shCol: string,
  rng: () => number
): void {
  const puffs = [
    [0, 0, rx * 0.65, ry * 0.8],
    [-rx * 0.5, ry * 0.15, rx * 0.48, ry * 0.6],
    [rx * 0.52, ry * 0.18, rx * 0.45, ry * 0.55],
    [-rx * 0.22, -ry * 0.25, rx * 0.42, ry * 0.58],
    [rx * 0.24, -ry * 0.18, rx * 0.38, ry * 0.5]
  ];
  const minX = Math.floor(cx - rx - 4), maxX = Math.ceil(cx + rx + 4);
  const minY = Math.floor(cy - ry - 4), maxY = Math.ceil(cy + ry + 4);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (x < 0 || x >= PANO_W || y < 0 || y >= PANO_H) continue;
      let inside = false;
      for (const [ox, oy, prx, pry] of puffs) {
        const dx = (x - (cx + ox)) / prx, dy = (y - (cy + oy)) / pry;
        if (dx * dx + dy * dy <= 1.0) { inside = true; break; }
      }
      if (!inside) continue;
      const relY = (y - (cy - ry)) / (ry * 2);
      if (relY < 0.34 && rng() > 0.12) c.fillStyle = hiCol;
      else if (relY > 0.72) c.fillStyle = shCol;
      else c.fillStyle = midCol;
      c.fillRect(x, y, 1, 1);
    }
  }
}

function drawAlpineRange(
  c: CanvasRenderingContext2D,
  ridgeYFn: (x: number) => number,
  bottomY: number,
  litCol: string,
  snowCol: string,
  midCol: string,
  shCol: string,
  cragCol: string,
  rng: () => number
): void {
  for (let x = 0; x < PANO_W; x++) {
    const topY = Math.round(ridgeYFn(x));
    // Macro-slope over a 6px span gives smooth, natural sunlit/shadowed mountain faces with zero jagged stripes!
    const leftY = ridgeYFn(Math.max(0, x - 3));
    const rightY = ridgeYFn(Math.min(PANO_W - 1, x + 3));
    const slope = rightY - leftY;
    const h = bottomY - topY;
    if (h <= 0) continue;

    for (let y = topY; y < bottomY; y++) {
      const depth = y - topY;
      const litSide = slope <= 0;
      const ridgeRib = Math.sin(x * 0.14 + depth * 0.11) > 0.35;
      let col = midCol;

      if (depth < 3 + (litSide ? 5 : 1)) {
        col = litSide ? litCol : snowCol;
      } else if (litSide && (depth < 16 || ridgeRib)) {
        col = (depth < 12 && rng() > 0.32) ? litCol : snowCol;
      } else if (!litSide && depth > 6) {
        col = (ridgeRib && rng() > 0.5) ? midCol : shCol;
      }
      if (depth > 9 && depth < h - 8 && ((x * 3 + y * 5) % 23 === 0 || (depth > 16 && !litSide && rng() < 0.09))) {
        col = cragCol;
      }
      c.fillStyle = col;
      c.fillRect(x, y, 1, 1);
    }
  }
}

function drawCrystalSpire(
  c: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  baseW: number,
  h: number,
  hiCol: string,
  midCol: string,
  shCol: string,
  deepCol: string
): void {
  for (let dy = 0; dy < h; dy++) {
    const t = dy / h;
    const y = Math.round(baseY - h + dy);
    let w = Math.max(1, Math.round(1 + Math.pow(t, 1.45) * (baseW - 1)));
    if (dy > h * 0.35 && dy % 11 === 0) w += 2;
    const x0 = Math.round(cx - w / 2);

    for (let i = 0; i < w; i++) {
      const frac = w <= 1 ? 0 : i / (w - 1);
      let col = midCol;
      if (frac < 0.34) col = hiCol;
      else if (frac > 0.78) col = deepCol;
      else if (frac > 0.56) col = shCol;
      if (w >= 5 && i === Math.floor(w * 0.45) && dy > 6) col = hiCol;
      c.fillStyle = col;
      c.fillRect(x0 + i, y, 1, 1);
    }
    if (w >= 6 && dy > h * 0.42 && dy < h * 0.82 && dy % 9 === 0) {
      c.fillStyle = '#f2d38f';
      c.fillRect(Math.round(cx - 1), y, 1, 2);
      if (w >= 10) c.fillRect(Math.round(cx + 2), y, 1, 2);
    }
  }
}

function drawOrganicPine(
  c: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  h: number,
  colDark: string,
  colMid: string,
  snowCol: string,
  rng: () => number
): void {
  c.fillStyle = '#4e4254';
  c.fillRect(Math.round(cx), Math.round(baseY - 3), 2, 4);

  const topY = Math.round(baseY - h);
  const maxHalf = Math.max(3, Math.round(h * 0.34));
  for (let dy = 0; dy < h - 2; dy++) {
    const t = dy / h;
    const tierWave = (dy % 5) / 5;
    const asym = Math.sin(dy * 0.9 + cx) * 0.8;
    const halfW = Math.max(0, Math.round((t * maxHalf) * (0.58 + tierWave * 0.55) + asym));
    const y = topY + dy;

    for (let dx = -halfW; dx <= halfW; dx++) {
      const x = Math.round(cx + dx);
      if (x < 0 || x >= PANO_W || y < 0 || y >= PANO_H) continue;
      const isBranchTip = tierWave < 0.36 && (Math.abs(dx) >= halfW - 1 || dy < 4);
      const litLeft = dx < 0;
      if (snowCol && isBranchTip && (litLeft || rng() > 0.35)) {
        c.fillStyle = snowCol;
      } else {
        c.fillStyle = (litLeft && tierWave < 0.65) ? colMid : colDark;
      }
      c.fillRect(x, y, 1, 1);
    }
  }
}

function drawAlpineChalet(
  c: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  w: number,
  wallH: number,
  roofH: number,
  opts: { wall?: string; wallD?: string; chimneyX?: number; hasDoor?: boolean } = {}
): void {
  const wallCol = opts.wall || '#7a5c4b';
  const wallD = opts.wallD || '#574139';
  const timber = '#463536';
  const roofSh = '#8fa7bd';
  const snowTop = '#e8dfd0';
  const snowHi = '#f4eee2';
  const winCol = '#f4c978';
  const winCore = '#faf0d2';

  const wallY = baseY - wallH;
  const apexX = Math.round(x + w / 2);
  const apexY = wallY - roofH;

  if (opts.chimneyX !== undefined) {
    c.fillStyle = '#6b5e73';
    c.fillRect(opts.chimneyX, apexY + 2, 4, roofH);
    c.fillStyle = '#4c4257';
    c.fillRect(opts.chimneyX + 3, apexY + 2, 1, roofH);
    c.fillStyle = snowTop;
    c.fillRect(opts.chimneyX - 1, apexY + 1, 6, 2);
  }

  for (let dy = 0; dy < wallH; dy++) {
    c.fillStyle = dy % 3 === 0 ? wallD : wallCol;
    c.fillRect(x, wallY + dy, w, 1);
  }
  c.fillStyle = timber;
  c.fillRect(x, wallY, 2, wallH);
  c.fillRect(x + w - 2, wallY, 2, wallH);
  c.fillStyle = '#8b99ab';
  c.fillRect(x - 1, baseY - 2, w + 2, 2);

  for (let dy = 0; dy <= roofH + 2; dy++) {
    const t = Math.min(1, dy / roofH);
    const halfSpan = Math.round(t * (w / 2 + 3));
    const ry = apexY + dy;
    if (dy > 2 && dy <= roofH) {
      const innerHalf = Math.max(0, halfSpan - 3);
      c.fillStyle = dy % 3 === 0 ? wallD : wallCol;
      c.fillRect(apexX - innerHalf, ry, innerHalf * 2 + 1, 1);
    }
    const leftX = apexX - halfSpan;
    const rightX = apexX + halfSpan;
    c.fillStyle = timber;
    c.fillRect(leftX, ry + 1, 3, 1);
    c.fillRect(rightX - 2, ry + 1, 3, 1);
    c.fillStyle = roofSh;
    c.fillRect(leftX, ry, 4, 1);
    c.fillRect(rightX - 3, ry, 4, 1);
    c.fillStyle = dy < roofH * 0.45 ? snowHi : snowTop;
    c.fillRect(leftX, ry - 1, 3, 2);
    c.fillRect(rightX - 2, ry - 1, 3, 2);
  }
  c.fillStyle = snowHi;
  c.fillRect(apexX - 1, apexY - 2, 3, 3);

  if (roofH >= 11) {
    c.fillStyle = timber; c.fillRect(apexX - 3, apexY + Math.floor(roofH * 0.52) - 1, 6, 5);
    c.fillStyle = winCol; c.fillRect(apexX - 2, apexY + Math.floor(roofH * 0.52), 4, 3);
    c.fillStyle = winCore; c.fillRect(apexX - 1, apexY + Math.floor(roofH * 0.52), 2, 2);
  }

  const winY = wallY + Math.max(3, Math.floor(wallH * 0.28));
  const winCount = w >= 34 ? 3 : 2;
  const spacing = Math.floor((w - 8) / winCount);
  for (let i = 0; i < winCount; i++) {
    const wx = x + 4 + i * spacing + 1;
    const isDoor = opts.hasDoor && i === Math.floor(winCount / 2);
    if (isDoor) {
      c.fillStyle = timber; c.fillRect(wx - 1, wallY + wallH - 9, 8, 9);
      c.fillStyle = '#e69b50'; c.fillRect(wx, wallY + wallH - 8, 6, 7);
      c.fillStyle = winCore; c.fillRect(wx + 1, wallY + wallH - 7, 4, 5);
    } else {
      c.fillStyle = timber; c.fillRect(wx - 1, winY - 1, 7, 6);
      c.fillStyle = winCol; c.fillRect(wx, winY, 5, 4);
      c.fillStyle = winCore; c.fillRect(wx + 1, winY + 1, 2, 2);
      c.fillStyle = timber; c.fillRect(wx + 2, winY, 1, 4);
    }
  }

  c.fillStyle = 'rgba(242, 200, 121, 0.35)';
  c.fillRect(x - 3, baseY, w + 6, 5);
  c.fillStyle = 'rgba(242, 200, 121, 0.20)';
  c.fillRect(x - 6, baseY + 5, w + 12, 4);
}

export function buildPanoramaCache(): void {
  if (panoBuilt) return;
  panoBuilt = true;
  const c = panoCache.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  const rng = makeRng(20271225);

  c.fillStyle = '#3c4a6b'; c.fillRect(0, 0, PANO_W, 42);
  fillDitherBand(c, 42, 24, '#3c4a6b', '#4d6185');
  c.fillStyle = '#4d6185'; c.fillRect(0, 66, PANO_W, 30);
  fillDitherBand(c, 96, 26, '#4d6185', '#6480a6');
  c.fillStyle = '#6480a6'; c.fillRect(0, 122, PANO_W, 34);
  fillDitherBand(c, 156, 28, '#6480a6', '#83a4c2');
  c.fillStyle = '#83a4c2'; c.fillRect(0, 184, PANO_W, 60);
  fillDitherBand(c, 244, 24, '#83a4c2', '#a8c2d6');

  drawPixelCloud(c, 34, 156, 30, 10, '#dce6ef', '#a9c2d6', '#7794b2', rng);
  drawPixelCloud(c, 146, 134, 26, 9, '#d6e2ec', '#9db8cf', '#6e8aa8', rng);
  drawPixelCloud(c, 18, 94, 20, 7, '#b5c8dc', '#7d98b8', '#597196', rng);

  // True circular pixel-art crescent moon with soft concentric circular moonlight halo!
  const moonCx = 148;
  const moonCy = 30;
  for (let y = moonCy - 20; y <= moonCy + 20; y++) {
    for (let x = moonCx - 20; x <= moonCx + 20; x++) {
      if (x < 0 || x >= PANO_W || y < 0 || y >= PANO_H) continue;
      const dx = x - moonCx;
      const dy = y - moonCy;
      const d2 = dx * dx + dy * dy;
      if (d2 <= 18 * 18) {
        if (d2 <= 10.5 * 10.5) {
          c.fillStyle = 'rgba(246, 232, 198, 0.20)';
          c.fillRect(x, y, 1, 1);
        } else if (d2 <= 14.5 * 14.5) {
          c.fillStyle = 'rgba(241, 233, 219, 0.11)';
          c.fillRect(x, y, 1, 1);
        } else {
          c.fillStyle = 'rgba(225, 228, 242, 0.05)';
          c.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  for (let y = moonCy - 9; y <= moonCy + 9; y++) {
    for (let x = moonCx - 9; x <= moonCx + 9; x++) {
      const dx = x - moonCx;
      const dy = y - moonCy;
      const inOuter = dx * dx + dy * dy <= 7.8 * 7.8;
      // Offset inner shadow circle creates a graceful, smooth crescent!
      const cdx = x - (moonCx + 3.4);
      const cdy = y - (moonCy - 1.6);
      const inCut = cdx * cdx + cdy * cdy <= 6.6 * 6.6;
      if (inOuter && !inCut) {
        c.fillStyle = dx < -2 ? '#faf3de' : '#f0e2be';
        c.fillRect(x, y, 1, 1);
      }
    }
  }

  // Soft pastel stars across the upper night sky
  for (let i = 0; i < 34; i++) {
    const sx = Math.floor(rng() * (PANO_W - 6)) + 3;
    const sy = Math.floor(rng() * 118) + 4;
    const mdx = sx - moonCx;
    const mdy = sy - moonCy;
    if (mdx * mdx + mdy * mdy < 16 * 16) continue;
    c.fillStyle = i % 3 === 0 ? '#faecc2' : i % 3 === 1 ? '#d8e5ee' : '#e8c7d4';
    c.fillRect(sx, sy, 1, 1);
  }

  // Far alpine peaks — extended cleanly to y=390 so there is ZERO horizontal cut-off seam!
  drawAlpineRange(
    c,
    x => {
      const pLeft  = 48 * Math.exp(-Math.pow((x - 24) / 36, 2));
      const pMidL  = 28 * Math.exp(-Math.pow((x - 62) / 24, 2));
      const pRight = 58 * Math.exp(-Math.pow((x - 154) / 38, 2));
      const jag = Math.sin(x * 0.2) * 2.5 + Math.cos(x * 0.45) * 1.4;
      return 252 - pLeft - pMidL - pRight + jag;
    },
    390,
    '#ebd3b9', '#d1e1ed', '#7b9bb8', '#4c6787', '#3f5270', rng
  );

  const castleBaseY = 250;
  drawCrystalSpire(c, 64,  castleBaseY + 2, 7,  34, '#e6f0f7', '#b2cfe3', '#7a9eb8', '#567896');
  drawCrystalSpire(c, 74,  castleBaseY - 1, 9,  56, '#edf4f8', '#bdd7e8', '#83a6bf', '#5a7c99');
  drawCrystalSpire(c, 81,  castleBaseY - 3, 10, 74, '#f1e9db', '#c7dfee', '#89acc4', '#5f82a0');
  drawCrystalSpire(c, 114, castleBaseY + 1, 8,  46, '#dce9f2', '#a8c6dc', '#7295b0', '#4f708c');
  drawCrystalSpire(c, 106, castleBaseY - 2, 11, 66, '#e6f0f7', '#b7d2e6', '#7d9fb8', '#587a96');
  drawCrystalSpire(c, 122, castleBaseY + 3, 6,  28, '#cfe0ed', '#9ab8d0', '#698aa6', '#4a6882');

  c.fillStyle = '#89acc4'; c.fillRect(72, castleBaseY - 24, 42, 26);
  c.fillStyle = '#c5dceb'; c.fillRect(73, castleBaseY - 24, 20, 24);
  c.fillStyle = '#5a7c99'; c.fillRect(102, castleBaseY - 22, 12, 24);

  drawCrystalSpire(c, 92,  castleBaseY - 2, 16, 108, '#f4efe6', '#cfe2ef', '#89acc4', '#587a96');
  drawCrystalSpire(c, 84,  castleBaseY,     9,  58, '#edf4f8', '#c0d9ea', '#82a4bd', '#5a7c99');
  drawCrystalSpire(c, 101, castleBaseY,     10, 52, '#e2edf5', '#b3cee2', '#799bb5', '#52738f');

  drawPixelCloud(c, 92, castleBaseY + 3, 32, 7, '#dce7ef', '#b8d0e0', '#8faec4', rng);

  // Mid alpine ridge — extended cleanly to y=430 (deep behind Range 3!)
  drawAlpineRange(
    c,
    x => {
      const leftSlope  = 22 * Math.exp(-Math.pow((x - 16) / 38, 2));
      const castleCrag = 24 * Math.exp(-Math.pow((x - 90) / 44, 2));
      const rightPeak  = 38 * Math.exp(-Math.pow((x - 150) / 32, 2));
      const jag = Math.sin(x * 0.24) * 2.2 + Math.cos(x * 0.55) * 1.2;
      return 282 - leftSlope - castleCrag - rightPeak + jag;
    },
    430,
    '#ece6db', '#c7dceb', '#7296b2', '#416280', '#344b66', rng
  );

  // Near snowy foothills — extended cleanly to y=468 (deep behind the village snow bank!)
  drawAlpineRange(
    c,
    x => 340 + Math.sin(x * 0.035) * 14 + Math.cos(x * 0.08) * 5,
    468,
    '#d8e5ee', '#b2cadb', '#6d8ca8', '#4b6682', '#3c536e', rng
  );

  for (let x = 4; x < PANO_W - 2; x += 6) {
    const py = Math.round(354 + Math.sin(x * 0.04) * 12 + rng() * 10);
    const ph = 14 + Math.floor(rng() * 12);
    drawOrganicPine(c, x, py, ph, '#46617a', '#5f7e99', '#cbdce8', rng);
  }

  for (let x = 2; x < PANO_W; x += 8) {
    if (x > 46 && x < 134 && rng() < 0.35) continue;
    const py = Math.round(396 + Math.cos(x * 0.05) * 10 + rng() * 14);
    const ph = 20 + Math.floor(rng() * 16);
    drawOrganicPine(c, x, py, ph, '#364d63', '#4e6e85', '#dce6ee', rng);
  }

  // Organic curving village snow bank (replaces flat horizontal line at y=424)
  for (let x = 0; x < PANO_W; x++) {
    const hillTopY = Math.round(420 + Math.sin(x * 0.045) * 4 + Math.cos(x * 0.11) * 2);
    const shoreY = Math.round(470 + Math.sin(x * 0.055) * 4 + Math.cos(x * 0.14) * 2);
    c.fillStyle = '#c4d8e6'; c.fillRect(x, hillTopY, 1, 3);
    c.fillStyle = '#d8e4ed'; c.fillRect(x, hillTopY + 3, 1, shoreY - (hillTopY + 3));
    c.fillStyle = '#e8dfd0'; c.fillRect(x, Math.max(hillTopY + 14, 444), 1, shoreY - Math.max(hillTopY + 14, 444) - 2);
    c.fillStyle = '#a3bdd1'; c.fillRect(x, shoreY - 3, 1, 3);
    c.fillStyle = '#47637d'; c.fillRect(x, shoreY, 1, 2);
  }

  c.fillStyle = 'rgba(242, 200, 121, 0.32)';
  c.fillRect(38, 452, 104, 14);
  c.fillStyle = 'rgba(248, 224, 168, 0.35)';
  c.fillRect(54, 456, 72, 10);

  drawAlpineChalet(c, 8,   444, 24, 14, 10, { wall: '#6e554a', wallD: '#503d37' });
  drawAlpineChalet(c, 146, 446, 26, 14, 10, { wall: '#73584b', wallD: '#543f38' });

  drawAlpineChalet(c, 24,  456, 38, 22, 16, { wall: '#87634d', wallD: '#614639', chimneyX: 52, hasDoor: true });
  drawAlpineChalet(c, 68,  454, 40, 20, 16, { wall: '#785848', wallD: '#563e35', hasDoor: true });
  drawAlpineChalet(c, 110, 458, 34, 19, 13, { wall: '#8c6952', wallD: '#664a3b', chimneyX: 132 });

  [62, 107, 145].forEach(lx => {
    c.fillStyle = '#463847'; c.fillRect(lx, 449, 2, 14); c.fillRect(lx - 2, 448, 5, 2);
    c.fillStyle = '#faf0d2'; c.fillRect(lx - 1, 450, 3, 3);
    c.fillStyle = 'rgba(244, 201, 120, 0.35)'; c.fillRect(lx - 4, 447, 9, 9);
  });

  const lakeTop = 470;
  const lakeH = PANO_H - lakeTop;
  const reflectSrc = document.createElement('canvas');
  reflectSrc.width = PANO_W;
  reflectSrc.height = lakeH;
  const rCtx = reflectSrc.getContext('2d')!;
  rCtx.drawImage(panoCache, 0, lakeTop - lakeH, PANO_W, lakeH, 0, 0, PANO_W, lakeH);

  c.fillStyle = '#3e5c78'; c.fillRect(0, lakeTop, PANO_W, 24);
  fillDitherBand(c, lakeTop + 24, 18, '#3e5c78', '#4f7291');
  c.fillStyle = '#4f7291'; c.fillRect(0, lakeTop + 42, PANO_W, lakeH - 42);

  c.save();
  c.globalAlpha = 0.42;
  for (let ry = 0; ry < lakeH; ry++) {
    const srcY = lakeH - 1 - ry;
    const ripple = Math.round(Math.sin(ry * 0.55) * (1.2 + ry * 0.03));
    c.drawImage(reflectSrc, 0, srcY, PANO_W, 1, ripple, lakeTop + ry, PANO_W, 1);
  }
  c.restore();

  c.fillStyle = '#c4daea';
  c.fillRect(0, 470, 34, 2); c.fillRect(140, 471, 40, 2);
  c.fillStyle = '#e8dfd0';
  c.fillRect(0, 526, 42, 14); c.fillRect(142, 528, 38, 12);
  c.fillStyle = '#9bb6cc';
  c.fillRect(0, 524, 40, 3); c.fillRect(144, 526, 36, 3);

  drawOrganicPine(c, 8,   532, 68, '#2d3b4f', '#3d5169', '#d8e4ed', rng);
  drawOrganicPine(c, 22,  540, 44, '#2d3b4f', '#3d5169', '#d8e4ed', rng);
  drawOrganicPine(c, 173, 526, 62, '#2d3b4f', '#3d5169', '#d8e4ed', rng);
  drawOrganicPine(c, 160, 540, 38, '#2d3b4f', '#3d5169', '#d8e4ed', rng);
}

export function drawFFEmblem(): void {
  const el = document.getElementById('ffEmblemCanvas') as HTMLCanvasElement | null;
  if (!el) return;
  const c = el.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, 120, 56);

  const cx = 60, cy = 28;
  c.fillStyle = '#8bb3ce';
  c.fillRect(cx - 1, cy - 22, 2, 44);
  c.fillRect(cx - 24, cy - 1, 48, 2);
  for (let i = -15; i <= 15; i++) {
    c.fillRect(cx + i, cy + i, 2, 2);
    c.fillRect(cx + i, cy - i, 2, 2);
  }
  c.fillStyle = '#b09ac7';
  c.fillRect(cx - 7, cy - 18, 14, 2); c.fillRect(cx - 7, cy + 16, 14, 2);
  c.fillRect(cx - 18, cy - 7, 2, 14); c.fillRect(cx + 16, cy - 7, 2, 14);

  c.fillStyle = '#e6c67e';
  for (let i = 0; i <= 12; i++) {
    c.fillRect(cx - i, cy - 12 + i, 2, 1); c.fillRect(cx + i, cy - 12 + i, 2, 1);
    c.fillRect(cx - i, cy + 12 - i, 2, 1); c.fillRect(cx + i, cy + 12 - i, 2, 1);
  }

  c.fillStyle = '#edb2b6';
  c.fillRect(46, 26, 20, 7); c.fillRect(50, 23, 18, 6);
  c.fillRect(64, 17, 7, 10); c.fillRect(68, 14, 8, 5);
  c.fillRect(66, 28, 3, 9); c.fillRect(69, 34, 4, 3);
  c.fillRect(44, 30, 4, 8); c.fillRect(40, 35, 5, 3);
  c.fillRect(42, 24, 4, 3);

  c.fillStyle = '#f6e2b3';
  c.fillRect(66, 10, 2, 5); c.fillRect(64, 7, 2, 4); c.fillRect(68, 8, 3, 2);
  c.fillRect(71, 9, 2, 5); c.fillRect(73, 6, 3, 3); c.fillRect(70, 6, 2, 2);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function renderCinematicTitle(dt: number, tSec: number, onCompleteIntro: () => void): void {
  const titleBgC = document.getElementById('titleBgCanvas') as HTMLCanvasElement | null;
  if (!titleBgC) return;
  const c = titleBgC.getContext('2d');
  if (!c) return;

  buildPanoramaCache();
  if (!introState.done) {
    introState.time += dt;
    const p = Math.min(1, introState.time / introState.duration);
    if (p >= 0.58 && !introState.logoShown) {
      introState.logoShown = true;
      document.getElementById('ffLogoWrap')?.classList.add('visible');
    }
    if (p >= 1) onCompleteIntro();
  }

  const p = introState.done ? 1 : Math.min(1, introState.time / introState.duration);
  const ease = easeInOutCubic(p);
  const camY = Math.round((PANO_H - VIEW_H) * (1 - ease));

  c.imageSmoothingEnabled = false;
  c.drawImage(panoCache, 0, camY, PANO_W, VIEW_H, 0, 0, PANO_W, VIEW_H);

  // Animated pastel winter aurora & twinkling stars in upper sky!
  if (camY < 130) {
    for (let x = 0; x < PANO_W; x += 3) {
      const wave1 = Math.sin(x * 0.042 + tSec * 0.85) * 7 + Math.cos(x * 0.02 - tSec * 0.5) * 4;
      const ay1 = Math.round(52 + wave1) - camY;
      if (ay1 > -14 && ay1 < 125) {
        c.fillStyle = 'rgba(138, 196, 174, 0.14)';
        c.fillRect(x, ay1, 3, 11);
        c.fillStyle = 'rgba(186, 158, 214, 0.12)';
        c.fillRect(x, ay1 + 7, 3, 8);
      }
    }
    const twinkleSpots: [number, number][] = [
      [22, 18], [52, 34], [88, 14], [116, 28], [34, 62], [74, 46], [108, 56], [164, 52]
    ];
    twinkleSpots.forEach(([sx, sy], i) => {
      const y = sy - camY;
      if (y > 2 && y < 130 && Math.sin(tSec * 2.8 + i * 1.9) > 0.35) {
        c.fillStyle = 'rgba(250, 236, 194, 0.85)';
        c.fillRect(sx, y, 1, 1);
        c.fillStyle = 'rgba(250, 236, 194, 0.35)';
        c.fillRect(sx - 1, y, 3, 1);
        c.fillRect(sx, y - 1, 1, 3);
      }
    });
  }

  if (camY > 140) {
    for (const sm of smokePuffs) {
      sm.t += dt;
      if (sm.t > 2.6) sm.t = 0;
      const sy = Math.round(418 - sm.t * 15) - camY;
      const sx = Math.round(54 + Math.sin(sm.t * 3.1) * 3.5 + sm.t * 2.2);
      const sz = sm.t < 1.1 ? 3 : 2;
      if (sy > 0 && sy < VIEW_H) {
        c.fillStyle = sm.t < 1.3 ? 'rgba(235, 226, 213, 0.72)' : 'rgba(216, 228, 237, 0.42)';
        c.fillRect(sx, sy, sz, sz);
      }
    }

    const lakeScreenY = 472 - camY;
    if (lakeScreenY < VIEW_H) {
      const glints: [number, number, number][] = [
        [38, 478, 12], [52, 486, 9], [84, 481, 14], [96, 492, 10], [122, 484, 11], [74, 502, 8]
      ];
      glints.forEach(([gx, gy, gw], idx) => {
        const sy = gy - camY;
        if (sy > 0 && sy < VIEW_H) {
          const drift = Math.round(Math.sin(tSec * 2.4 + idx * 1.3) * 2.5);
          c.fillStyle = idx % 2 === 0 ? 'rgba(244, 201, 120, 0.55)' : 'rgba(232, 223, 208, 0.35)';
          c.fillRect(gx + drift, sy, gw, 1);
        }
      });
    }

    const heroSlots: { x: number; cls: ClassId; race: RaceId }[] = [
      { x: 64,  cls: 'striker',  race: 'reindeer_m' },
      { x: 82,  cls: 'vanguard', race: 'reindeer_m' },
      { x: 100, cls: 'frost',    race: 'reindeer_f' },
      { x: 118, cls: 'cleric',   race: 'reindeer_f' }
    ];
    const bob = Math.floor(tSec * 2.2) % 2 === 1;
    heroSlots.forEach((h, idx) => {
      const hy = 445 - camY;
      if (hy > -24 && hy < VIEW_H) {
        drawHero24(heroTmpC, { raceId: h.race, hairStyle: idx % 4, equipped: CLASSES[h.cls].starter, bob: idx % 2 === 0 ? bob : !bob });
        c.drawImage(heroTmpC, h.x - 12, hy);
      }
    });
  }

  for (const f of snowLayers) {
    f.y += f.vy * dt;
    const fx = f.x + Math.sin(tSec * 1.4 + f.ph) * f.amp;
    if (f.y > VIEW_H + 4) { f.y = -4; f.x = Math.random() * PANO_W; }
    c.fillStyle = f.col;
    c.fillRect(Math.round((fx + PANO_W) % PANO_W), Math.round(f.y), f.s, f.s);
  }
}

export function drawLodgeHeader(t: number): void {
  const lodgeC = document.getElementById('lodgeCanvas') as HTMLCanvasElement | null;
  if (!lodgeC) return;
  const c = lodgeC.getContext('2d');
  if (!c) return;
  const w = 320, h = 160;
  c.imageSmoothingEnabled = false;

  // Warm timber cabin walls with horizontal wood-plank shading
  c.fillStyle = '#c8b49e';
  c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 10) {
    c.fillStyle = y % 20 === 0 ? '#bda790' : '#cfbda8';
    c.fillRect(0, y, w, 9);
    c.fillStyle = '#a48d77';
    c.fillRect(0, y + 9, w, 1);
  }

  // Heavy oak ceiling beams & timber floor
  c.fillStyle = '#7c5d48';
  c.fillRect(0, 0, w, 14);
  c.fillStyle = '#94725a';
  c.fillRect(0, 12, w, 3);
  c.fillStyle = '#6e5242';
  c.fillRect(0, 134, w, 26);
  c.fillStyle = '#856552';
  for (let x = 0; x < w; x += 28) c.fillRect(x, 136, 26, 22);

  // Frosted winter window on left showing starry aurora night & snow pines!
  c.fillStyle = '#5c463b';
  c.fillRect(14, 24, 92, 74);
  c.fillStyle = '#4f5e7a';
  c.fillRect(18, 28, 84, 66);
  // Aurora inside window
  c.fillStyle = '#7ea890';
  for (let x = 18; x < 102; x += 4) {
    const ay = 38 + Math.round(Math.sin(x * 0.09 + t * 1.8) * 3);
    c.fillRect(x, ay, 4, 5);
  }
  c.fillStyle = '#a58fbc';
  for (let x = 20; x < 100; x += 6) {
    const ay = 44 + Math.round(Math.cos(x * 0.08 + t * 1.4) * 3);
    c.fillRect(x, ay, 5, 3);
  }
  // Distant snow hill & pines outside window
  c.fillStyle = '#c8d9e8';
  c.fillRect(18, 72, 84, 22);
  [30, 52, 84].forEach(px => {
    c.fillStyle = '#55788c';
    c.fillRect(px - 6, 62, 12, 12);
    c.fillRect(px - 4, 56, 8, 8);
    c.fillStyle = '#e6f0f7';
    c.fillRect(px - 2, 56, 4, 3);
  });
  // Window mullions & snow sill
  c.fillStyle = '#7c5d48';
  c.fillRect(58, 28, 4, 66);
  c.fillRect(18, 59, 84, 4);
  c.fillStyle = '#e8dfd0';
  c.fillRect(18, 90, 84, 4);

  // Festive pine garland & twinkling fairy lights across ceiling beam
  c.fillStyle = '#59826a';
  c.fillRect(0, 14, w, 6);
  c.fillStyle = '#7ea890';
  for (let x = 4; x < w; x += 12) c.fillRect(x, 16, 8, 5);
  for (let x = 12; x < w; x += 22) {
    const on = Math.floor(t * 3 + x) % 2 === 0;
    c.fillStyle = x % 44 === 12 ? (on ? '#f08a90' : '#b8545d') : on ? '#ffe380' : '#c99b44';
    c.fillRect(x, 20, 4, 4);
  }

  // Detailed Stone Hearth & Cozy Animated Fireplace (center-left)
  const fx = 122, fy = 46;
  c.fillStyle = '#8b8394';
  c.fillRect(fx, fy, 84, 88);
  // Stone brick texture
  for (let r = 0; r < 8; r++) {
    for (let col = 0; col < 4; col++) {
      const bx = fx + 3 + col * 20 + (r % 2) * 4;
      const by = fy + 3 + r * 10;
      c.fillStyle = (r + col) % 2 === 0 ? '#a29aa8' : '#7b7385';
      c.fillRect(bx, by, 16, 8);
    }
  }
  // Wooden mantle shelf + festive stockings
  c.fillStyle = '#6e4e3c';
  c.fillRect(fx - 6, fy + 20, 96, 8);
  c.fillStyle = '#cf5d68';
  c.fillRect(fx + 6, fy + 28, 7, 10);
  c.fillStyle = '#7ea890';
  c.fillRect(fx + 70, fy + 28, 7, 10);
  c.fillStyle = '#efe6d8';
  c.fillRect(fx + 6, fy + 28, 7, 3);
  c.fillRect(fx + 70, fy + 28, 7, 3);

  // Firebox interior + warm radial light glow + crackling layered flames
  c.fillStyle = '#3d3347';
  c.fillRect(fx + 14, fy + 40, 56, 48);
  const pulse = Math.sin(t * 9) * 0.5 + 0.5;
  c.fillStyle = `rgba(244, 194, 104, ${(0.16 + pulse * 0.1).toFixed(2)})`;
  c.fillRect(fx - 14, fy + 26, 112, 74);

  // Burning logs
  c.fillStyle = '#6e4934';
  c.fillRect(fx + 20, fy + 76, 44, 8);
  c.fillStyle = '#8f5e42';
  c.fillRect(fx + 24, fy + 72, 36, 6);

  // Multi-tongue animated fire + floating embers
  const f1 = Math.floor(t * 8) % 4;
  const f2 = Math.floor(t * 11 + 2) % 4;
  c.fillStyle = '#d96459';
  c.fillRect(fx + 22, fy + 56 - f1, 40, 22 + f1);
  c.fillRect(fx + 28, fy + 48 - f2, 26, 14 + f2);
  c.fillStyle = '#f0a854';
  c.fillRect(fx + 26, fy + 60 - f2, 32, 18 + f2);
  c.fillRect(fx + 33, fy + 52 - f1, 16, 12 + f1);
  c.fillStyle = '#faecc2';
  c.fillRect(fx + 34, fy + 64, 16, 12);
  // Rising glowing ember sparks
  for (let i = 0; i < 5; i++) {
    const ey = fy + 64 - ((Math.floor(t * 28 + i * 17) % 24));
    const ex = fx + 26 + ((i * 11 + Math.floor(Math.sin(t * 4 + i) * 4)) % 30);
    c.fillStyle = i % 2 === 0 ? '#ffe380' : '#f08a90';
    c.fillRect(ex, ey, 2, 2);
  }
}

export function drawStageBg(): void {
  const sc = document.getElementById('stageBgCanvas') as HTMLCanvasElement | null;
  if (!sc) return;
  const c = sc.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;
  const w = 215, h = 110;
  c.fillStyle = '#89a3b8'; c.fillRect(0, 0, w, 40);
  c.fillStyle = '#9eb2c0'; c.fillRect(0, 40, w, 28);
  c.fillStyle = '#b4c5d1'; c.fillRect(0, 68, w, 42);
  [22, 60, 155, 192].forEach(tx => {
    c.fillStyle = '#6f9981'; c.fillRect(tx - 6, 56, 12, 12); c.fillRect(tx - 4, 48, 8, 8);
    c.fillStyle = '#e6dfd3'; c.fillRect(tx - 2, 48, 4, 3);
  });
}
