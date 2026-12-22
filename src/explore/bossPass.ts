import { REALMS } from '../data/realms';
// The north bank is generated after POI clearings and before the reachability pass.
import { box, hash, oval } from './meadow';
export const bank = 25;
export type BossPass = { mouth: number; gate: number; bend: number; side: number };
export function cutPass(kind: Uint8Array, trail: Uint8Array, width: number, zone: number, seed: number): BossPass {
  const mid = width >> 1,
    v = hash(seed ^ Math.imul(zone, 14321)),
    side = v & 1 ? 1 : -1;
  const mouth = mid + side * (11 + ((v >>> 1) % 8)),
    gate = mid + ((v >>> 6) % 11) - 5;
  const bend = mid - side * (6 + ((v >>> 10) % 4));
  const water = zone === 1 || zone === 2 || zone === 4;
  // Both the island and the surrounding rim are sealed. Only a single door touches row 14.
  for (let y = 1; y < bank; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      trail[i] = 0;
      if (y >= 4 && y <= 14 && Math.abs(x - mid) <= 8) kind[i] = 0;
      else if (y >= 15) kind[i] = water ? 2 : 3;
      else if (y === 3 || Math.abs(x - mid) === 9) kind[i] = 3;
      else kind[i] = 1;
    }
  function hall(x: number, y: number, endX: number, endY: number) {
    for (;;) {
      kind[y * width + x] = 0;
      trail[y * width + x] = 1;
      if (x === endX && y === endY) break;
      x += Math.sign(endX - x);
      y += Math.sign(endY - y);
    }
  }
  // Keep the south bank connected to the last winding pass at y=27.
  for (let y = bank; y <= bank + 1; y++)
    for (let x = mid - 20; x <= mid + 20; x++) {
      kind[y * width + x] = 0;
      trail[y * width + x] = 0;
    }
  const turn = 20 + ((v >>> 14) % 2);
  const upper = 17 + ((v >>> 25) % 2);
  const kink = mid + side * (5 + ((v >>> 23) % 3));
  const lower = (v >>> 27) % 2 ? 21 : 20;
  hall(mouth, bank - 1, mouth, turn);
  hall(mouth, turn, kink, turn);
  hall(kink, turn, kink, lower);
  hall(kink, lower, bend, lower);
  hall(bend, lower, bend, upper);
  hall(bend, upper, gate, upper);
  hall(gate, upper, gate, 15);
  // Two blind approaches and one short spur give the player a real choice.
  const fake = mid - side * (12 + ((v >>> 16) % 7)),
    near = mid + side * ((v >>> 20) % 5);
  const falseTurn = 18 + ((v >>> 28) % 4);
  hall(fake, 24, fake, falseTurn);
  hall(fake, falseTurn, fake - side * (3 + ((v >>> 8) % 6)), falseTurn);
  hall(near, 24, near, 23);
  hall(near, 23, near - side * 4, 23);
  hall(mouth, turn, mouth + side * 3, turn);
  return { mouth, gate, bend, side };
}

type C = CanvasRenderingContext2D;
const paints = [
  ['#502c39', '#b26843', '#ffcf80', '#fff6dc'],
  ['#193453', '#4684b1', '#a0e7ff', '#eefaff'],
  ['#102443', '#224c76', '#28b5c3', '#a2ffff'],
  ['#241530', '#775165', '#c69878', '#f6d798'],
  ['#261944', '#7d2852', '#ebaf4a', '#fff1ac'],
];
paints.push(...REALMS.map(({palette:p})=>[p[9],p[10],p[11],p[12]]));
const terrace = [
  ['#b8606c', '#cf7d80', '#8f4258'],
  ['#1d1542', '#31236a', '#120c2c'],
  ['#33505a', '#45666c', '#243c46'],
  ['#5d7fa8', '#83a6c6', '#466692'],
];
export function paintPass(c: C, pass: BossPass, zone: number, kind: Uint8Array, width: number) {
  const [dark, mid, trim, hi] = paints[zone - 1];
  const bridge = zone === 1 || zone === 4;
  for (let y = 3; y < bank; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x,
        X = x * 16,
        Y = y * 16;
      if (zone === 3 && kind[i] === 3 && y >= 15 && kind[i + width] !== 0 && kind[i - width] !== 0) {
        box(c, '#0c1b34', X, Y, 16, 16);
        for (let j = 0; j < 4; j++) box(c, '#183355', X + (hash(i + j) % 12), Y + (hash(i - j) % 13), 3, 2);
        continue;
      }
      if (kind[i] === 3) {
        box(c, dark, X, Y, 16, 16);
        if (zone === 5) {
          for (let j = 0; j < 2; j++) {
            box(c, '#394575', X + 1, Y + j * 8, 15, 7);
            box(c, '#6d88aa', X + 1, Y + j * 8, 15, 1);
            box(c, dark, X + 3 + j * 8, Y + j * 8, 1, 7);
          }
        } else if (zone > 6 && y >= 15 && kind[i + width] === 3) {
          // Planted terrace: a calm top surface, the face shows only above a walkway.
          box(c, terrace[zone - 7][0], X, Y, 16, 16);
          for (let j = 0; j < 5; j++)
            box(c, terrace[zone - 7][1 + (j & 1)], X + (hash(i * 9 + j) % 13), Y + (hash(i * 5 - j) % 15), 2 + (j % 3), 1);
          if (kind[i - width] === 0) box(c, trim, X, Y, 16, 2);
          for (const s of [-1, 1]) if (kind[i + s] === 0) box(c, trim, s < 0 ? X : X + 14, Y, 2, 16);
        } else {
          for (let j = 0; j < 16; j += 2) {
            const d = hash(X + j + y * 512) % 7;
            box(c, mid, X + j, Y, 2, 4 + d);
            box(c, trim, X + j, Y, 2, 1 + Math.floor(d / 2));
          }
        }
        if (kind[i + width] === 0) {
          box(c, trim, X, Y + 13, 16, 2);
          box(c, hi, X, Y + 13, 15);
          if (zone === 3 || zone === 5)
            for (let j = 1; j < 14; j += 5) box(c, hi, X + j, Y + 14, 2, 2 + (hash(i + j) % 4));
        }
      }
      if (y < 15) continue;
      if (kind[i] !== 0) {
        if (kind[i + width] === 0 && y < 24 && (x % 4 === 0 || (zone === 3 && x % 3 === 0))) {
          const u = X + 8,
            v = Y + 11;
          oval(c, dark, u, v, 5, 3);
          box(c, trim, u - 2, v - 7, 5, 8);
          box(c, zone === 3 ? '#71ffff' : '#ffab3c', u - 2, v - 9, 5, 6);
          box(c, hi, u - 1, v - 8, 2, 4);
        }
        continue;
      }
      const horizontal = kind[i + 1] === 0 || kind[i - 1] === 0;
      box(c, dark, X, Y, 16, 16);
      if (bridge) {
        for (let j = 0; j < 16; j += 4) {
          const u = X + (horizontal ? j : 0),
            v = Y + (horizontal ? 0 : j);
          box(c, mid, u, v, horizontal ? 3 : 16, horizontal ? 16 : 3);
          box(c, trim, u, v, horizontal ? 1 : 16, horizontal ? 16 : 1);
        }
      } else {
        box(c, zone === 3 ? '#48a8b9' : zone === 2 ? '#8fbad8' : ['#f2c07c', '#7c6cba', '#a8653a', '#d6cff0'][zone - 7] ?? mid, X, Y, 16, 16);
        for (let j = 0; j < 4; j++)
          box(c, zone === 5 ? trim : ['#dc9a58', '#5a4c94', '#cf8f4e', '#b3a9dc'][zone - 7] ?? dark, X + (hash(i + j) % 13), Y + (hash(i + 31 * j) % 14), 2);
      }
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (!kind[i + dx + dy * width]) continue;
        const u = X + (dx > 0 ? 14 : 0),
          v = Y + (dy > 0 ? 14 : 0);
        box(c, dark, u, v, dx ? 2 : 16, dy ? 2 : 16);
        box(c, trim, u, v, dx ? 1 : 16, dy ? 1 : 16);
        box(c, hi, u, v, 2, 2);
      }
    }
  // Threshold pylons sit on blocked cells. Keep the 16px passage readable.
  for (const s of [-1, 1]) {
    const x = pass.gate * 16 + 8 + s * 15,
      y = 15 * 16 + 8;
    box(c, dark, x - 6, y - 17, 13, 26);
    box(c, mid, x - 4, y - 16, 9, 24);
    for (const k of [-15, -4, 5]) box(c, trim, x - 5, y + k, 11, 2);
    for (let j = 0; j < 7; j++) box(c, j % 2 ? trim : hi, x - j, y - 23 + j, 2 * j + 1);
    oval(c, hi, x, y - 9, 3, 3);
    box(c, dark, x - 1, y - 10, 3, 3);
  }
}

// Repair a stranded clearing without ever crossing the maze or cutting a landmark.
export function joinBank(kind: Uint8Array, width: number, dist: Int16Array, goal: number, protectedTiles: Set<number>) {
  if (dist[goal] >= 0) return false;
  const prev = new Int32Array(kind.length).fill(-1);
  const queue = [goal];
  prev[goal] = goal;
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const here = queue[cursor];
    if (dist[here] >= 0) {
      for (let i = here; i !== goal; i = prev[i]) kind[i] = 0;
      return true;
    }
    for (const next of [here + 1, here - 1, here + width, here - width]) {
      const x = next % width;
      if (
        next < bank * width ||
        next >= kind.length - width ||
        x === 0 ||
        x === width - 1 ||
        prev[next] >= 0 ||
        protectedTiles.has(next)
      )
        continue;
      prev[next] = here;
      queue.push(next);
    }
  }
  return false;
}
