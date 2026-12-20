// PATCH 131. One 112 x 112 scene per attraction. The visit point is (56,88).
import { box, oval, hash, strip, stamp } from './meadow';
import { puzzleKinds, drawPuzzle } from './winterSites';
type C = CanvasRenderingContext2D;
type Tile = { tx: number; ty: number };
export function siteLots(kind: Uint8Array, trail: Uint8Array, width: number, seed: number, landmarks: Tile[], count = 2) {
  const lots: Tile[] = [];
  // Leave the main trail, north pass, village and landmark clearings intact.
  const options: (Tile & { cost: number })[] = [];
  for (let ty = 34; ty <= 78; ty += 2)
    for (let tx = 5; tx < width - 5; tx += 2) {
      if (landmarks.some((l) => Math.abs(tx - l.tx) < 9 && Math.abs(ty - 2 - l.ty) < 10)) continue;
      if (ty > 74 && Math.abs(tx - (width >> 1)) < 9) continue;
      let cost = hash(seed ^ (ty * width + tx)) % 35;
      for (let y = ty - 5; y <= ty + 2; y++)
        for (let x = tx - 3; x <= tx + 3; x++) {
          const i = y * width + x;
          cost += trail[i] ? 80 : kind[i] === 2 ? 15 : kind[i] ? 2 : 0;
        }
      options.push({ tx, ty, cost });
    }
  options.sort((a, b) => a.cost - b.cost);
  for (const { tx, ty } of options) {
    if (lots.some((l) => Math.hypot(tx - l.tx, ty - l.ty) < 16)) continue;
    lots.push({ tx, ty });
    for (let y = ty - 5; y <= ty + 2; y++)
      for (let x = tx - 3; x <= tx + 3; x++) {
        const i = y * width + x;
        kind[i] = Math.abs(tx - x) <= 2 && y >= ty - 3 && y <= ty - 2 ? 3 : 0;
        trail[i] = 0;
      }
    if (lots.length === count) break;
  }
  return lots;
}
const ink = '#252038',
  wood = '#704038',
  oak = '#b46d41',
  sand = '#ecac65',
  snow = '#fffbed',
  ice = '#b5dded',
  red = '#c72f46',
  jade = '#14695a',
  gold = '#ffbf4c',
  light = '#fff29a',
  blue = '#4c69a0',
  aqua = '#64ffff',
  violet = '#9461c1';
const decor: Record<string, ReturnType<typeof strip>> = {};
function draw(c: C, k: string, f: number) {
  const p = (color: string, x: number, y: number, w = 1, h = 1) => box(c, color, x, y, w, h);
  const o = (color: string, x: number, y: number, w: number, h: number) => oval(c, color, x, y, w, h);
  const b = [0, 1, 2, 1][f],
    warm = f === 1 ? light : gold;
  const meadow = ['oven', 'mailbox', 'choir'].includes(k),
    pass = ['beacon', 'sled', 'tent'].includes(k),
    cave = ['mushroom', 'harp', 'clock'].includes(k),
    rift = ['winch', 'mirror', 'prism'].includes(k);
  const border = meadow ? wood : pass ? '#3a567a' : cave ? '#243b61' : rift ? '#442b67' : '#364274';
  const tile = meadow ? '#da9566' : pass ? '#98bad6' : cave ? '#478aa3' : rift ? '#8063a7' : '#a0bdea';
  const trim = meadow ? sand : pass ? ice : cave ? aqua : rift ? '#e6adff' : gold;
  function spark(x: number, y: number, phase: number) {
    const r = [1, 2, 1, 0][(phase + f) % 4];
    p(snow, x - r, y, 2 * r + 1);
    p(snow, x, y - r, 1, 2 * r + 1);
  }
  function block(x: number, y: number, w: number, h: number, color: string, top: string) {
    p(ink, x, y, w, h);
    p(color, x + 1, y + 1, w - 2, h - 3);
    p(top, x + 1, y + 1, w - 2, 2);
    p('#24153655', x + w - 4, y + 3, 3, h - 5);
  }
  function pole(x: number, y: number, h: number, color = oak) {
    block(x - 3, y - h, 7, h, color, sand);
    p(wood, x - 1, y - h + 3, 1, h - 6);
    p(trim, x - 3, y - 5, 7, 2);
  }
  function lantern(x: number, y: number, col = warm) {
    o(col + '24', x, y, 10, 10);
    o(col + '35', x, y, 7, 7);
    p(ink, x - 4, y - 5, 9, 11);
    p(col, x - 3, y - 3, 7, 7);
    p(snow, x - 2, y - 2, 2, 4);
    p(ink, x - 5, y - 5, 11, 2);
    p(trim, x - 2, y - 7, 5, 2);
  }
  function crystal(x: number, y: number, h: number, w: number, col: string) {
    for (let j = 0; j < h; j++) {
      const a = Math.min(w, Math.floor((h - j) * 0.56));
      p(ink, x - a - 1, y - j, 2 * a + 3);
      p(col, x - a, y - j, 2 * a + 1);
      p('#15246e88', x + 1, y - j, a);
      if (j > h * 0.35) p(snow, x - a, y - j, Math.min(a, 2));
    }
    spark(x - 1, y - h + 3, x);
  }
  function roof(x: number, y: number, w: number, h: number, col: string) {
    for (let j = 0; j < h; j++) {
      const a = Math.round((w * j) / h);
      p(ink, x - a - 2, y + j, 2 * a + 5, 3);
      p(j % 5 === 4 ? border : col, x - a, y + j, 2 * a + 1);
      p(ice, x - a, y + j, Math.min(2 * a + 1, 7));
      p(snow, x - a, y + j, Math.min(2 * a + 1, 4));
      p(snow, x + a - 2, y + j, 3);
    }
    p(ink, x - w, y + h, w * 2, 4);
    p(snow, x - w, y + h, 2 * w, 2);
    for (let i = -w + 2; i < w - 3; i += 6) p(ice, x + i, y + h + 2, 2, hash(i + 123) % 5);
  }
  function windowPane(x: number, y: number) {
    block(x - 6, y - 7, 13, 16, wood, sand);
    p(warm, x - 4, y - 5, 9, 10);
    p(wood, x, y - 5, 1, 11);
    p(wood, x - 4, y, 9);
    p(snow, x - 7, y + 6, 15, 2);
  }
  function drum(x: number, y: number, r: number, col: string) {
    o(ink, x, y, r + 2, r + 2);
    o(col, x, y, r, r);
    o(ink, x, y, r - 3, r - 3);
  }
  function flag(x: number, y: number) {
    p(ink, x, y, 2, 21);
    p(gold, x, y, 1, 20);
    for (let j = 1; j <= 13; j++)
      p(j % 5 ? red : gold, x + j, y + 2 + Math.round(Math.sin(j * 0.45 + f * 1.57)), 1, 8 - Math.floor(j / 3));
  }
  function smoke(x: number, y: number) {
    for (let i = 0; i < 3; i++) {
      const u = (i * 4 + f) % 12;
      o('#fff9e2ac', x + Math.floor(u / 2), y - u, 2 + Math.floor(u / 5), 2);
    }
  }
  function flames(x: number, y: number) {
    o('#ff8c3233', x, y - 4, 13, 11);
    for (let j = -5; j <= 5; j++) {
      const h = 4 + (hash(j + f * 7) % 8);
      p('#fa522b', x + j, y - h, 1, h);
      p(gold, x + j, y - Math.floor(h * 0.65), 1, Math.floor(h * 0.65));
    }
    p(light, x - 2, y - 3, 5, 3);
  }
  // Each biome has its own ground silhouette, material and threshold.
  o('#201b3940', 56, 66, 54, 19);
  if (meadow) {
    for (const side of [-1, 1]) {
      const x = 56 + side * 43;
      for (let j = 0; j < 3; j++) {
        const u = x + side * (4 - j * 4),
          v = 55 + j * 5;
        o(jade, u, v, 7, 8);
        o(ice, u, v - 5, 7, 4);
        o(snow, u, v - 6, 6, 3);
      }
      for (let j = 0; j < 4; j++) block(54 + side * (28 + j * 6), 66 + j, 5, 12, wood, snow);
    }
    block(21, 56, 70, 18, oak, sand);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4; i++) {
        const x = 34 + i * 11 + (j % 2) * 4,
          y = 71 + 6 * j;
        block(x, y, 11, 7, j % 2 ? '#bf8062' : '#d7986e', '#ffc98c');
      }
    for (let i = 0; i < 3; i++) o('#a4c6d9', 51 + 5 * (i % 2), 97 + 4 * i, 3, 1);
  } else if (pass) {
    for (let i = 0; i < 12; i++) {
      const v = hash(i + 21),
        x = 14 + i * 7,
        y = 59 + (v % 13);
      o('#517395', x, y + 3, 12, 8);
      o(ice, x, y, 12, 8);
      o(snow, x - 1, y - 3, 11, 6);
    }
    for (let i = 0; i < 4; i++) block(40 - i, 68 + i * 5, 32 + i * 2, 6, '#957269', '#e1c5a0');
    if (k === 'sled')
      for (const x of [63, 75]) for (let j = 0; j < 30; j++) p('#5c82a6', x + Math.floor((j * j) / 42), 77 + j, 2);
  } else if (cave || rift) {
    const pool = rift ? '#331e4c' : '#144066';
    o(border, 56, 67, 49, 18);
    o(trim, 56, 66, 48, 16);
    o(pool, 56, 66, 47, 15);
    for (let i = 0; i < 27; i++) {
      const v = hash(i + 99);
      p(i % 4 ? tile : trim, 19 + (v % 69) + b, 60 + ((v >>> 8) % 17), 2 + (v % 6));
    }
    for (let j = 0; j < 4; j++) {
      const w = 28 - j * 3;
      block(56 - w, 61 + j * 6, 2 * w, 7, border, trim);
      p(tile, 57 - w, 64 + j * 6, 2 * w - 2, 2);
    }
    for (const x of [19, 93]) for (let j = 0; j < 6; j++) o(trim + '13', x, 64, 18 - j * 2, 16 - j * 2);
  } else {
    for (let j = 0; j < 4; j++) block(22 - j * 4, 57 + 6 * j, 68 + j * 8, 9, blue, ice);
    p(ink, 40, 61, 32, 38);
    p(gold, 41, 61, 30, 37);
    p('#98264c', 43, 61, 26, 36);
    for (let j = 0; j < 7; j++) for (const x of [45, 65]) p(sand, x, 64 + j * 5, 2, 2);
    for (let i = 0; i < 6; i++) p(gold, 43 + i * 5, 98, 2, 3);
  }
  o(border, 56, 89, 14, 5);
  o(trim, 56, 88, 13, 4);
  o(tile, 56, 88, 11, 3);
  for (const side of [-1, 1]) {
    const x = 56 + side * 39;
    if (cave || rift) {
      crystal(x, 71, 16, 5, trim);
      crystal(x + side * 7, 73, 10, 3, violet);
    } else {
      pole(x, 73, 15);
      lantern(x, 57);
      o(snow, x, 51, 5, 2);
    }
    for (let j = 0; j < 3; j++) {
      const u = 56 + side * (27 + j * 5),
        v = 78 + (j % 2) * 3;
      o(border, u, v, 5, 3);
      o(meadow ? jade : tile, u, v - 2, 5, 3);
      o(meadow || pass ? snow : trim, u, v - 4, 4, 1);
      if (meadow) p(red, u, v - 2, 2, 2);
    }
  }
  if (k === 'oven' || k === 'mailbox') {
    const bakery = k === 'oven';
    block(25, 31, 62, 36, bakery ? '#a34e39' : jade, sand);
    for (let j = 0; j < 6; j++) p('#42193955', 26, 36 + j * 5, 59);
    block(68, 15, 10, 22, wood, sand);
    p(snow, 67, 14, 12, 3);
    smoke(73, 12);
    roof(56, 10, 38, 24, bakery ? red : '#267566');
    for (const x of [34, 78]) windowPane(x, 51);
    for (const x of [34, 78]) o('#ffc75824', x, 51, 12 + b, 12 + b);
    for (let i = 0; i < 10; i++) o(i % 3 === 0 ? warm : jade, 29 + i * 6, 38 + (i % 3), 2, 2);
    if (bakery) {
      o(ink, 56, 52, 13, 13);
      o(sand, 56, 52, 11, 11);
      o(ink, 56, 53, 8, 10);
      p(ink, 48, 53, 17, 10);
      flames(56, 61);
      block(43, 61, 27, 5, oak, sand);
      for (let i = 0; i < 5; i++) o(i % 2 ? gold : oak, 33 + i * 4, 64, 3, 2);
      o(wood, 56, 26, 8, 8);
      o(sand, 56, 25, 7, 7);
      for (const x of [53, 57, 59]) p(wood, x, 23 + (x % 3) * 2, 2, 2);
    } else {
      block(47, 40, 18, 27, wood, sand);
      p(gold, 60, 54, 2, 2);
      block(46, 18, 21, 14, red, gold);
      p(snow, 49, 21, 15, 8);
      for (let i = 0; i < 7; i++) {
        p(red, 49 + i, 21 + (i >> 1));
        p(red, 63 - i, 21 + (i >> 1));
      }
      flag(83, 21);
      for (const x of [27, 73]) {
        block(x, 57, 12, 11, red, gold);
        p(ink, x + 2, 61, 8, 2);
        p(snow, x - 1, 56, 14, 3);
      }
    }
  } else if (k === 'choir') {
    for (const x of [30, 56, 82]) {
      const y = x === 56 ? 22 : 34;
      for (const side of [-1, 1]) pole(x + side * 10, 65, 65 - y);
      roof(x, y - 14, 16, 14, jade);
      p(gold, x, y + 3, 1, 10);
      const u = x + b - 1;
      o(ink, u, y + 16, 8, 8);
      o(gold, u, y + 16, 6, 7);
      p(sand, u - 7, y + 18, 15, 4);
      p(light, u - 4, y + 13, 2, 6);
      p(ink, u - 8, y + 22, 17, 2);
      p(gold, u - 1, y + 24, 3, 3);
      spark(x + 5, y + 12, x);
    }
    block(22, 61, 68, 7, wood, sand);
    for (let j = 0; j < 11; j++) o(j % 3 ? jade : red, 26 + j * 6, 60 + (j % 2), 3, 3);
  } else if (k === 'tent' || k === 'sled') {
    const camp = k === 'tent';
    const x = camp ? 52 : 40;
    for (let j = 0; j < 42; j++) {
      const w = Math.floor(j * 0.66);
      p(ink, x - w, 21 + j, 2 * w + 16);
      p(j < 7 ? snow : camp ? '#cf6439' : '#417599', x - w + 2, 21 + j, 2 * w + 11);
      p('#54233e55', x + w, 21 + j, 13);
      if (j > 14) p(ink, x - Math.floor((j - 14) / 2), 21 + j, j - 14);
      p(ice, x - w, 21 + j, 2);
    }
    flag(x, 7);
    p(sand, x - 3, 30, 7, 3);
    flames(x, 62);
    if (camp) {
      block(74, 52, 16, 13, wood, sand);
      p(gold, 81, 54, 2, 10);
      lantern(78, 47);
    } else {
      for (let j = 0; j < 2; j++) {
        p(ink, 47, 63 + j * 4, 42, 3);
        p(gold, 48, 63 + j * 4, 38);
        p(ink, 86, 59 + j * 4, 4, 5);
      }
      block(49, 54, 37, 9, red, gold);
      block(78, 40, 7, 17, red, sand);
      for (const u of [51, 64]) {
        block(u, 42, 13, 13, u === 51 ? jade : red, gold);
        p(gold, u + 5, 43, 2, 10);
        p(snow, u, 41, 13, 3);
      }
    }
  } else if (k === 'beacon') {
    for (let j = 0; j < 39; j++) {
      const r = 9 + Math.floor(j / 6);
      p(ink, 56 - r, 26 + j, 2 * r + 1);
      p(j % 14 < 7 ? red : snow, 57 - r, 26 + j, 2 * r - 1);
      p('#18225555', 55 + Math.floor(r / 2), 26 + j, Math.floor(r / 2));
    }
    for (const y of [32, 44]) {
      p(ink, 53, y, 6, 7);
      p(warm, 54, y + 1, 4, 4);
    }
    block(51, 51, 11, 15, wood, sand);
    block(42, 10, 29, 18, blue, snow);
    p(aqua, 45, 14, 23, 9);
    for (const x of [49, 62]) p(ink, x, 13, 2, 11);
    roof(56, 2, 17, 9, red);
    for (let j = 0; j < 35; j++) {
      const d = 2 + Math.floor(j / 7);
      p('#b7ffff70', 56 + (f < 2 ? j : -j), 18 - d + b, 1, 2 * d);
    }
    spark(56, 18, 0);
    for (const x of [29, 81]) crystal(x, 66, 20, 5, ice);
  } else if (k === 'mushroom') {
    for (const [x, y, r] of [
      [45, 49, 18],
      [68, 57, 19],
      [31, 65, 11],
      [53, 68, 9],
      [81, 67, 8],
    ]) {
      const u = y - r - 6,
        col = x % 2 ? aqua : '#bfa0ff';
      o(col + '29', x, u, r + 4, r + 2);
      block(x - 4, u, 9, y - u, border, col);
      o(ink, x, u, r, r - 2);
      o(col, x, u - 1, r - 1, r - 4);
      o(border, x, u + 3, r - 1, 4);
      p(snow, x - r + 5, u - 5, 4, 2);
      p(snow, x + 2, u - 3, 3, 3);
      spark(x + 1, u - 10 - b, x);
    }
  } else if (k === 'harp' || k === 'organ') {
    if (k === 'harp') {
      for (let j = 0; j < 9; j++) {
        const x = 32 + j * 6,
          y = 14 + Math.floor(Math.sin(j * 0.5) * 6) + j;
        p(j % 4 === f ? snow : gold, x, y, 1, 60 - y);
        block(x - 3, y - 3, 8, 7, blue, aqua);
        if (j % 4 === f) spark(x, y + 15 + b, j);
      }
      for (const x of [30, 82]) crystal(x, 62, 49, 6, aqua);
    } else {
      for (let j = 0; j < 9; j++) {
        const x = 24 + j * 7,
          y = 9 + Math.abs(j - 4) * 7;
        block(x, y, 8, 60 - y, blue, gold);
        p(ice, x + 2, y + 4, 2, 50 - y);
        p(ink, x + 1, y + 7, 6, 3);
      }
      block(27, 52, 58, 15, wood, gold);
      for (let i = 0; i < 21; i++) {
        p(i % 5 === f ? gold : snow, 30 + i * 2, 55, 2, 7);
        if (i % 3) p(ink, 30 + i * 2, 55, 1, 4);
      }
    }
    block(24, 63, 65, 6, border, trim);
  } else if (k === 'clock') {
    block(36, 23, 41, 44, wood, gold);
    roof(56, 4, 27, 19, blue);
    drum(56, 39, 15, gold);
    o(snow, 56, 39, 11, 11);
    p(ink, 55, 30, 2, 10);
    p(ink, 56, 38, 8, 2);
    p(red, 55, 38, 3, 3);
    for (const x of [27, 85]) {
      drum(x, 55, 9, sand);
      p(gold, x - 6, 54, 13, 2);
      p(gold, x - 1, 49, 2, 13);
    }
    p(gold, 56, 54, 1, 7);
    o(gold, 55 + b, 61, 4, 4);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      p(wood, 55 + Math.round(Math.cos(a) * 10), 38 + Math.round(Math.sin(a) * 10), 2, 2);
    }
  } else if (k === 'winch') {
    for (const x of [29, 64]) pole(x, 66, 46);
    block(21, 17, 70, 8, wood, sand);
    block(26, 40, 42, 8, oak, sand);
    drum(45, 39, 15, gold);
    drum(45, 39, 9, oak);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + (f * Math.PI) / 12;
      for (let j = 0; j < 13; j++) p(sand, 44 + Math.round(Math.cos(a) * j), 38 + Math.round(Math.sin(a) * j), 2, 2);
    }
    p(gold, 82, 23, 2, 31);
    block(74, 51 - b * 3, 17, 14, wood, sand);
    p(gold, 76, 56 - b * 3, 13, 2);
    flag(31, 4);
  } else if (k === 'forge') {
    block(33, 15, 19, 37, ink, blue);
    for (let j = 0; j < 4; j++) block(34, 16 + 5 * j, 17, 6, wood, oak);
    smoke(43, 13);
    block(25, 35, 44, 30, blue, trim);
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 3; i++) block(26 + i * 13 + (j % 2) * 2, 36 + 5 * j, 13, 6, '#473047', '#986258');
    o(ink, 47, 51, 14, 14);
    flames(47, 59);
    flames(41, 62);
    block(25, 62, 46, 6, wood, gold);
    block(72, 54, 14, 13, wood, sand);
    block(66, 48, 25, 9, ink, ice);
    pole(82, 47, 16);
    block(75, 26, 16, 10, blue, ice);
  } else {
    // Rift mirror, echo prism and the royal vault.
    const crown = k === 'crown',
      mirror = k === 'mirror';
    for (const x of [28, 84]) {
      block(x - 5, 26, 11, 39, border, trim);
      block(x - 9, 57, 19, 10, blue, trim);
      crystal(x, 31, 20, 7, crown ? gold : trim);
    }
    block(23, 61, 66, 7, border, trim);
    if (crown) {
      roof(56, 5, 36, 21, blue);
      block(38, 50, 37, 11, red, gold);
      for (let j = 0; j < 31; j++) {
        const h = 6 + Math.round(11 * Math.cos((Math.PI * j) / 15) ** 2);
        p(gold, 41 + j, 49 - h, 1, h);
      }
      for (const x of [41, 56, 71]) {
        o(red, x, 32, 3, 3);
        spark(x, 30, x);
      }
    } else if (mirror) {
      for (const [r, col] of [
        [22, ink],
        [20, gold],
        [18, violet],
        [15, border],
      ] as const)
        o(col, 56, 35, r, r + 5);
      for (let j = 0; j < 18; j++) p(ice, 44 + j + b, 40 - j, 3, 2);
      for (let j = 0; j < 10; j++) p('#dcbcff', 53 + j + b, 47 - j, 3);
      for (let j = 0; j < 8; j++)
        o(
          gold,
          56 + Math.round(Math.cos((j * Math.PI) / 4) * 19),
          35 + Math.round(Math.sin((j * Math.PI) / 4) * 24),
          2,
          2,
        );
      spark(65, 44, 1);
      spark(48, 24, 3);
    } else {
      for (const x of [39, 73]) crystal(x, 59, 24, 6, violet);
      crystal(56, 52 - b * 2, 42, 13, aqua);
      o(trim, 56, 58, 11, 2);
      spark(63, 31, 1);
    }
  }
}
export function siteStrip(kind: string) {
  return (decor[kind] ??= strip(112, 112, 4, (c, f) => draw(c, kind, f)));
}
export function drawSite(c: C, kind: string, x: number, y: number, t: number) {
  const frame = puzzleKinds.indexOf(kind);
  if (frame >= 0) return drawPuzzle(c,frame,x,y,t);
  stamp(c, siteStrip(kind), Math.floor(t * 4) % 4, x - 56, y - 88);
}
