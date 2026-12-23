import { readFileSync } from 'node:fs';
import { CAT_LAMPS, CAT_MOVES } from '../src/graphics/boardMoves';
import { GIFT_SKINS, cleanGift } from '../src/data/news';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
/** Size of a lossless WebP. */
const size = (f: string): [number, number] => { const b = readFileSync(f), v = b.readUInt32LE(21); ok(b.toString('latin1', 12, 16) === 'VP8L', f); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; };

const [W2, H] = size('public/assets/boards/cats.webp'), W = W2 / 2, [fw, fh] = size('public/assets/boards/cats_moves.webp');
CAT_MOVES.forEach((m, i) => {
  ok(m.x >= 0 && m.y >= 0 && m.x + m.w <= W && m.y + m.h <= H, `window ${i} lies inside its half`);
  ok(m.sx + m.w * m.n <= fw && m.sy + m.h <= fh, `film ${i} lies inside the sheet`);
  for (const o of CAT_MOVES.slice(i + 1)) ok(o.side !== m.side || o.x >= m.x + m.w || m.x >= o.x + o.w || o.y >= m.y + m.h || m.y >= o.y + o.h, `window ${i} overlaps another one`);
});
for (const [s, x, y] of CAT_LAMPS) ok((s === 0 || s === 1) && x > 0 && x < W && y > 0 && y < H, 'lamps stand on the figures');
const src = readFileSync('src/graphics/boardSkins.ts', 'utf8');
for (const id of Object.keys(GIFT_SKINS)) ok(src.includes(`{ id:'${id}', name:'${GIFT_SKINS[id]}'`), `${id}: a gift skin exists under the same name`);
ok(cleanGift({ skin: 'cats' })?.skin === 'cats' && cleanGift({ skin: 'nope' }) === undefined && cleanGift({ skin: 'toString' }) === undefined, 'only real skins');
console.log('boards ok');
