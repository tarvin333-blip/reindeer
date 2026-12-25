import { readFileSync } from 'node:fs';
import { CAT_LAMPS, CAT_MOVES } from '../src/graphics/boardMoves';
import { SHOP_MOVES } from '../src/graphics/shopMoves';
import { GIFT_SKINS, cleanGift } from '../src/data/news';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
/** Size of a lossless WebP. */
const size = (f: string): [number, number] => { const b = readFileSync(f), v = b.readUInt32LE(21); ok(b.toString('latin1', 12, 16) === 'VP8L', f); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; };

for (const [id, moves] of Object.entries({ cats: CAT_MOVES, ...SHOP_MOVES })) {
  const [W2, H] = size(`public/assets/boards/${id}.webp`), W = W2 / 2, [fw, fh] = size(`public/assets/boards/${id}_moves.webp`);
  ok(W2 % 2 === 0 && moves.some(m => m.side === 0) && moves.some(m => m.side === 1), `${id}: both figures live`);
  moves.forEach((m, i) => {
    ok(m.x >= 0 && m.y >= 0 && m.x + m.w <= W && m.y + m.h <= H, `${id}: window ${i} lies inside its half`);
    ok(m.sx + m.w * m.n <= fw && m.sy + m.h <= fh, `${id}: film ${i} lies inside the sheet`);
    for (const o of moves.slice(i + 1)) ok(o.side !== m.side || o.x >= m.x + m.w || m.x >= o.x + o.w || o.y >= m.y + m.h || m.y >= o.y + o.h, `${id}: window ${i} overlaps another one`);
  });
}
const [W2, H] = size('public/assets/boards/cats.webp'), W = W2 / 2;
for (const [s, x, y] of CAT_LAMPS) ok((s === 0 || s === 1) && x > 0 && x < W && y > 0 && y < H, 'lamps stand on the figures');
const src = readFileSync('src/graphics/boardSkins.ts', 'utf8');
for (const id of Object.keys(GIFT_SKINS)) ok(src.includes(`{ id:'${id}', name:'${GIFT_SKINS[id]}'`), `${id}: a gift skin exists under the same name`);
ok(cleanGift({ skin: 'cats' })?.skin === 'cats' && cleanGift({ skin: 'nope' }) === undefined && cleanGift({ skin: 'toString' }) === undefined, 'only real skins');
console.log('boards ok');
