import type { Move } from './boardSkins';

/** Kitten Christmas (PATCH 240): every kitten moves in its own window and rhythm. Windows of one side never overlap. */
export const CAT_MOVES: readonly Move[] = [
  { side:0, x:66, y:13, w:46, h:59, sx:0, sy:0, n:11, ms:130, rest:1500, at:0 }, // white
  { side:0, x:14, y:73, w:62, h:64, sx:0, sy:60, n:11, ms:130, rest:2100, at:700 }, // ginger
  { side:0, x:14, y:137, w:26, h:10, sx:0, sy:125, n:11, ms:130, rest:2100, at:700 }, // ginger
  { side:0, x:40, y:138, w:52, h:44, sx:0, sy:136, n:11, ms:150, rest:1900, at:1500 }, // black
  { side:0, x:52, y:198, w:72, h:57, sx:0, sy:181, n:11, ms:190, rest:300, at:0 }, // calico
  { side:0, x:28, y:255, w:44, h:57, sx:0, sy:239, n:11, ms:140, rest:2300, at:2200 }, // grey
  { side:0, x:8, y:245, w:19, h:30, sx:0, sy:297, n:11, ms:140, rest:2300, at:2200 }, // grey
  { side:1, x:35, y:4, w:68, h:53, sx:0, sy:328, n:11, ms:130, rest:1700, at:900 }, // siam
  { side:1, x:29, y:58, w:40, h:41, sx:0, sy:382, n:11, ms:140, rest:2600, at:2500 }, // tux
  { side:1, x:27, y:125, w:56, h:42, sx:0, sy:424, n:11, ms:140, rest:2800, at:300 }, // cream
  { side:1, x:17, y:231, w:86, h:72, sx:0, sy:467, n:11, ms:120, rest:900, at:1200 }, // yarn
  { side:0, x:43, y:338, w:41, h:42, sx:0, sy:540, n:11, ms:150, rest:2000, at:1700 }, // box
  { side:0, x:85, y:354, w:44, h:27, sx:0, sy:583, n:11, ms:120, rest:700, at:400 }, // box
  { side:0, x:79, y:381, w:50, h:19, sx:0, sy:611, n:11, ms:120, rest:700, at:400 }, // box
  { side:1, x:46, y:339, w:32, h:32, sx:0, sy:631, n:11, ms:110, rest:0, at:0 }, // fire
  { side:1, x:78, y:359, w:32, h:38, sx:0, sy:664, n:11, ms:140, rest:1200, at:800 }, // fire
  { side:1, x:16, y:371, w:45, h:26, sx:0, sy:703, n:11, ms:240, rest:0, at:0 }, // fire
];
/** Bulbs, star, window and fire: [side, x, y, radius, colour] in the half sheet. */
export const CAT_LAMPS: [0 | 1, number, number, number, string][] = [
  [0, 65, 91, 7, '#58ff8c'],
  [0, 79, 91, 7, '#ff5a5a'],
  [0, 69, 137, 7, '#ff7a4c'],
  [0, 85, 131, 7, '#6cff9c'],
  [0, 33, 186, 7, '#5cff80'],
  [0, 47, 193, 7, '#ff50c0'],
  [0, 65, 195, 7, '#50e0ff'],
  [0, 82, 189, 7, '#ffe050'],
  [0, 96, 182, 7, '#ff5a4c'],
  [0, 105, 168, 6, '#6cff9c'],
  [0, 62, 34, 18, '#ffd84c'],
  [1, 92, 252, 15, '#ffc850'],
  [1, 64, 363, 30, '#ff9a3c'],
  [1, 16, 317, 5, '#ffe050'],
  [1, 29, 323, 5, '#ff6a4c'],
  [1, 43, 327, 5, '#ffe050'],
  [1, 58, 320, 5, '#6cff9c'],
  [1, 75, 321, 5, '#ff6a4c'],
  [1, 88, 327, 5, '#ffe050'],
  [1, 102, 325, 5, '#6cff9c'],
  [1, 114, 317, 5, '#ffe050']
];
